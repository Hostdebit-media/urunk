-- Isolated local D1 baseline for native CRM acceptance. Not a production migration.

CREATE TABLE IF NOT EXISTS crm_leads (
 id TEXT PRIMARY KEY,
 request_key TEXT UNIQUE,
 fingerprint TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 name TEXT NOT NULL,
 email TEXT NOT NULL DEFAULT '',
 phone TEXT NOT NULL DEFAULT '',
 business TEXT NOT NULL DEFAULT '',
 service TEXT NOT NULL,
 message TEXT NOT NULL DEFAULT '',
 lang TEXT NOT NULL CHECK(lang IN ('fr','en')),
 source TEXT NOT NULL,
 page_path TEXT NOT NULL DEFAULT '',
 privacy_accepted_at TEXT NOT NULL,
 analytics_consent INTEGER NOT NULL CHECK(analytics_consent IN (0,1)),
 landing_page TEXT NOT NULL DEFAULT '',
 referrer_host TEXT NOT NULL DEFAULT '',
 utm_source TEXT NOT NULL DEFAULT '',
 utm_medium TEXT NOT NULL DEFAULT '',
 utm_campaign TEXT NOT NULL DEFAULT '',
 stage TEXT NOT NULL DEFAULT 'new' CHECK(stage IN ('new','contacted','qualified','proposal','won','lost')),
 notification_status TEXT NOT NULL DEFAULT 'pending' CHECK(notification_status IN ('pending','accepted','failed','unknown','sent','delivered','bounced','complained','delivery_delayed','suppressed')),
 provider_id TEXT,
 notification_updated_at TEXT,
 value_minor INTEGER NOT NULL DEFAULT 0 CHECK(value_minor >= 0 AND value_minor <= 100000000000),
 follow_up TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '',
 revision INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS crm_leads_stage_created ON crm_leads(stage,created_at DESC);
CREATE INDEX IF NOT EXISTS crm_leads_created ON crm_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS crm_leads_provider ON crm_leads(provider_id);
CREATE TABLE IF NOT EXISTS crm_history (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 lead_id TEXT NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
 occurred_at TEXT NOT NULL,
 action TEXT NOT NULL,
 previous_stage TEXT,
 next_stage TEXT
);
CREATE INDEX IF NOT EXISTS crm_history_lead ON crm_history(lead_id,occurred_at);
CREATE TRIGGER IF NOT EXISTS crm_lead_created AFTER INSERT ON crm_leads BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action,next_stage) VALUES(NEW.id,NEW.created_at,'captured',NEW.stage);
END;
CREATE TRIGGER IF NOT EXISTS crm_lead_updated AFTER UPDATE OF revision ON crm_leads WHEN NEW.revision<>OLD.revision BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action,previous_stage,next_stage) VALUES(NEW.id,NEW.updated_at,'commercial_update',OLD.stage,NEW.stage);
END;
CREATE TRIGGER IF NOT EXISTS crm_notification_updated AFTER UPDATE OF notification_status ON crm_leads WHEN NEW.notification_status<>OLD.notification_status BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action) VALUES(NEW.id,COALESCE(NEW.notification_updated_at,NEW.updated_at),'notification_'||NEW.notification_status);
END;

CREATE TABLE IF NOT EXISTS crm_notification_queue (
 lead_id TEXT PRIMARY KEY REFERENCES crm_leads(id) ON DELETE CASCADE,
 payload TEXT NOT NULL,
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL,
 next_attempt_at TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 4),
 lease_token TEXT NOT NULL DEFAULT '',
 lease_until TEXT NOT NULL DEFAULT '',
 last_status TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS crm_queue_due ON crm_notification_queue(next_attempt_at,lease_until);
CREATE TABLE IF NOT EXISTS crm_quotes (
 lead_id TEXT PRIMARY KEY REFERENCES crm_leads(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 scope TEXT NOT NULL,
 amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN 0 AND 100000000000),
 valid_until TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL CHECK(status IN ('draft','issued','accepted','declined')),
 revision INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_ops_runs (
 job TEXT PRIMARY KEY,
 last_run TEXT NOT NULL,
 attempted INTEGER NOT NULL,
 accepted INTEGER NOT NULL,
 remaining INTEGER NOT NULL,
 state TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS crm_quote_created AFTER INSERT ON crm_quotes BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action) VALUES(NEW.lead_id,NEW.created_at,'quote_created');
END;
CREATE TRIGGER IF NOT EXISTS crm_quote_updated AFTER UPDATE OF revision ON crm_quotes WHEN NEW.revision<>OLD.revision BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action) VALUES(NEW.lead_id,NEW.updated_at,'quote_'||NEW.status);
END;

