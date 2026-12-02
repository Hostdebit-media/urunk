var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/data/canonicalRoutes.ts
var migratedServiceSlugs = [
  ["agence-web-maroc", "web-design-morocco"],
  ["agence-web-casablanca", "web-design-casablanca"],
  ["agence-seo-maroc", "seo-agency-morocco"],
  ["agence-seo-casablanca", "seo-agency-casablanca"],
  ["seo-hotel", "hotel-seo"],
  ["marketing-digital-hotelier", "hotel-digital-marketing"],
  ["site-web-hotel", "hotel-website-design"],
  ["reservation-directe", "direct-booking"],
  ["google-ads-maroc", "google-ads-morocco"],
  ["referencement-local-casablanca", "local-seo-casablanca"],
  ["seo-riad-marrakech", "riad-seo-marrakech"],
  ["site-web-riad-marrakech", "riad-website-design-marrakech"]
];
var migratedServicePaths = new Map(
  migratedServiceSlugs.flatMap(([fr, en]) => [
    ["/" + fr, "/services/" + fr],
    ["/en/" + en, "/en/services/" + en]
  ])
);
var retiredExpertisePaths = /* @__PURE__ */ new Map([
  ["/expertise/creation-site-web/casablanca", "/services/agence-web-casablanca"],
  ["/en/expertise/web-design/casablanca", "/en/services/web-design-casablanca"],
  ["/expertise/referencement-local/casablanca", "/services/referencement-local-casablanca"],
  ["/en/expertise/local-seo/casablanca", "/en/services/local-seo-casablanca"],
  ["/expertise/seo-hotel/hotels-resorts", "/services/seo-hotel"],
  ["/en/expertise/hotel-seo/hotels-resorts", "/en/services/hotel-seo"]
]);
var LEGACY_FR_REDIRECTS = new Map(Object.entries({
  "/fr": "/",
  "/fr/pricing": "/tarifs",
  "/fr/about": "/a-propos",
  "/fr/work": "/realisations",
  "/fr/terms-of-service": "/conditions-generales",
  "/fr/privacy-policy": "/politique-de-confidentialite",
  "/fr/sitemap": "/plan-du-site",
  "/fr/html-sitemap": "/plan-du-site",
  "/fr/thank-you": "/merci",
  "/fr/services/website-design": "/services/creation-site-web",
  "/fr/services/google-ads": "/google-ads-maroc",
  "/fr/services/gestion-google-ads": "/google-ads-maroc",
  "/fr/services/meta-ads": "/services/gestion-publicites-meta",
  "/fr/services/bundle": "/services/bundle-site-ads",
  "/fr/industries/hotels-resorts": "/secteurs/hotels-resorts",
  "/fr/industries/riads-boutique-hotels": "/secteurs/riads-maisons-hotes",
  "/fr/industries/tour-operators": "/secteurs/tour-operateurs",
  "/fr/industries/restaurants-catering": "/secteurs/restaurants-traiteurs",
  "/fr/industries/corporate-smes": "/secteurs/pme-entreprises",
  "/fr/industries/ecommerce": "/secteurs/hotels-resorts",
  "/fr/locations": "/zones",
  "/fr/locations/morocco": "/zones/maroc",
  "/fr/locations/casablanca": "/zones/casablanca",
  "/fr/locations/marrakech": "/zones/marrakech",
  "/fr/locations/rabat": "/zones/rabat",
  "/fr/locations/agadir": "/zones/agadir"
}));
var CANONICAL_REDIRECTS = new Map(Object.entries({
  "/services/gestion-google-ads": "/google-ads-maroc",
  "/services/bundle": "/services/bundle-site-ads",
  "/en/services/bundle": "/en/services/bundle-site-ads",
  "/en/seo-riad-marrakech": "/en/riad-seo-marrakech",
  "/en/services/meta-ads-management": "/en/services/meta-ads",
  "/en/website-design": "/en/services/website-design",
  "/en/seo-morocco": "/en/seo-agency-morocco",
  "/creation-site-web": "/services/creation-site-web",
  "/blog/pages-atterrissage-haute-conversion-hotels": "/blog/landing-pages-hotels",
  "/en/blog/high-converting-hotel-landing-pages": "/en/blog/landing-pages-hotels",
  "/blog/etudes-de-cas-succes-hotellerie": "/realisations",
  "/en/blog/case-study-roundup-success": "/en/work",
  "/secteurs/ecommerce": "/secteurs/hotels-resorts",
  "/en/industries/ecommerce": "/en/industries/hotels-resorts",
  "/about": "/en/about",
  "/pricing": "/en/pricing",
  "/work": "/en/work",
  "/locations": "/en/locations",
  "/terms-of-service": "/en/terms-of-service",
  "/privacy-policy": "/en/privacy-policy",
  "/thank-you": "/en/thank-you",
  "/web-design-morocco": "/en/web-design-morocco",
  "/web-design-casablanca": "/en/web-design-casablanca",
  "/seo-morocco": "/en/seo-agency-morocco",
  "/seo-agency-morocco": "/en/seo-agency-morocco",
  "/seo-agency-casablanca": "/en/seo-agency-casablanca",
  "/hotel-seo": "/en/hotel-seo",
  "/hotel-digital-marketing": "/en/hotel-digital-marketing",
  "/hotel-website-design": "/en/hotel-website-design",
  "/direct-booking": "/en/direct-booking",
  "/google-ads-morocco": "/en/google-ads-morocco",
  "/local-seo-casablanca": "/en/local-seo-casablanca",
  "/riad-seo-marrakech": "/en/riad-seo-marrakech",
  "/riad-website-design-marrakech": "/en/riad-website-design-marrakech",
  "/services/website-design": "/en/services/website-design",
  "/services/google-ads": "/en/services/google-ads-morocco",
  "/en/services/google-ads": "/en/services/google-ads-morocco",
  "/services/meta-ads": "/en/services/meta-ads",
  "/sitemap": "/plan-du-site",
  "/html-sitemap": "/plan-du-site",
  "/en/html-sitemap": "/en/sitemap",
  "/services/creation-site-web-maroc": "/services/creation-site-web",
  "/work/nomad-eats-traiteur": "/realisations/nomad-eats-traiteur",
  "/work/art-house-marrakech-case-study": "/en/work/art-house-marrakech",
  "/realisations/art-house-marrakech-case-study": "/realisations/art-house-marrakech"
}));
function isWorkerStaticAssetPath(normalizedPathname) {
  return normalizedPathname.startsWith("/assets/") || normalizedPathname.startsWith("/images/") || normalizedPathname.startsWith("/icons/") || /\.(?:js|mjs|css|map|json|xml|txt|ico|svg|png|jpe?g|webp|avif|gif|woff2?|ttf|eot|webmanifest)$/i.test(
    normalizedPathname
  );
}
__name(isWorkerStaticAssetPath, "isWorkerStaticAssetPath");
function resolveCanonicalRedirect(pathname) {
  const lower = pathname.toLowerCase();
  if (isWorkerStaticAssetPath(lower) || lower === "/404" || lower === "/404.html" || lower.startsWith("/api/")) {
    return null;
  }
  let target = pathname.replace(/\/+$/, "") || "/";
  if (target.toLowerCase().endsWith("/index.html")) {
    target = target.slice(0, -11) || "/";
  } else {
    target = target.replace(/\.html?$/i, "") || "/";
  }
  const legacyFrench = LEGACY_FR_REDIRECTS.get(target.toLowerCase());
  if (legacyFrench) {
    target = legacyFrench;
  } else if (target.toLowerCase().startsWith("/fr/")) {
    target = target.slice(3);
  }
  const mapped = CANONICAL_REDIRECTS.get(target.toLowerCase());
  if (mapped) {
    target = mapped;
  } else if (/^\/(industries|locations|work)\//i.test(target)) {
    target = "/en" + target;
  }
  target = migratedServicePaths.get(target.toLowerCase()) ?? retiredExpertisePaths.get(target.toLowerCase()) ?? target;
  return target === pathname ? null : target;
}
__name(resolveCanonicalRedirect, "resolveCanonicalRedirect");

