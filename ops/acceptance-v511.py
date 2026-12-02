#!/usr/bin/env python3
"""Offline V5.1.1 acceptance: no credentials, network, production writes or email."""
import argparse
import hashlib
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ("47", "48", "504", "505", "506", "507")
PATCHES = ("qualification-integration-v504", "followup-integration-v505",
           "contracts-integration-v506", "intelligence-integration-v507")

def read(path):
    return (ROOT / path).read_bytes().decode("utf-8")

def require(condition, message):
    if not condition:
        raise AssertionError(message)

def once(source, old, new):
    require(bool(old) and source.count(old) == 1, "missing or ambiguous patch anchor")
    return source.replace(old, new, 1)

def reconcile(worker, independent_base=None):
    live = worker.read_bytes().decode("utf-8")
    source = live
    steps = []
    for name in PATCHES:
        manifest = json.loads(read("ops/" + name + ".json"))
        replacement = tuple(map(read, manifest["replace"])) if "replace" in manifest else None
        steps.append((name, manifest["edits"], read(manifest["append"]), replacement))
    tails = {}
    for name, edits, module, replacement in reversed(steps):
        index = source.rfind(module)
        require(index >= 0, name + ": module missing")
        tail = source[index + len(module):]
        require(not tail.strip(), name + ": module is not last")
        tails[name] = tail
        source = source[:index]
        for old, new in reversed(edits):
            source = once(source, new, old)
        if replacement:
            source = once(source, replacement[1], replacement[0])
    derived = source
    for name, edits, module, replacement in steps:
        if replacement:
            source = once(source, *replacement)
        for old, new in edits:
            source = once(source, old, new)
        source += module + tails[name]
    require(source == live, "round-trip differs from deployed bundle")
    result = {"roundtrip": "PASS", "manifests": len(steps),
              "anchors": sum(len(step[1]) for step in steps),
              "bundle_sha256": hashlib.sha256(live.encode()).hexdigest(),
              "independent_base": "NOT_TESTED"}
    if independent_base:
        require(independent_base.read_bytes().decode("utf-8").rstrip() == derived.rstrip(),
                "independent V5.0.3 baseline differs")
        result["independent_base"] = "PASS (trailing whitespace normalized)"
    return result

