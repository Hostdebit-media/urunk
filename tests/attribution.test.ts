import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLeadAttribution, captureLeadAttribution, ATTRIBUTION_TTL_MS } from '../src/utils/attribution.ts';

test('normalizes bounded UTM and landing-page fields', () => {
  const result = normalizeLeadAttribution({
    consent_analytics: false,
    landing_page: '/tarifs?utm_source=ignored#top',
    utm_source: ' newsletter\n',
    utm_campaign: 'winter',
  });
  assert.deepEqual(result, {
    consent_analytics: false,
    landing_page: '/tarifs',
    utm_source: 'newsletter',
    utm_campaign: 'winter',
  });
});

test('rejects protocol-relative landing pages and invalid referrer hosts', () => {
  const result = normalizeLeadAttribution({
    landing_page: '//evil.example/path',
    referrer_host: '.evil.example',
  });
  assert.equal(result, null);
});

test('does not retain analytics client IDs or timestamps without consent', () => {
  const now = Date.now();
  const result = normalizeLeadAttribution({
    consent_analytics: false,
    ga_client_id: '123.456',
    first_touch_at: new Date(now).toISOString(),
    utm_source: 'partner',
  }, now);
  assert.deepEqual(result, { consent_analytics: false, utm_source: 'partner' });
});

test('accepts analytics identifiers only with explicit consent and valid shape', () => {
  const now = Date.now();
  const timestamp = new Date(now - 1000).toISOString();
  const result = normalizeLeadAttribution({
    consent_analytics: true,
    ga_client_id: '123.456',
    first_touch_at: timestamp,
    last_touch_at: new Date(now + 48 * 60 * 60 * 1000).toISOString(),
  }, now);
  assert.deepEqual(result, {
    consent_analytics: true,
    ga_client_id: '123.456',
    first_touch_at: timestamp,
  });
});

test('drops expired timestamps and malformed click identifiers', () => {
  const now = Date.now();
  const result = normalizeLeadAttribution({
    consent_analytics: true,
    first_touch_at: new Date(now - ATTRIBUTION_TTL_MS - 1000).toISOString(),
    gclid: 'invalid value with spaces',
  }, now);
  assert.equal(result, null);
});

test('captures campaign parameters and referrer host without reading analytics cookies', () => {
  const result = captureLeadAttribution({
    pathname: '/en/pricing',
    search: '?utm_source=google&gclid=abc_123',
    referrer: 'https://www.google.com/search?q=urunk',
    analyticsConsent: false,
    now: 1_800_000_000_000,
  });
  assert.deepEqual(result, {
    consent_analytics: false,
    landing_page: '/en/pricing',
    referrer_host: 'www.google.com',
    utm_source: 'google',
    gclid: 'abc_123',
  });
});