// src/utils/attribution.ts
var ATTRIBUTION_TTL_MS = 90 * 24 * 60 * 60 * 1e3;
var UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id"
];
var CLICK_ID_KEYS = ["gclid", "gbraid", "wbraid", "msclkid"];
function cleanAttributionValue(value, maxLength = 160) {
  if (!value) return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}
__name(cleanAttributionValue, "cleanAttributionValue");
function cleanClickId(value) {
  const cleaned = cleanAttributionValue(value, 200);
  return /^[A-Za-z0-9._~-]{1,200}$/.test(cleaned) ? cleaned : "";
}
__name(cleanClickId, "cleanClickId");
function cleanPathname(pathname) {
  const cleaned = cleanAttributionValue(pathname, 200);
  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}
__name(cleanPathname, "cleanPathname");
function normalizeLeadAttribution(raw, now = Date.now()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw;
  const payload = {
    consent_analytics: data.consent_analytics === true
  };
  let hasSignal = false;
  if (typeof data.landing_page === "string") {
    const cleaned = cleanAttributionValue(data.landing_page, 200).split(/[?#]/)[0];
    if (cleaned.startsWith("/")) {
      payload.landing_page = cleanPathname(cleaned);
      hasSignal = true;
    }
  }
  if (typeof data.referrer_host === "string") {
    const host = cleanAttributionValue(data.referrer_host, 120).toLowerCase();
    if (/^[a-z0-9.-]{1,120}$/.test(host) && !host.startsWith(".") && !host.endsWith(".")) {
      payload.referrer_host = host;
      hasSignal = true;
    }
  }
  for (const key of UTM_KEYS) {
    if (typeof data[key] !== "string") continue;
    const value = cleanAttributionValue(data[key], 160);
    if (value) {
      payload[key] = value;
      hasSignal = true;
    }
  }
  for (const key of CLICK_ID_KEYS) {
    if (typeof data[key] !== "string") continue;
    const value = cleanClickId(data[key]);
    if (value) {
      payload[key] = value;
      hasSignal = true;
    }
  }
  if (typeof data.ga_client_id === "string") {
    const value = cleanAttributionValue(data.ga_client_id, 40);
    if (/^\d{1,20}\.\d{1,20}$/.test(value) && payload.consent_analytics) {
      payload.ga_client_id = value;
      hasSignal = true;
    }
  }
  for (const key of ["first_touch_at", "last_touch_at"]) {
    if (typeof data[key] !== "string") continue;
    const value = cleanAttributionValue(data[key], 40);
    const timestamp = Date.parse(value);
    if (Number.isFinite(timestamp) && timestamp <= now + 24 * 60 * 60 * 1e3 && now - timestamp <= ATTRIBUTION_TTL_MS) {
      payload[key] = value;
      hasSignal = true;
    }
  }
  return hasSignal ? payload : null;
}
__name(normalizeLeadAttribution, "normalizeLeadAttribution");

// src/server/contactApi.ts
var MAX_BODY_BYTES = 16 * 1024;
var RATE_LIMIT_WINDOW_MS = 10 * 60 * 1e3;
var RATE_LIMIT_MAX_REQUESTS = 5;
var MAX_RATE_LIMIT_KEYS = 2e3;
var RESEND_ENDPOINT = "https://api.resend.com/emails";
var RESEND_TIMEOUT_MS = 8e3;
var DEFAULT_PRODUCTION_ORIGINS = [
  "https://urunk.com",
  "https://www.urunk.com",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
];
var VALID_SOURCES = /* @__PURE__ */ new Set([
  "contact_page_fr",
  "contact_page_en",
  "home_audit_fr",
  "home_audit_en",
  "service_page_fr",
  "service_page_en"
]);
var rateLimitStore = /* @__PURE__ */ new Map();
var inFlightSubmissions = /* @__PURE__ */ new Set();
var processedIdempotencyKeys = /* @__PURE__ */ new Map();
var IDEMPOTENCY_TTL_MS = 10 * 60 * 1e3;
function fnv1aHex(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
__name(fnv1aHex, "fnv1aHex");
function hashIpForRateLimit(rawIp) {
  const normalized = (rawIp || "unknown").split(",")[0].trim().toLowerCase();
  return `ip_${fnv1aHex(normalized)}`;
}
__name(hashIpForRateLimit, "hashIpForRateLimit");
function resolveDefaultEdgeCache(override) {
  if (override !== void 0) return override;
  try {
    const globalCaches = globalThis.caches;
    if (globalCaches && globalCaches.default && typeof globalCaches.default.match === "function") {
      return globalCaches.default;
    }
  } catch {
  }
  return null;
}
__name(resolveDefaultEdgeCache, "resolveDefaultEdgeCache");
async function checkRateLimitWithEdgeCache(ipHash, now, edgeCache) {
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  for (const [key, bucket] of rateLimitStore.entries()) {
    const active = bucket.timestamps.filter((t) => t > cutoff);
    if (active.length === 0) {
      rateLimitStore.delete(key);
    } else if (active.length !== bucket.timestamps.length) {
      bucket.timestamps = active;
    }
  }
  const memExisting = rateLimitStore.get(ipHash);
  let mergedTimestamps = memExisting ? memExisting.timestamps.filter((t) => t > cutoff) : [];
  const cacheKeyUrl = `https://rate-limit.urunk.internal/${ipHash}`;
  if (edgeCache) {
    try {
      const cachedRes = await edgeCache.match(cacheKeyUrl);
      if (cachedRes) {
        const parsed = await cachedRes.json();
        if (Array.isArray(parsed?.timestamps)) {
          const validCached = parsed.timestamps.filter(
            (t) => typeof t === "number" && Number.isFinite(t) && t > cutoff
          );
          const combined = Array.from(/* @__PURE__ */ new Set([...mergedTimestamps, ...validCached])).sort(
            (a, b) => a - b
          );
          mergedTimestamps = combined;
        }
      }
    } catch {
    }
  }
  if (mergedTimestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldestInWindow = mergedTimestamps[0];
    const retryAfterMs = Math.max(1e3, oldestInWindow + RATE_LIMIT_WINDOW_MS - now);
    rateLimitStore.set(ipHash, { timestamps: mergedTimestamps });
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1e3)
    };
  }
  if (!memExisting && rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
    const firstKey = rateLimitStore.keys().next().value;
    if (firstKey) {
      rateLimitStore.delete(firstKey);
    }
  }
  mergedTimestamps.push(now);
  rateLimitStore.set(ipHash, { timestamps: mergedTimestamps });
  if (edgeCache) {
    try {
      const ttlSeconds = Math.ceil(RATE_LIMIT_WINDOW_MS / 1e3);
      await edgeCache.put(
        cacheKeyUrl,
        new Response(JSON.stringify({ timestamps: mergedTimestamps }), {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": `public, max-age=${ttlSeconds}`
          }
        })
      );
    } catch {
    }
  }
  return { allowed: true, retryAfterSeconds: 0 };
}
__name(checkRateLimitWithEdgeCache, "checkRateLimitWithEdgeCache");
function stripControlChars(input, preserveNewlines) {
  if (preserveNewlines) {
    return input.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
  }
  return input.replace(/[\x00-\x1F\x7F\r\n]+/g, " ").replace(/\s+/g, " ");
}
__name(stripControlChars, "stripControlChars");
function escapeHtml(unsafe) {
  return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
__name(escapeHtml, "escapeHtml");
function isValidEmailAddress(value) {
  if (!value || value.length > 254) return false;
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/.test(
    value
  );
}
__name(isValidEmailAddress, "isValidEmailAddress");
function isValidPhoneOrWhatsApp(value) {
  if (!value || value.length > 25) return false;
  if (!/^[+\d][\d\s().-]{7,24}$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}
__name(isValidPhoneOrWhatsApp, "isValidPhoneOrWhatsApp");
function countLinks(text) {
  const matches = text.match(/(?:https?:\/\/|www\.)\S+/gi);
  return matches ? matches.length : 0;
}
__name(countLinks, "countLinks");
function normalizeSenderAddress(rawFrom) {
  const cleaned = stripControlChars(
    rawFrom || "Urunk Website <leads@urunk.com>",
    false
  ).trim().replace(/^["']+|["']+$/g, "").trim();
  if (!cleaned) return "";
  const bracketMatch = cleaned.match(/^(.*?)<([^<>]+)>$/);
  if (bracketMatch) {
    const rawDisplay = bracketMatch[1].trim().replace(/^["']+|["']+$/g, "").trim();
    const emailPart = bracketMatch[2].trim();
    if (!isValidEmailAddress(emailPart)) {
      return "";
    }
    const display = rawDisplay || "Urunk Website";
    return `${display} <${emailPart}>`;
  }
  if (isValidEmailAddress(cleaned)) {
    return `Urunk Website <${cleaned}>`;
  }
  return "";
}
__name(normalizeSenderAddress, "normalizeSenderAddress");
function buildAllowedOrigins(requestUrl, env, allowForwardedDevOrigin) {
  const allowed = new Set(DEFAULT_PRODUCTION_ORIGINS);
  allowed.add(requestUrl.origin);
  const configuredOriginLists = [env.ALLOWED_ORIGINS, env.ALL_ALLOWED_ORIGINS].filter(
    (v) => typeof v === "string" && v.trim().length > 0
  );
  for (const listStr of configuredOriginLists) {
    for (const raw of listStr.split(",")) {
      const trimmed = raw.trim().replace(/^["']+|["']+$/g, "").trim().replace(/\/+$/, "");
      if (trimmed) {
        allowed.add(trimmed);
      }
    }
  }
  if (allowForwardedDevOrigin) {
    for (const raw of allowForwardedDevOrigin.split(",")) {
      const trimmed = raw.trim().replace(/\/+$/, "");
      if (trimmed) {
        allowed.add(trimmed);
      }
    }
  }
  return allowed;
}
__name(buildAllowedOrigins, "buildAllowedOrigins");
function resolveRequestOrigin(request) {
  const originHeader = request.headers.get("origin");
  if (originHeader && originHeader !== "null") {
    return originHeader.trim().replace(/\/+$/, "");
  }
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return null;
  }
  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin;
    } catch {
      return null;
    }
  }
  return null;
}
__name(resolveRequestOrigin, "resolveRequestOrigin");
async function readBoundedBody(request, maxBytes) {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, code: "PAYLOAD_TOO_LARGE" };
    }
  }
  if (!request.body) {
    return { ok: true, text: "" };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => void 0);
          return { ok: false, code: "PAYLOAD_TOO_LARGE" };
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(merged);
  return { ok: true, text };
}
__name(readBoundedBody, "readBoundedBody");
function jsonResponse(status, body, extraHeaders) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders
  });
  return new Response(JSON.stringify(body), { status, headers });
}
__name(jsonResponse, "jsonResponse");
function logSafeContactEvent(level, details) {
  const payload = JSON.stringify({
    level,
    event: "contact_submission",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    ...details
  });
  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else {
    console.log(payload);
  }
}
__name(logSafeContactEvent, "logSafeContactEvent");
async function handleContactRequest(request, env, options = {}) {
  const startTime = options.now ?? Date.now();
  const fetchImpl = options.fetchImpl ?? fetch;
  let requestUrl;
  try {
    requestUrl = new URL(request.url);
  } catch {
    return jsonResponse(400, { ok: false, code: "BAD_REQUEST" });
  }
  const method = request.method.toUpperCase();
  if (method !== "POST" && method !== "OPTIONS") {
    return jsonResponse(
      405,
      { ok: false, code: "METHOD_NOT_ALLOWED" },
      { Allow: "POST, OPTIONS" }
    );
  }
  const allowedOrigins = buildAllowedOrigins(
    requestUrl,
    env,
    options.allowForwardedDevOrigin
  );
  const requestOrigin = resolveRequestOrigin(request);
  if (!requestOrigin || !allowedOrigins.has(requestOrigin)) {
    logSafeContactEvent("warn", {
      status: 403,
      code: "FORBIDDEN_ORIGIN",
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(403, { ok: false, code: "FORBIDDEN_ORIGIN" });
  }
  const corsHeaders = {
    "Access-Control-Allow-Origin": requestOrigin,
    Vary: "Origin"
  };
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Accept, X-Idempotency-Key",
        "Access-Control-Max-Age": "86400",
        "Cache-Control": "no-store"
      }
    });
  }
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return jsonResponse(
      415,
      { ok: false, code: "UNSUPPORTED_MEDIA_TYPE" },
      corsHeaders
    );
  }
  const bodyResult = await readBoundedBody(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    logSafeContactEvent("warn", {
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(
      413,
      { ok: false, code: "PAYLOAD_TOO_LARGE" },
      corsHeaders
    );
  }
  let rawPayload;
  try {
    rawPayload = JSON.parse(bodyResult.text || "{}");
  } catch {
    return jsonResponse(400, { ok: false, code: "INVALID_JSON" }, corsHeaders);
  }
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    return jsonResponse(400, { ok: false, code: "INVALID_PAYLOAD" }, corsHeaders);
  }
  const data = rawPayload;
  const lang = data.lang === "en" ? "en" : "fr";
  const rawSource = typeof data.source === "string" ? data.source : "";
  const source = VALID_SOURCES.has(rawSource) ? rawSource : lang === "en" ? "contact_page_en" : "contact_page_fr";
  const honeypot = typeof data._gotcha === "string" ? data._gotcha.trim() : "";
  if (honeypot.length > 0) {
    logSafeContactEvent("warn", {
      status: 400,
      code: "SPAM_DETECTED",
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(400, { ok: false, code: "SPAM_DETECTED" }, corsHeaders);
  }
  const rawIdempotencyHeader = stripControlChars(
    request.headers.get("x-idempotency-key") || "",
    false
  ).trim().slice(0, 128);
  const clientIdempotencyKey = /^[a-zA-Z0-9._:-]{8,128}$/.test(rawIdempotencyHeader) ? rawIdempotencyHeader : "";
  if (clientIdempotencyKey) {
    for (const [k, ts] of processedIdempotencyKeys.entries()) {
      if (startTime - ts > IDEMPOTENCY_TTL_MS) {
        processedIdempotencyKeys.delete(k);
      }
    }
    if (processedIdempotencyKeys.has(clientIdempotencyKey)) {
      logSafeContactEvent("warn", {
        status: 409,
        code: "DUPLICATE_SUBMISSION",
        source,
        lang,
        durationMs: (options.now ?? Date.now()) - startTime
      });
      return jsonResponse(409, { ok: false, code: "DUPLICATE_SUBMISSION" }, corsHeaders);
    }
  }
  const rawIp = options.clientIp || request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  const ipHash = hashIpForRateLimit(rawIp);
  if (env.CONTACT_RATE_LIMITER) {
    try {
      const edgeLimit = await env.CONTACT_RATE_LIMITER.limit({ key: ipHash });
      if (!edgeLimit.success) {
        logSafeContactEvent("warn", {
          status: 429,
          code: "RATE_LIMITED",
          source,
          lang,
          durationMs: (options.now ?? Date.now()) - startTime
        });
        return jsonResponse(
          429,
          { ok: false, code: "RATE_LIMITED" },
          { ...corsHeaders, "Retry-After": "60" }
        );
      }
    } catch {
    }
  }
  const edgeCache = resolveDefaultEdgeCache(options.edgeCache);
  const rateLimit = await checkRateLimitWithEdgeCache(ipHash, startTime, edgeCache);
  if (!rateLimit.allowed) {
    logSafeContactEvent("warn", {
      status: 429,
      code: "RATE_LIMITED",
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(
      429,
      { ok: false, code: "RATE_LIMITED" },
      { ...corsHeaders, "Retry-After": String(rateLimit.retryAfterSeconds) }
    );
  }
  if (data.privacyAccepted !== true) {
    return jsonResponse(400, { ok: false, code: "CONSENT_REQUIRED" }, corsHeaders);
  }
  const name = typeof data.name === "string" ? stripControlChars(data.name, false).trim() : "";
  if (name.length < 2 || name.length > 120) {
    return jsonResponse(400, { ok: false, code: "INVALID_NAME" }, corsHeaders);
  }
  const rawEmail = typeof data.email === "string" ? stripControlChars(data.email, false).trim() : "";
  const rawPhone = typeof data.phone === "string" ? stripControlChars(data.phone, false).trim() : "";
  const rawContact = typeof data.contact === "string" ? stripControlChars(data.contact, false).trim() : "";
  let validEmail = "";
  let validPhone = "";
  if (rawEmail) {
    if (!isValidEmailAddress(rawEmail)) {
      return jsonResponse(400, { ok: false, code: "INVALID_EMAIL" }, corsHeaders);
    }
    validEmail = rawEmail;
  }
  if (rawPhone) {
    if (!isValidPhoneOrWhatsApp(rawPhone)) {
      return jsonResponse(400, { ok: false, code: "INVALID_PHONE" }, corsHeaders);
    }
    validPhone = rawPhone;
  }
  if (rawContact) {
    if (rawContact.includes("@")) {
      if (!isValidEmailAddress(rawContact)) {
        return jsonResponse(400, { ok: false, code: "INVALID_EMAIL" }, corsHeaders);
      }
      if (!validEmail) validEmail = rawContact;
    } else {
      if (!isValidPhoneOrWhatsApp(rawContact)) {
        return jsonResponse(400, { ok: false, code: "INVALID_CONTACT" }, corsHeaders);
      }
      if (!validPhone) validPhone = rawContact;
    }
  }
  if (source === "contact_page_en" && !validEmail) {
    return jsonResponse(400, { ok: false, code: "INVALID_EMAIL" }, corsHeaders);
  }
  if (!validEmail && !validPhone) {
    return jsonResponse(400, { ok: false, code: "INVALID_CONTACT" }, corsHeaders);
  }
  const business = typeof data.business === "string" ? stripControlChars(data.business, false).trim() : "";
  const isFullContactForm = source === "contact_page_fr" || source === "contact_page_en" || source === "service_page_fr" || source === "service_page_en";
  if (isFullContactForm && (business.length < 2 || business.length > 160)) {
    return jsonResponse(400, { ok: false, code: "INVALID_BUSINESS" }, corsHeaders);
  }
  if (!isFullContactForm && business.length > 160) {
    return jsonResponse(400, { ok: false, code: "INVALID_BUSINESS" }, corsHeaders);
  }
  const service = typeof data.service === "string" ? stripControlChars(data.service, false).trim() : "";
  if (service.length < 2 || service.length > 120) {
    return jsonResponse(400, { ok: false, code: "INVALID_SERVICE" }, corsHeaders);
  }
  const message = typeof data.message === "string" ? stripControlChars(data.message, true).trim() : "";
  if (message.length > 3e3) {
    return jsonResponse(400, { ok: false, code: "MESSAGE_TOO_LONG" }, corsHeaders);
  }
  if (countLinks(message) > 5) {
    logSafeContactEvent("warn", {
      status: 400,
      code: "SPAM_DETECTED",
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(400, { ok: false, code: "SPAM_DETECTED" }, corsHeaders);
  }
  const pageUrl = typeof data.pageUrl === "string" ? stripControlChars(data.pageUrl, false).trim().slice(0, 200) : "";
  const sourcePage = typeof data.sourcePage === "string" ? stripControlChars(data.sourcePage, false).trim().slice(0, 200) : "";
  const attribution = normalizeLeadAttribution(data.attribution, startTime);
  const resendApiKey = (env.RESEND_API_KEY || "").trim();
  const recipientList = stripControlChars(
    env.CONTACT_TO_EMAIL || "contact@urunk.com",
    false
  ).split(",").map((addr) => addr.trim().replace(/^["']+|["']+$/g, "").trim()).filter((addr) => isValidEmailAddress(addr));
  const fromEmail = normalizeSenderAddress(env.CONTACT_FROM_EMAIL);
  if (!resendApiKey || recipientList.length === 0 || !fromEmail) {
    logSafeContactEvent("warn", {
      status: 503,
      code: "EMAIL_PROVIDER_UNCONFIGURED",
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(
      503,
      { ok: false, code: "EMAIL_PROVIDER_UNCONFIGURED" },
      corsHeaders
    );
  }
  const payloadFingerprint = `fp_${fnv1aHex(
    `${ipHash}|${source}|${name.toLowerCase()}|${validEmail.toLowerCase()}|${validPhone}|${business.toLowerCase()}|${service.toLowerCase()}|${message}`
  )}`;
  if (inFlightSubmissions.has(payloadFingerprint)) {
    logSafeContactEvent("warn", {
      status: 409,
      code: "DUPLICATE_SUBMISSION",
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(409, { ok: false, code: "DUPLICATE_SUBMISSION" }, corsHeaders);
  }
  const subjectLeadLabel = business ? `${business} (${name})` : name;
  const rawSubject = `[Urunk Lead \xB7 ${lang.toUpperCase()}] ${subjectLeadLabel} \u2014 ${service}`;
  const safeSubject = stripControlChars(rawSubject, false).slice(0, 140);
  const textLines = [
    `New website inquiry (${source})`,
    `Language: ${lang.toUpperCase()}`,
    `Name: ${name}`,
    business ? `Property / Business: ${business}` : null,
    validEmail ? `Email: ${validEmail}` : null,
    validPhone ? `Phone / WhatsApp: ${validPhone}` : null,
    `Requested Service / Activity: ${service}`,
    pageUrl ? `Page Path: ${pageUrl}` : null,
    sourcePage ? `Originating Service Page: ${sourcePage}` : null,
    attribution?.landing_page ? `Attribution Landing Page: ${attribution.landing_page}` : null,
    attribution?.referrer_host ? `Attribution Referrer Host: ${attribution.referrer_host}` : null,
    attribution?.utm_source ? `Attribution Source / Medium: ${attribution.utm_source} / ${attribution.utm_medium || "(not set)"}` : null,
    attribution?.utm_campaign ? `Attribution Campaign: ${attribution.utm_campaign}` : null,
    attribution?.utm_content ? `Attribution Content: ${attribution.utm_content}` : null,
    attribution?.utm_term ? `Attribution Term: ${attribution.utm_term}` : null,
    attribution?.gclid ? `Google Click ID: ${attribution.gclid}` : null,
    attribution?.gbraid ? `Google App Click ID: ${attribution.gbraid}` : null,
    attribution?.wbraid ? `Google Web-to-App Click ID: ${attribution.wbraid}` : null,
    attribution?.msclkid ? `Microsoft Click ID: ${attribution.msclkid}` : null,
    attribution?.ga_client_id ? `GA Client ID (consented): ${attribution.ga_client_id}` : null,
    attribution?.first_touch_at ? `First Touch At: ${attribution.first_touch_at}` : null,
    attribution?.last_touch_at ? `Last Touch At: ${attribution.last_touch_at}` : null,
    `Privacy Consent: Confirmed`,
    message ? `
Message:
${message}` : null
  ].filter((line) => Boolean(line));
  const htmlRows = [
    ["Source", escapeHtml(source)],
    ["Language", escapeHtml(lang.toUpperCase())],
    ["Name", escapeHtml(name)]
  ];
  if (business) htmlRows.push(["Property / Business", escapeHtml(business)]);
  if (validEmail) htmlRows.push(["Email", escapeHtml(validEmail)]);
  if (validPhone) htmlRows.push(["Phone / WhatsApp", escapeHtml(validPhone)]);
  htmlRows.push(["Service / Activity", escapeHtml(service)]);
  if (pageUrl) htmlRows.push(["Page Path", escapeHtml(pageUrl)]);
  if (sourcePage) htmlRows.push(["Originating Service Page", escapeHtml(sourcePage)]);
  if (attribution?.landing_page) {
    htmlRows.push(["Attribution Landing Page", escapeHtml(attribution.landing_page)]);
  }
  if (attribution?.referrer_host) {
    htmlRows.push(["Attribution Referrer Host", escapeHtml(attribution.referrer_host)]);
  }
  if (attribution?.utm_source) {
    htmlRows.push([
      "Attribution Source / Medium",
      escapeHtml(`${attribution.utm_source} / ${attribution.utm_medium || "(not set)"}`)
    ]);
  }
  if (attribution?.utm_campaign) {
    htmlRows.push(["Attribution Campaign", escapeHtml(attribution.utm_campaign)]);
  }
  if (attribution?.utm_content) {
    htmlRows.push(["Attribution Content", escapeHtml(attribution.utm_content)]);
  }
  if (attribution?.utm_term) {
    htmlRows.push(["Attribution Term", escapeHtml(attribution.utm_term)]);
  }
  if (attribution?.gclid) htmlRows.push(["Google Click ID", escapeHtml(attribution.gclid)]);
  if (attribution?.gbraid) htmlRows.push(["Google App Click ID", escapeHtml(attribution.gbraid)]);
  if (attribution?.wbraid) htmlRows.push(["Google Web-to-App Click ID", escapeHtml(attribution.wbraid)]);
  if (attribution?.msclkid) htmlRows.push(["Microsoft Click ID", escapeHtml(attribution.msclkid)]);
  if (attribution?.ga_client_id) {
    htmlRows.push(["GA Client ID (consented)", escapeHtml(attribution.ga_client_id)]);
  }
  if (attribution?.first_touch_at) {
    htmlRows.push(["First Touch At", escapeHtml(attribution.first_touch_at)]);
  }
  if (attribution?.last_touch_at) {
    htmlRows.push(["Last Touch At", escapeHtml(attribution.last_touch_at)]);
  }
  const htmlBody = [
    '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;color:#0F2D25;line-height:1.5;">',
    '<h2 style="margin:0 0 16px 0;font-size:18px;color:#0F2D25;">New Urunk Website Lead</h2>',
    '<table style="width:100%;border-collapse:collapse;font-size:14px;">',
    ...htmlRows.map(
      ([label, val]) => `<tr><td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600;background:#f8fafc;width:36%;">${label}</td><td style="padding:8px 12px;border:1px solid #e2e8f0;">${val}</td></tr>`
    ),
    "</table>",
    message ? `<div style="margin-top:16px;padding:12px 14px;border:1px solid #e2e8f0;border-radius:8px;background:#ffffff;"><strong style="display:block;margin-bottom:6px;font-size:13px;">Message:</strong><div style="white-space:pre-wrap;font-size:14px;">${escapeHtml(message)}</div></div>` : "",
    "</div>"
  ].join("");
  const resendPayload = {
    from: fromEmail,
    to: recipientList,
    subject: safeSubject,
    text: textLines.join("\n"),
    html: htmlBody
  };
  if (validEmail) {
    resendPayload.reply_to = validEmail;
  }
  const resendHeaders = {
    Authorization: `Bearer ${resendApiKey}`,
    "Content-Type": "application/json"
  };
  if (clientIdempotencyKey) {
    resendHeaders["Idempotency-Key"] = clientIdempotencyKey;
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);
  inFlightSubmissions.add(payloadFingerprint);
  try {
    const providerRes = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: resendHeaders,
      body: JSON.stringify(resendPayload),
      signal: controller.signal
    });
    if (!providerRes.ok) {
      logSafeContactEvent("error", {
        status: 502,
        code: "EMAIL_DELIVERY_FAILED",
        providerStatus: providerRes.status,
        source,
        lang,
        durationMs: (options.now ?? Date.now()) - startTime
      });
      return jsonResponse(
        502,
        { ok: false, code: "EMAIL_DELIVERY_FAILED" },
        corsHeaders
      );
    }
    let providerJson = null;
    try {
      providerJson = await providerRes.json();
    } catch {
      providerJson = null;
    }
    const messageId = providerJson && typeof providerJson === "object" && typeof providerJson.id === "string" ? providerJson.id.trim() : "";
    if (!messageId) {
      logSafeContactEvent("error", {
        status: 502,
        code: "INVALID_PROVIDER_RESPONSE",
        providerStatus: providerRes.status,
        source,
        lang,
        durationMs: (options.now ?? Date.now()) - startTime
      });
      return jsonResponse(
        502,
        { ok: false, code: "EMAIL_DELIVERY_FAILED" },
        corsHeaders
      );
    }
    if (clientIdempotencyKey) {
      if (processedIdempotencyKeys.size >= MAX_RATE_LIMIT_KEYS) {
        const oldestKey = processedIdempotencyKeys.keys().next().value;
        if (oldestKey) processedIdempotencyKeys.delete(oldestKey);
      }
      processedIdempotencyKeys.set(clientIdempotencyKey, startTime);
    }
    logSafeContactEvent("info", {
      status: 200,
      code: "DELIVERED",
      providerStatus: providerRes.status,
      providerMessageId: messageId.slice(0, 64),
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(200, { ok: true }, corsHeaders);
  } catch {
    logSafeContactEvent("error", {
      status: 502,
      code: "EMAIL_DELIVERY_FAILED",
      source,
      lang,
      durationMs: (options.now ?? Date.now()) - startTime
    });
    return jsonResponse(
      502,
      { ok: false, code: "EMAIL_DELIVERY_FAILED" },
      corsHeaders
    );
  } finally {
    inFlightSubmissions.delete(payloadFingerprint);
    clearTimeout(timeoutId);
  }
}
__name(handleContactRequest, "handleContactRequest");

// worker.ts
var SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://static.cloudflareinsights.com https://cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.cloudflareinsights.com https://cloudflareinsights.com https://*.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "X-XSS-Protection": "1; mode=block",
  "Cross-Origin-Opener-Policy": "same-origin"
};
function applySecurityHeaders(headers) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
}
__name(applySecurityHeaders, "applySecurityHeaders");
var worker_default = {
  async fetch(request, env = {}) {
    const startTime = Date.now();
    let url;
    try {
      url = new URL(request.url);
    } catch {
      console.error(JSON.stringify({ code: "INVALID_REQUEST_URL", status: 400 }));
      const badHeaders = new Headers();
      applySecurityHeaders(badHeaders);
      return new Response("Bad Request", { status: 400, headers: badHeaders });
    }
    const { pathname, search } = url;
    const method = request.method;
    if (url.hostname === "www.urunk.com") {
      const canonical = new URL(url);
      canonical.protocol = "https:";
      canonical.host = "urunk.com";
      canonical.port = "";
      canonical.pathname = resolveCanonicalRedirect(pathname) ?? pathname;
      const headers = new Headers({ Location: canonical.href });
      applySecurityHeaders(headers);
      return new Response(null, { status: method === "GET" || method === "HEAD" ? 301 : 308, headers });
    }
    if (pathname === "/api/contact" || pathname === "/api/contact/") {
      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
      const apiRes = await handleContactRequest(request, env, { clientIp });
      const apiHeaders = new Headers(apiRes.headers);
      applySecurityHeaders(apiHeaders);
      return new Response(apiRes.body, {
        status: apiRes.status,
        headers: apiHeaders
      });
    }
    if (method !== "GET" && method !== "HEAD") {
      const methodHeaders = new Headers({
        Allow: "GET, HEAD",
        "Content-Type": "text/plain; charset=utf-8"
      });
      applySecurityHeaders(methodHeaders);
      return new Response("Method Not Allowed", {
        status: 405,
        headers: methodHeaders
      });
    }
    try {
      const normalizedPathname = pathname.toLowerCase();
      const redirectTarget = resolveCanonicalRedirect(pathname);
      if (redirectTarget) {
        const redirectUrl = new URL(url);
        redirectUrl.pathname = redirectTarget;
        const redirectHeaders = new Headers({
          Location: redirectUrl.toString()
        });
        applySecurityHeaders(redirectHeaders);
        return new Response(null, {
          status: 301,
          headers: redirectHeaders
        });
      }
      const assetsBinding = env?.ASSETS;
      if (!assetsBinding || typeof assetsBinding.fetch !== "function") {
        console.error(JSON.stringify({
          code: "MISSING_ASSETS_BINDING",
          status: 503,
          durationMs: Date.now() - startTime
        }));
        const missingBindingHeaders = new Headers();
        applySecurityHeaders(missingBindingHeaders);
        missingBindingHeaders.set("Content-Type", "text/html; charset=utf-8");
        missingBindingHeaders.set("Cache-Control", "no-store, no-cache, must-revalidate");
        return new Response(
          `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Maintenance | Urunk</title></head><body style="font-family:sans-serif;text-align:center;padding:4rem;"><h1>Service momentan\xE9ment indisponible (503)</h1><p>Mise \xE0 jour technique en cours. Veuillez r\xE9essayer dans quelques instants.</p></body></html>`,
          {
            status: 503,
            statusText: "Service Unavailable",
            headers: missingBindingHeaders
          }
        );
      }
      let assetResponse = await assetsBinding.fetch(request);
      let isFallbackEntryAsset = false;
      if (assetResponse.status === 404 && normalizedPathname.startsWith("/assets/")) {
        if (pathname !== normalizedPathname) {
          const lowerAssetUrl = new URL(normalizedPathname + search, url.origin);
          assetResponse = await assetsBinding.fetch(new Request(lowerAssetUrl.toString(), request));
        }
        const isEntryJsRequest = /^\/assets\/index-[a-z0-9_-]+\.js$/i.test(normalizedPathname);
        const isEntryCssRequest = /^\/assets\/index-[a-z0-9_-]+\.css$/i.test(normalizedPathname);
        if (assetResponse.status === 404 && (isEntryJsRequest || isEntryCssRequest)) {
          const manifestUrl = new URL("/assets/asset-manifest.json", url.origin);
          const manifestRes = await assetsBinding.fetch(new Request(manifestUrl.toString(), request));
          if (manifestRes.status === 200) {
            const manifest = await manifestRes.json();
            const targetAssetPath = isEntryJsRequest ? manifest.entryJs : manifest.entryCss;
            if (targetAssetPath) {
              const fallbackUrl = new URL(targetAssetPath, url.origin);
              const fallbackRes = await assetsBinding.fetch(new Request(fallbackUrl.toString(), request));
              if (fallbackRes.status === 200) {
                assetResponse = fallbackRes;
                isFallbackEntryAsset = true;
              }
            }
          }
        }
        if (assetResponse.status === 404) {
          const missingAssetHeaders = new Headers();
          applySecurityHeaders(missingAssetHeaders);
          missingAssetHeaders.set("Content-Type", "text/plain; charset=utf-8");
          missingAssetHeaders.set("Cache-Control", "no-store, no-cache, must-revalidate");
          missingAssetHeaders.set("CDN-Cache-Control", "no-store");
          missingAssetHeaders.set("Cloudflare-CDN-Cache-Control", "no-store");
          return new Response("Asset Not Found", {
            status: 404,
            statusText: "Not Found",
            headers: missingAssetHeaders
          });
        }
      }
      if (assetResponse.status === 404 && !pathname.includes(".")) {
        const htmlUrl = new URL(pathname + ".html" + search, url.origin);
        assetResponse = await assetsBinding.fetch(new Request(htmlUrl.toString(), request));
        if (assetResponse.status === 404) {
          const indexUrl = new URL(pathname + "/index.html" + search, url.origin);
          assetResponse = await assetsBinding.fetch(new Request(indexUrl.toString(), request));
        }
      }
      if (assetResponse.status === 404) {
        let notFoundRes = await assetsBinding.fetch(new Request(new URL("/404", url.origin).toString(), request));
        if (notFoundRes.status !== 200) {
          notFoundRes = await assetsBinding.fetch(new Request(new URL("/404.html", url.origin).toString(), request));
        }
        const notFoundHeaders = new Headers(notFoundRes.headers);
        applySecurityHeaders(notFoundHeaders);
        notFoundHeaders.set("Content-Type", "text/html; charset=utf-8");
        notFoundHeaders.set("Cache-Control", "no-cache, no-store, must-revalidate");
        notFoundHeaders.set("CDN-Cache-Control", "no-store");
        notFoundHeaders.set("Cloudflare-CDN-Cache-Control", "no-store");
        return new Response(notFoundRes.body, {
          status: 404,
          statusText: "Not Found",
          headers: notFoundHeaders
        });
      }
      const responseHeaders = new Headers(assetResponse.headers);
      applySecurityHeaders(responseHeaders);
      const contentType = responseHeaders.get("content-type") || "";
      if (pathname === "/.well-known/security.txt") {
        responseHeaders.set("Content-Type", "text/plain; charset=utf-8");
        responseHeaders.set("Cache-Control", "public, max-age=86400");
      } else if (isFallbackEntryAsset) {
        if (pathname.toLowerCase().endsWith(".js")) {
          responseHeaders.set("Content-Type", "application/javascript; charset=utf-8");
        } else if (pathname.toLowerCase().endsWith(".css")) {
          responseHeaders.set("Content-Type", "text/css; charset=utf-8");
        }
        responseHeaders.set("Cache-Control", "public, max-age=0, s-maxage=0, must-revalidate");
        responseHeaders.set("CDN-Cache-Control", "no-store");
        responseHeaders.set("Cloudflare-CDN-Cache-Control", "no-store");
      } else if (normalizedPathname === "/assets/asset-manifest.json") {
        responseHeaders.set("Content-Type", "application/json; charset=utf-8");
        responseHeaders.set("Cache-Control", "no-store, no-cache, must-revalidate");
        responseHeaders.set("CDN-Cache-Control", "no-store");
        responseHeaders.set("Cloudflare-CDN-Cache-Control", "no-store");
      } else if (normalizedPathname.startsWith("/assets/") || normalizedPathname.startsWith("/images/") || normalizedPathname.endsWith(".svg")) {
        if (normalizedPathname.endsWith(".js") || normalizedPathname.endsWith(".mjs")) {
          responseHeaders.set("Content-Type", "application/javascript; charset=utf-8");
        } else if (normalizedPathname.endsWith(".css")) {
          responseHeaders.set("Content-Type", "text/css; charset=utf-8");
        }
        responseHeaders.set("Cache-Control", "public, max-age=31536000, immutable");
      } else if (pathname.endsWith(".ico") || pathname === "/favicon.ico") {
        responseHeaders.set("Cache-Control", "public, max-age=86400");
      } else if (pathname === "/robots.txt" || pathname === "/llms.txt" || pathname.endsWith(".xml")) {
        responseHeaders.set("Cache-Control", "public, max-age=3600");
      } else if (contentType.includes("text/html")) {
        responseHeaders.set("Cache-Control", "public, max-age=0, s-maxage=0, must-revalidate");
        responseHeaders.set("CDN-Cache-Control", "no-cache, no-store, must-revalidate");
        responseHeaders.set("Cloudflare-CDN-Cache-Control", "no-cache, no-store, must-revalidate");
      }
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers: responseHeaders
      });
    } catch {
      console.error(JSON.stringify({
        code: "ASSET_RESPONSE_FAILED",
        status: 500,
        durationMs: Date.now() - startTime
      }));
      const errorHeaders = new Headers();
      applySecurityHeaders(errorHeaders);
      errorHeaders.set("Content-Type", "text/html; charset=utf-8");
      return new Response(
        `<!DOCTYPE html><html lang="fr"><head><title>Erreur Serveur | Server Error</title></head><body style="font-family:sans-serif;text-align:center;padding:4rem;"><h1>Erreur Serveur (500)</h1><p>Une erreur temporaire est survenue. Veuillez r\xE9essayer ult\xE9rieurement.</p><p><a href="/">Retour \xE0 l'accueil</a></p></body></html>`,
        {
          status: 500,
          headers: errorHeaders
        }
      );
    }
  }
};
export {
  worker_default as default,
  resolveCanonicalRedirect
};