-- V5.0.4 additive migration; apply once after inspecting PRAGMA table_info.
ALTER TABLE crm_leads ADD COLUMN qualification_website TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN qualification_sector TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN qualification_goal TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN qualification_budget TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN qualification_timeframe TEXT NOT NULL DEFAULT '';

-- V5.0.5 additive migration. Existing leads are retained.
ALTER TABLE crm_leads ADD COLUMN last_follow_up_at TEXT NOT NULL DEFAULT '';
CREATE TRIGGER IF NOT EXISTS crm_followup_recorded_v505 AFTER UPDATE OF last_follow_up_at ON crm_leads
WHEN NEW.last_follow_up_at<>OLD.last_follow_up_at AND NEW.last_follow_up_at<>''
BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action,previous_stage,next_stage)
 VALUES(NEW.id,NEW.last_follow_up_at,'followup_recorded',OLD.stage,NEW.stage);
END;
CREATE TRIGGER IF NOT EXISTS crm_followup_date_v505 AFTER UPDATE OF follow_up ON crm_leads
WHEN NEW.follow_up<>OLD.follow_up
BEGIN
 INSERT INTO crm_history(lead_id,occurred_at,action,previous_stage,next_stage)
 VALUES(NEW.id,NEW.updated_at,'followup_rescheduled',OLD.stage,NEW.stage);
END;