def database():
    with sqlite3.connect(":memory:") as db:
        db.execute("PRAGMA foreign_keys = ON")
        for version in MIGRATIONS:
            db.executescript(read("ops/crm-schema-v" + version + ".sql"))
        checks = []
        def check(name, condition):
            require(condition, name)
            checks.append(name)
        def rejects(name, sql, params=()):
            try:
                db.execute(sql, params)
            except sqlite3.IntegrityError:
                checks.append(name)
            else:
                raise AssertionError(name + ": unexpectedly accepted")
        def scalar(sql, params=()):
            return db.execute(sql, params).fetchone()[0]
        check("13 CRM tables", scalar("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name LIKE 'crm_%'") == 13)
        stamp = "2026-01-01T00:00:00Z"
        lead = """INSERT INTO crm_leads(id,request_key,fingerprint,created_at,updated_at,name,email,service,lang,source,privacy_accepted_at,analytics_consent,qualification_website)
                  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)"""
        args = ("synthetic-lead","synthetic-key","synthetic-fingerprint",stamp,stamp,"Synthetic Example","qa@example.invalid","SEO","fr","test",stamp,0,"https://example.invalid")
        db.execute(lead, args)
        check("capture history", scalar("SELECT COUNT(*) FROM crm_history WHERE action='captured'") == 1)
        rejects("duplicate fingerprint", lead, ("duplicate","other-key",*args[2:]))
        rejects("duplicate request key", lead, ("duplicate",args[1],"other-fingerprint",*args[3:]))
        rejects("invalid stage", "UPDATE crm_leads SET stage='invalid'")
        db.execute("UPDATE crm_leads SET stage='qualified',revision=revision+1")
        check("stage audit history", scalar("SELECT COUNT(*) FROM crm_history WHERE action='commercial_update'") == 1)
        db.execute("UPDATE crm_leads SET last_follow_up_at=?,follow_up='2026-01-02'", (stamp,))
        check("follow-up history", scalar("SELECT COUNT(*) FROM crm_history WHERE action IN ('followup_recorded','followup_rescheduled')") == 2)
        db.execute("INSERT INTO crm_notification_queue(lead_id,payload,idempotency_key,created_at,next_attempt_at) VALUES('synthetic-lead','{}','synthetic-queue',?,?)", (stamp,stamp))
        rejects("retry cap", "UPDATE crm_notification_queue SET attempts=5")
        db.execute("UPDATE crm_leads SET notification_status='delivered'")
        check("notification history", scalar("SELECT COUNT(*) FROM crm_history WHERE action='notification_delivered'") == 1)
        db.execute("INSERT INTO crm_quotes(lead_id,title,scope,amount_minor,status,created_at,updated_at) VALUES('synthetic-lead','Synthetic','Test',10000,'draft',?,?)", (stamp,stamp))
        db.execute("UPDATE crm_quotes SET status='accepted',revision=revision+1")
        check("quote history", scalar("SELECT COUNT(*) FROM crm_history WHERE action IN ('quote_created','quote_accepted')") == 2)
        db.execute("INSERT INTO crm_clients_v506 VALUES('c1','Synthetic Client','synthetic-lead',?)", (stamp,))
        db.execute("INSERT INTO crm_clients_v506 VALUES('c2','Synthetic Other',NULL,?)", (stamp,))
        contract = """INSERT INTO crm_contracts_v506(id,client_id,offer,signed_ref,status,monthly_minor,start_date,created_at,updated_at)
                      VALUES(?, 'c1','seo-growth',?,'active',10000,'2026-01-01',?,?)"""
        rejects("unsigned active contract", contract, ("bad","",stamp,stamp))
        db.execute(contract, ("contract","SYNTHETIC",stamp,stamp))
        invoice = """INSERT INTO crm_invoices_v506 VALUES(?,?,'contract',?,10000,'2026-01-01','2026-01-31',?)"""
        rejects("cross-client contract invoice", invoice, ("bad","c2","bad-ref",stamp))
        db.execute(invoice, ("invoice","c1","SYNTHETIC-INVOICE",stamp))
        pay = """INSERT INTO crm_payments_v506 VALUES(?,'invoice',?,?,'2026-01-02',?)"""
        rejects("overpayment", pay, ("bad","bad-ref",10001,stamp))
        db.execute("INSERT INTO crm_month_review_v507 VALUES('2026-01',1,1,1,?)", (stamp,))
        db.execute(pay, ("payment","SYNTHETIC-PAYMENT",4000,stamp))
        rejects("cumulative overpayment", pay, ("bad","bad-ref",6001,stamp))
        check("cash review invalidated", scalar("SELECT cash_complete FROM crm_month_review_v507") == 0)
        rejects("invoice net exceeds gross", "INSERT INTO crm_invoice_net_v507 VALUES('invoice',10001,?)", (stamp,))
        db.execute("INSERT INTO crm_invoice_net_v507 VALUES('invoice',8000,?)", (stamp,))
        db.execute("INSERT INTO crm_costs_v507(id,ref,category,channel,incurred_date,net_minor,created_at) VALUES('cost','SYNTHETIC-COST','acquisition','organic','2026-01-01',1000,?)", (stamp,))
        check("cost review invalidated", scalar("SELECT cost_complete FROM crm_month_review_v507") == 0)
        db.execute("INSERT INTO crm_acquisitions_v507 VALUES('c1','2026-01-01','organic',?)", (stamp,))
        check("acquisition review invalidated", scalar("SELECT acquisition_complete FROM crm_month_review_v507") == 0)
        check("foreign key integrity", not db.execute("PRAGMA foreign_key_check").fetchall())
        check("SQLite integrity", scalar("PRAGMA integrity_check") == "ok")
        return {"database": "PASS", "checks": checks, "count": len(checks), "storage": "in-memory only"}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worker", type=Path, help="Local raw deployed JS module, not multipart response")
    parser.add_argument("--independent-base", type=Path, help="Independently built V5.0.3 baseline")
    args = parser.parse_args()
    require(not args.independent_base or args.worker, "--independent-base requires --worker")
    output = {"database": database(), "source": "NOT_TESTED"}
    if args.worker:
        output["source"] = reconcile(args.worker, args.independent_base)
    print(json.dumps(output, indent=2))
    # This is a local acceptance harness, never a production deployment command.

if __name__ == "__main__":
    main()
