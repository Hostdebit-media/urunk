import assert from "node:assert/strict";
import test from "node:test";
import { persistCrmLeadAndQueue, type D1DatabaseBinding, type D1PreparedStatement, type D1Result, type CrmLeadPersistenceInput } from "../src/server/crmApi";
class RecordingStatement implements D1PreparedStatement {
  values: unknown[] = [];
  constructor(readonly sql: string) {}
  bind(...values: unknown[]): D1PreparedStatement { this.values = values; return this; }
  async first<T = any>(): Promise<T | null> { return null; }
  async all<T = any>(): Promise<D1Result<T>> { return { success: true, results: [] }; }
  async run<T = any>(): Promise<D1Result<T>> { return { success: true, meta: { changes: 1 } }; }
}
class RecordingD1 implements D1DatabaseBinding {
  batches: RecordingStatement[][] = [];
  changes: [number, number] = [2, 1];
  prepare(sql: string): D1PreparedStatement { return new RecordingStatement(sql); }
  async batch<T = any>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    this.batches.push(statements as RecordingStatement[]);
    return [{ success: true, meta: { changes: this.changes[0] } }, { success: true, meta: { changes: this.changes[1] } }];
  }
}
const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);
const INPUT: CrmLeadPersistenceInput = {
  name: "Nadia Benali", email: "nadia@example.com", phone: "+212 600 000 000",
  business: "Riad Atlas", service: "hotel-seo", message: "Please contact me about the website.",
  lang: "en", source: "service_page_en", pageUrl: "https://www.urunk.com/en/hotel-seo?utm_source=google",
  clientKey: "urunk-test-key-123", analyticsConsent: false,
  attribution: { consent_analytics: false, landing_page: "/en/hotel-seo", referrer_host: "google.com", utm_source: "google", gclid: "click-id-123" },
};
const MAIL = { from: "Urunk Website <leads@urunk.com>", to: ["contact@urunk.com"], subject: "New inquiry", text: "New website inquiry", html: "<p>New website inquiry</p>" };

test("lead and notification queue are written in one D1 batch", async () => {
  const db = new RecordingD1();
  const result = await persistCrmLeadAndQueue({ CRM_DB: db }, INPUT, MAIL, NOW);
  assert.equal(result.status, "created");
  if (result.status !== "created") return;
  assert.match(result.id, /^[0-9a-f-]{36}$/i);
  assert.equal(db.batches.length, 1);
  assert.equal(db.batches[0].length, 2);
  const [lead, queue] = db.batches[0];
  assert.match(lead.sql, /INSERT INTO crm_leads/);
  assert.match(lead.sql, /utm_term/);
  assert.match(lead.sql, /gclid/);
  assert.match(lead.sql, /ga_client_id/);
  assert.match(queue.sql, /INSERT INTO crm_notification_queue/);
  assert.match(queue.sql, /SELECT id/);
  assert.equal(lead.values[1], await sha256("client|" + INPUT.clientKey));
  assert.notEqual(lead.values[1], INPUT.clientKey);
  assert.equal(lead.values[15], 0);
  assert.equal(lead.values[16], "");
  assert.equal(lead.values[18], "");
  assert.equal(lead.values[24], "");
  assert.equal(queue.values[1], "urunk-crm-" + result.id);
  assert.deepEqual(JSON.parse(String(queue.values[0])), MAIL);
});
test("analytics attribution is stored only when analytics consent is explicit", async () => {
  const db = new RecordingD1(), firstTouch = new Date(NOW).toISOString();
  const input: CrmLeadPersistenceInput = {
    ...INPUT, analyticsConsent: true,
    attribution: {
      consent_analytics: true, landing_page: "/en/pricing?utm_source=google", referrer_host: "google.com",
      utm_source: "google", utm_term: "hotel seo", gclid: "gclid123", ga_client_id: "123.456",
      first_touch_at: firstTouch, last_touch_at: firstTouch,
    },
  };
  await persistCrmLeadAndQueue({ CRM_DB: db }, input, MAIL, NOW);
  const values = db.batches[0][0].values;
  assert.equal(values[15], 1);
  assert.equal(values[16], "/en/pricing");
  assert.equal(values[17], "google.com");
  assert.equal(values[18], "google");
  assert.equal(values[21], "hotel seo");
  assert.equal(values[24], "gclid123");
  assert.equal(values[28], "123.456");
  assert.equal(values[29], firstTouch);
  assert.equal(values[30], firstTouch);
});
test("a uniqueness conflict is reported as a duplicate without a partial queue insert", async () => {
  const db = new RecordingD1(); db.changes = [0, 0];
  assert.deepEqual(await persistCrmLeadAndQueue({ CRM_DB: db }, INPUT, MAIL, NOW), { status: "duplicate" });
});
test("an incomplete atomic write fails closed instead of accepting an unqueued lead", async () => {
  const db = new RecordingD1(); db.changes = [2, 0];
  await assert.rejects(persistCrmLeadAndQueue({ CRM_DB: db }, INPUT, MAIL, NOW), /CRM_ATOMIC_PERSISTENCE_INVARIANT_FAILED/);
});
test("missing CRM_DB fails closed", async () => {
  await assert.rejects(persistCrmLeadAndQueue({}, INPUT, MAIL, NOW), /CRM_DB_UNAVAILABLE/);
});
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
