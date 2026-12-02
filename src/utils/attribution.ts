/**
 * Consent-aware, bounded lead attribution shared by browser and Worker code.
 * Analytics identifiers are accepted only when analytics consent is explicit.
 */
export const ATTRIBUTION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const UTM_KEYS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id'] as const;
export const CLICK_ID_KEYS = ['gclid','gbraid','wbraid','msclkid'] as const;
export type AttributionPayload = {
  consent_analytics: boolean;
  landing_page?: string;
  referrer_host?: string;
  ga_client_id?: string;
  first_touch_at?: string;
  last_touch_at?: string;
} & Partial<Record<(typeof UTM_KEYS)[number] | (typeof CLICK_ID_KEYS)[number], string>>;

export function cleanAttributionValue(value: string, maxLength = 160): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
function cleanClickId(value: string): string {
  const cleaned = cleanAttributionValue(value, 200);
  return /^[A-Za-z0-9._~-]{1,200}$/.test(cleaned) ? cleaned : '';
}
export function normalizeLeadAttribution(raw: unknown, now = Date.now()): AttributionPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  const payload: AttributionPayload = { consent_analytics: data.consent_analytics === true };
  let hasSignal = false;
  if (typeof data.landing_page === 'string') {
    const cleaned = cleanAttributionValue(data.landing_page, 200).split(/[?#]/)[0];
    if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
      payload.landing_page = cleaned;
      hasSignal = true;
    }
  }
  if (typeof data.referrer_host === 'string') {
    const host = cleanAttributionValue(data.referrer_host, 120).toLowerCase();
    if (/^[a-z0-9.-]{1,120}$/.test(host) && !host.startsWith('.') && !host.endsWith('.')) {
      payload.referrer_host = host;
      hasSignal = true;
    }
  }
  for (const key of UTM_KEYS) {
    if (typeof data[key] !== 'string') continue;
    const value = cleanAttributionValue(data[key] as string, 160);
    if (value) { payload[key] = value; hasSignal = true; }
  }
  for (const key of CLICK_ID_KEYS) {
    if (typeof data[key] !== 'string') continue;
    const value = cleanClickId(data[key] as string);
    if (value) { payload[key] = value; hasSignal = true; }
  }
  if (typeof data.ga_client_id === 'string') {
    const value = cleanAttributionValue(data.ga_client_id, 40);
    if (/^\d{1,20}\.\d{1,20}$/.test(value) && payload.consent_analytics) {
      payload.ga_client_id = value;
      hasSignal = true;
    }
  }
  if (payload.consent_analytics) {
    for (const key of ['first_touch_at','last_touch_at'] as const) {
      if (typeof data[key] !== 'string') continue;
      const value = cleanAttributionValue(data[key] as string, 40);
      const timestamp = Date.parse(value);
      if (Number.isFinite(timestamp) && timestamp <= now + 24*60*60*1000 && now-timestamp <= ATTRIBUTION_TTL_MS) {
        payload[key] = value;
        hasSignal = true;
      }
    }
  }
  return hasSignal ? payload : null;
}

/** Capture only the current landing/referrer signals; never reads analytics cookies. */
export function captureLeadAttribution(input: {
  pathname: string; search: string; referrer?: string; analyticsConsent: boolean; now?: number;
}): AttributionPayload | null {
  const params = new URLSearchParams(input.search);
  const raw: Record<string, unknown> = {
    consent_analytics: input.analyticsConsent,
    landing_page: input.pathname,
  };
  for (const key of [...UTM_KEYS, ...CLICK_ID_KEYS]) {
    const value = params.get(key);
    if (value) raw[key] = value;
  }
  if (input.referrer) {
    try { raw.referrer_host = new URL(input.referrer).hostname; } catch { /* ignore invalid referrer */ }
  }
  const now = new Date(input.now ?? Date.now()).toISOString();
  if (input.analyticsConsent) { raw.first_touch_at = now; raw.last_touch_at = now; }
  return normalizeLeadAttribution(raw, input.now);
}