-- V5.0.6: manual commercial ledger, MAD minor units. No payment processor.
CREATE TABLE IF NOT EXISTS crm_clients_v506 (
 id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 160),
 lead_id TEXT UNIQUE REFERENCES crm_leads(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_contracts_v506 (
 id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES crm_clients_v506(id) ON DELETE RESTRICT,
 offer TEXT NOT NULL CHECK(offer IN ('seo-growth','ads-performance','growth-partner','maintenance','custom')),
 signed_ref TEXT NOT NULL DEFAULT '', status TEXT NOT NULL CHECK(status IN ('draft','active','paused','ended')),
 monthly_minor INTEGER NOT NULL CHECK(monthly_minor BETWEEN 1 AND 100000000000),
 start_date TEXT NOT NULL, renewal_date TEXT NOT NULL DEFAULT '', end_date TEXT NOT NULL DEFAULT '',
 revision INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(status='draft' OR length(trim(signed_ref))>0),
 CHECK(renewal_date='' OR renewal_date>=start_date), CHECK(end_date='' OR end_date>=start_date),
 CHECK((status='ended' AND end_date<>'') OR (status<>'ended' AND end_date=''))
);
CREATE TABLE IF NOT EXISTS crm_invoices_v506 (
 id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES crm_clients_v506(id) ON DELETE RESTRICT,
 contract_id TEXT REFERENCES crm_contracts_v506(id) ON DELETE RESTRICT,
 invoice_ref TEXT NOT NULL UNIQUE, amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN 1 AND 100000000000),
 issue_date TEXT NOT NULL, due_date TEXT NOT NULL CHECK(due_date>=issue_date), created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_payments_v506 (
 id TEXT PRIMARY KEY, invoice_id TEXT NOT NULL REFERENCES crm_invoices_v506(id) ON DELETE RESTRICT,
 payment_ref TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN 1 AND 100000000000),
 received_date TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(invoice_id,payment_ref)
);
CREATE TRIGGER IF NOT EXISTS crm_invoice_contract_v506 BEFORE INSERT ON crm_invoices_v506
WHEN NEW.contract_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM crm_contracts_v506 WHERE id=NEW.contract_id AND client_id=NEW.client_id)
BEGIN SELECT RAISE(ABORT,'contract_client_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS crm_payment_limit_v506 BEFORE INSERT ON crm_payments_v506
WHEN NEW.amount_minor+COALESCE((SELECT SUM(amount_minor) FROM crm_payments_v506 WHERE invoice_id=NEW.invoice_id),0)>(SELECT amount_minor FROM crm_invoices_v506 WHERE id=NEW.invoice_id)
 OR NEW.received_date<(SELECT issue_date FROM crm_invoices_v506 WHERE id=NEW.invoice_id)
BEGIN SELECT RAISE(ABORT,'payment_amount_or_date_invalid'); END;
CREATE INDEX IF NOT EXISTS crm_contract_client_v506 ON crm_contracts_v506(client_id);
CREATE INDEX IF NOT EXISTS crm_invoice_client_v506 ON crm_invoices_v506(client_id);
CREATE INDEX IF NOT EXISTS crm_payment_invoice_v506 ON crm_payments_v506(invoice_id);

CREATE UNIQUE INDEX IF NOT EXISTS crm_contract_signed_v506 ON crm_contracts_v506(client_id,offer,signed_ref) WHERE signed_ref<>'';

-- V5.0.7: management accounting only; amounts in MAD minor units.
CREATE TABLE IF NOT EXISTS crm_costs_v507 (
 id TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, category TEXT NOT NULL CHECK(category IN ('acquisition','delivery','overhead')),
 channel TEXT NOT NULL DEFAULT '' CHECK(channel IN ('','organic','paid_search','paid_social','referral','direct','other','unknown')),
 client_id TEXT REFERENCES crm_clients_v506(id) ON DELETE RESTRICT,
 incurred_date TEXT NOT NULL, net_minor INTEGER NOT NULL CHECK(net_minor BETWEEN 1 AND 100000000000),
 paid_date TEXT NOT NULL DEFAULT '', paid_minor INTEGER NOT NULL DEFAULT 0 CHECK(paid_minor BETWEEN 0 AND 100000000000),
 created_at TEXT NOT NULL,
 CHECK((category='acquisition' AND channel<>'') OR (category<>'acquisition' AND channel='')),
 CHECK(category='delivery' OR client_id IS NULL),
 CHECK((paid_date='' AND paid_minor=0) OR (paid_date<>'' AND paid_minor>0))
);
CREATE TABLE IF NOT EXISTS crm_invoice_net_v507 (
 invoice_id TEXT PRIMARY KEY REFERENCES crm_invoices_v506(id) ON DELETE RESTRICT,
 net_minor INTEGER NOT NULL CHECK(net_minor BETWEEN 0 AND 100000000000), updated_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS crm_invoice_net_limit_v507 BEFORE INSERT ON crm_invoice_net_v507
WHEN NEW.net_minor>(SELECT amount_minor FROM crm_invoices_v506 WHERE id=NEW.invoice_id)
BEGIN SELECT RAISE(ABORT,'net_exceeds_invoice'); END;
CREATE TRIGGER IF NOT EXISTS crm_invoice_net_update_v507 BEFORE UPDATE ON crm_invoice_net_v507
WHEN NEW.net_minor>(SELECT amount_minor FROM crm_invoices_v506 WHERE id=NEW.invoice_id)
BEGIN SELECT RAISE(ABORT,'net_exceeds_invoice'); END;
CREATE TABLE IF NOT EXISTS crm_acquisitions_v507 (
 client_id TEXT PRIMARY KEY REFERENCES crm_clients_v506(id) ON DELETE RESTRICT,
 acquired_date TEXT NOT NULL,
 channel TEXT NOT NULL CHECK(channel IN ('organic','paid_search','paid_social','referral','direct','other','unknown')),
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_month_review_v507 (
 month TEXT PRIMARY KEY, cost_complete INTEGER NOT NULL CHECK(cost_complete IN (0,1)),
 acquisition_complete INTEGER NOT NULL CHECK(acquisition_complete IN (0,1)),
 cash_complete INTEGER NOT NULL CHECK(cash_complete IN (0,1)), reviewed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS crm_cost_date_v507 ON crm_costs_v507(incurred_date,category);
CREATE INDEX IF NOT EXISTS crm_acq_date_v507 ON crm_acquisitions_v507(acquired_date,channel);

-- Any subsequent source entry invalidates an earlier completeness review.
CREATE TRIGGER IF NOT EXISTS crm_cost_review_v507 AFTER INSERT ON crm_costs_v507
BEGIN UPDATE crm_month_review_v507 SET cost_complete=0,cash_complete=0 WHERE month IN (substr(NEW.incurred_date,1,7),substr(NEW.paid_date,1,7)); END;
CREATE TRIGGER IF NOT EXISTS crm_acq_review_insert_v507 AFTER INSERT ON crm_acquisitions_v507
BEGIN UPDATE crm_month_review_v507 SET acquisition_complete=0 WHERE month=substr(NEW.acquired_date,1,7); END;
CREATE TRIGGER IF NOT EXISTS crm_acq_review_update_v507 AFTER UPDATE ON crm_acquisitions_v507
BEGIN UPDATE crm_month_review_v507 SET acquisition_complete=0 WHERE month IN (substr(OLD.acquired_date,1,7),substr(NEW.acquired_date,1,7)); END;
CREATE TRIGGER IF NOT EXISTS crm_cash_review_v507 AFTER INSERT ON crm_payments_v506
BEGIN UPDATE crm_month_review_v507 SET cash_complete=0 WHERE month=substr(NEW.received_date,1,7); END;
