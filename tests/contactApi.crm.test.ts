import assert from "node:assert/strict";
import test from "node:test";
import { handleContactRequest, resetContactRateLimitStore, type ContactEnv } from "../src/server/contactApi";
import type { D1DatabaseBinding, D1PreparedStatement, D1Result } from "../src/server/crmApi";

class ContactStatement implements D1PreparedStatement {
  values: unknown[] = [];
  constructor(readonly sql: string) {}
  bind(...values: unknown[]): D1PreparedStatement { this.values = values; return this; }
  async first<T = any>(): Promise<T | null> { return null; }
  async all<T = any>(): Promise<D1Result<T>> { return { success: true, results: [] }; }
  async run<T = any>(): Promise<D1Result<T>> { return { success: true, meta: { changes: 1 } }; }
}
class ContactD1 implements D1DatabaseBinding {
  statements: ContactStatement[][] = [];
  constructor(private changes: [number, number] = [2, 1]) {}
  prepare(sql: string): D1PreparedStatement { return new ContactStatement(sql); }
  async batch<T = any>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    this.statements.push(statements as ContactStatement[]);
    return [
      { success: true, meta: { changes: this.changes[0] } },
      { success: true, meta: { changes: this.changes[1] } },
    ];
  }
}
function makeRequest(payload: Record<string, unknown>, key?: string): Request {
  const headers = new Headers({
    origin: "https://urunk.com",
    "content-type": "application/json",
    accept: "application/json",
  });
  if (key) headers.set("x-idempotency-key", key);
  return new Request("https://urunk.com/api/contact", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}
const payload = {
  lang: "en",
  source: "service_page_en",
  name: "Nadia Benali",
  email: "nadia@example.com",
  phone: "+212 600 000 000",
  business: "Riad Atlas",
  service: "hotel-seo",
  message: "Please contact me.",
  privacyAccepted: true,
};

test("contact API accepts a lead only after lead and notification queue persistence", async () => {
  resetContactRateLimitStore();
  const db = new ContactD1();
  let scheduled: Promise<unknown> | undefined;
  const response = await handleContactRequest(
    makeRequest(payload, "urunk-contact-test-001"),
    { CRM_DB: db, RESEND_API_KEY: "re_test" } as ContactEnv,
    {
      clientIp: "192.0.2.10",
      waitUntil: (promise) => { scheduled = promise; },
    }
  );
  assert.equal(response.status, 200);
  const body = await response.json() as { ok: boolean; code: string; notification: string };
  assert.equal(body.ok, true);
  assert.equal(body.code, "LEAD_SAVED");
  assert.equal(body.notification, "queued");
  assert.equal(db.statements.length, 1);
  assert.equal(db.statements[0].length, 2);
  assert.match(db.statements[0][0].sql, /INSERT INTO crm_leads/);
  assert.match(db.statements[0][1].sql, /INSERT INTO crm_notification_queue/);
  await scheduled;
});

test("contact API refuses to send when CRM storage is unavailable", async () => {
  resetContactRateLimitStore();
  let sends = 0;
  const response = await handleContactRequest(
    makeRequest({ ...payload, message: "CRM binding missing test" }),
    { RESEND_API_KEY: "re_test" },
    {
      clientIp: "192.0.2.11",
      fetchImpl: async () => {
        sends += 1;
        return new Response(JSON.stringify({ id: "re_should_not_send" }), { status: 200 });
      },
    }
  );
  assert.equal(response.status, 503);
  const body = await response.json() as { ok: boolean; code: string };
  assert.equal(body.ok, false);
  assert.equal(body.code, "CRM_STORAGE_FAILED");
  assert.equal(sends, 0);
});

test("contact API reports a persisted fingerprint conflict as a duplicate", async () => {
  resetContactRateLimitStore();
  const db = new ContactD1([0, 0]);
  const response = await handleContactRequest(
    makeRequest({ ...payload, message: "duplicate fingerprint test" }),
    { CRM_DB: db } as ContactEnv,
    { clientIp: "192.0.2.12", waitUntil: () => undefined }
  );
  assert.equal(response.status, 409);
  const body = await response.json() as { code: string };
  assert.equal(body.code, "DUPLICATE_SUBMISSION");
});
