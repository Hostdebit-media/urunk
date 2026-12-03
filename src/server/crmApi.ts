/**
 * Native D1 CRM runtime.
 * Lifecycle routes are source-owned TypeScript; lead and queue writes are atomic.
 */
import { normalizeLeadAttribution, type AttributionPayload } from "../utils/attribution";
export interface D1Result<T = any> { success: boolean; results?: T[]; meta?: { changes?: number; last_row_id?: number; duration?: number }; }
export interface D1PreparedStatement {
  bind(...values: any[]): D1PreparedStatement;
  first<T = any>(): Promise<T | null>;
  all<T = any>(): Promise<D1Result<T>>;
  run<T = any>(): Promise<D1Result<T>>;
}
export interface D1DatabaseBinding {
  prepare(sql: string): D1PreparedStatement;
  batch<T = any>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}
export interface CrmRuntimeEnv {
  CRM_DB?: D1DatabaseBinding;
  RESEND_API_KEY?: string;
  URUNK_GROWTH_ACCESS_AUD?: string;
  URUNK_GROWTH_ACCESS_EMAIL?: string;
}
export interface CrmLeadPersistenceInput {
  name: string; email: string; phone: string; business: string; service: string; message: string;
  lang: "fr" | "en"; source: string; pageUrl: string; clientKey?: string;
  analyticsConsent: boolean; attribution?: AttributionPayload | null;
  qualification?: { website?: string; sector?: string; goal?: string; budget?: string; timeframe?: string };
}
export type CrmLeadPersistenceResult = { status: "created"; id: string } | { status: "duplicate" };
const CRM_AUDIT_SECTORS = ["hospitality","tourism","b2b","local","ecommerce","other"];
const CRM_AUDIT_GOALS = ["visibility","local","leads","bookings","technical"];
const CRM_QUAL_BUDGETS = ["","under_4000","from_4000","from_8000"];
const CRM_QUAL_TIMEFRAMES = ["","within_30","within_90","later","research"];
function nativeCrmPath(value: string): string {
  if (!value) return "";
  try {
    const url = new URL(value, "https://urunk.com");
    if (url.origin !== "https://urunk.com" && url.origin !== "https://www.urunk.com") return "";
    return url.pathname.slice(0, 200);
  } catch { return ""; }
}
function nativeCrmHash(value: string): Promise<string> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)).then((digest) =>
    Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
  );
}
function nativeCrmChoice(value: unknown, allowed: string[]): string {
  return typeof value === "string" && allowed.includes(value) ? value : "";
}
function nativeCrmWebsite(value: unknown): string {
  if (typeof value !== "string" || value.length > 400 || /[\s\\]/.test(value)) return "";
  try {
    const url = new URL(value);
    if (!["http:","https:"].includes(url.protocol) || url.username || url.password || url.port) return "";
    if (!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(url.hostname)) return "";
    if (/\.(local|internal|localhost|test|invalid|example)$/i.test(url.hostname)) return "";
    return url.origin;
  } catch { return ""; }
}
/** Atomically inserts the lead and notification queue item. */
export async function persistCrmLeadAndQueue(
  env: CrmRuntimeEnv, input: CrmLeadPersistenceInput,
  notificationPayload: Record<string, unknown>, now = Date.now()
): Promise<CrmLeadPersistenceResult> {
  const db = env.CRM_DB;
  if (!db) throw new Error("CRM_DB_UNAVAILABLE");
  const created = new Date(now).toISOString();
  const attribution = input.analyticsConsent ? normalizeLeadAttribution(input.attribution, now) : null;
  const qualification = input.qualification || {};
  const canonical = JSON.stringify([
    input.name.toLowerCase(), input.email.toLowerCase(), input.phone.replace(/\D/g, ""),
    input.business.toLowerCase(), input.service.toLowerCase(), input.message,
  ]);
  const fingerprint = await nativeCrmHash(created.slice(0, 10) + "|" + canonical);
  const requestKey = input.clientKey ? await nativeCrmHash("client|" + input.clientKey) : null;
  const id = crypto.randomUUID();
  const serializedPayload = JSON.stringify(notificationPayload);
  if (serializedPayload.length > 50000) throw new Error("CRM_NOTIFICATION_TOO_LARGE");
  const values = [
    id, requestKey, fingerprint, created, created, input.name, input.email, input.phone,
    input.business, input.service, input.message, input.lang, input.source,
    nativeCrmPath(input.pageUrl), created, input.analyticsConsent ? 1 : 0,
    attribution?.landing_page || "", attribution?.referrer_host || "",
    attribution?.utm_source || "", attribution?.utm_medium || "", attribution?.utm_campaign || "",
    attribution?.utm_term || "", attribution?.utm_content || "", attribution?.utm_id || "",
    attribution?.gclid || "", attribution?.gbraid || "", attribution?.wbraid || "",
    attribution?.msclkid || "", attribution?.ga_client_id || "",
    attribution?.first_touch_at || "", attribution?.last_touch_at || "",
    nativeCrmWebsite(qualification.website), nativeCrmChoice(qualification.sector, CRM_AUDIT_SECTORS),
    nativeCrmChoice(qualification.goal, CRM_AUDIT_GOALS), nativeCrmChoice(qualification.budget, CRM_QUAL_BUDGETS),
    nativeCrmChoice(qualification.timeframe, CRM_QUAL_TIMEFRAMES),
  ];
  const leadSql = "INSERT INTO crm_leads (" +
    "id, request_key, fingerprint, created_at, updated_at, name, email, phone, " +
    "business, service, message, lang, source, page_path, privacy_accepted_at, " +
    "analytics_consent, landing_page, referrer_host, utm_source, utm_medium, " +
    "utm_campaign, utm_term, utm_content, utm_id, gclid, gbraid, wbraid, " +
    "msclkid, ga_client_id, first_touch_at, last_touch_at, qualification_website, " +
    "qualification_sector, qualification_goal, qualification_budget, qualification_timeframe" +
    ") VALUES (" + values.map(() => "?").join(",") + ") ON CONFLICT DO NOTHING";
  const queueSql = "INSERT INTO crm_notification_queue " +
    "(lead_id, payload, idempotency_key, created_at, next_attempt_at) " +
    "SELECT id, ?, ?, ?, ? FROM crm_leads WHERE id = ? AND created_at = ?";
  const results = await db.batch([
    db.prepare(leadSql).bind(...values),
    db.prepare(queueSql).bind(serializedPayload, "urunk-crm-" + id, created, created, id, created),
  ]);
  if (results.length !== 2 || results.some((result) => !result.success)) throw new Error("CRM_ATOMIC_PERSISTENCE_FAILED");
  // D1 meta.changes includes the crm_lead_created history trigger.
  const leadChanges = Number(results[0]?.meta?.changes || 0);
  const queueChanges = Number(results[1]?.meta?.changes || 0);
  if (leadChanges === 0 && queueChanges === 0) return { status: "duplicate" };
  if (leadChanges < 1 || queueChanges < 1) throw new Error("CRM_ATOMIC_PERSISTENCE_INVARIANT_FAILED");
  return { status: "created", id };
}

const URUNK_GROWTH_ISSUER = "https://hostdebitmedia.cloudflareaccess.com";
const urunkGrowthEscape = (value: unknown) =>
  String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const urunkGrowthB64 = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=")), (character) => character.charCodeAt(0));
let urunkGrowthKeys: { expires: number; keys: Array<JsonWebKey & { kid?: string; kty?: string }> } = { expires: 0, keys: [] };
const urunkVerifiedSessionsV491 = new WeakMap<Request, string>();
function urunkAccessCandidatesV491(request: Request) {
  const header = request.headers.get("Cf-Access-Jwt-Assertion");
  if (header) return [{ token: header, source: "header" }];
  const raw = request.headers.get("Cookie") || "";
  if (raw.length > 64000) return [];
  const values = [...new Set(
    raw.split(";").map((value) => value.trim())
      .filter((value) => value.startsWith("CF_Authorization="))
      .map((value) => value.slice(17))
      .filter((value) => value.length > 0 && value.length <= 16000)
  )];
  return values.length === 1 ? [{ token: values[0], source: "cookie" }] : [];
}
async function urunkGrowthAuthorized(request: Request, env: CrmRuntimeEnv): Promise<boolean> {
  if (urunkVerifiedSessionsV491.has(request)) return true;
  let reason = "missing_assertion", source = "none";
  try {
    if (!env.URUNK_GROWTH_ACCESS_AUD || !env.URUNK_GROWTH_ACCESS_EMAIL) {
      reason = "configuration";
      return false;
    }
    const candidates = urunkAccessCandidatesV491(request);
    if (!candidates.length) return false;
    const { token } = candidates[0];
    source = candidates[0].source;
    reason = "malformed_assertion";
    if (token.length > 16000) return false;
    const parts = token.split(".");
    if (parts.length !== 3 || parts.some((part) => !part || !/^[A-Za-z0-9_-]+$/.test(part))) return false;
    const decode = (part: string) => JSON.parse(new TextDecoder().decode(urunkGrowthB64(part)));
    const header = decode(parts[0]), claims = decode(parts[1]), now = Math.floor(Date.now() / 1000);
    reason = "invalid_algorithm";
    if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid || header.kid.length > 200) return false;
    reason = "invalid_audience_or_issuer";
    if (claims.iss !== URUNK_GROWTH_ISSUER || !Array.isArray(claims.aud) || !claims.aud.includes(env.URUNK_GROWTH_ACCESS_AUD)) return false;
    reason = "expired_or_invalid_time";
    if (!Number.isFinite(claims.exp) || claims.exp <= now || !Number.isFinite(claims.iat) || claims.iat > now + 60 ||
      (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now + 60))) return false;
    reason = "invalid_owner";
    if (typeof claims.sub !== "string" || !claims.sub || typeof claims.email !== "string" ||
      claims.email.toLowerCase() !== env.URUNK_GROWTH_ACCESS_EMAIL.toLowerCase()) return false;
    reason = "signing_keys_unavailable";
    if (urunkGrowthKeys.expires < Date.now() || !urunkGrowthKeys.keys.some((key) => key.kid === header.kid)) {
      const response = await fetch(URUNK_GROWTH_ISSUER + "/cdn-cgi/access/certs", {
        redirect: "error", signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return false;
      const data = await response.json() as { keys?: Array<JsonWebKey & { kid?: string; kty?: string }> };
      if (!Array.isArray(data.keys) || data.keys.length > 30) return false;
      urunkGrowthKeys = { keys: data.keys, expires: Date.now() + 300000 };
    }
    const jwk = urunkGrowthKeys.keys.find((key) => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) return false;
    reason = "invalid_signature";
    const key = await crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5", key, urunkGrowthB64(parts[2]),
      new TextEncoder().encode(parts[0] + "." + parts[1])
    );
    if (!valid) return false;
    urunkVerifiedSessionsV491.set(request, token);
    reason = "ok";
    return true;
  } catch {
    return false;
  } finally {
    if (reason !== "ok") console.warn(JSON.stringify({ code: "URUNK_AUTH_DENIED_V491", reason, source }));
  }
}
function urunkAccessRecoveryV491(request: Request): Response {
  if (!["GET", "HEAD"].includes(request.method)) {
    return urunkGrowthResponse("Authentication required", 403, "text/plain; charset=utf-8", request.method);
  }
  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Connexion requise | URUNK</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#faf9f6;color:#0f2d25;margin:0;padding:24px}main{max-width:560px;margin:12vh auto;background:white;border:1px solid #dad4c8;border-radius:16px;padding:32px}h1{line-height:1.2}a{color:#895a13}a.primary{display:inline-block;background:#0f2d25;color:white;padding:12px 20px;border-radius:8px;text-decoration:none}</style></head><body><main><strong>URUNK · Espace privé</strong><h1>Connexion requise</h1><p>La session Cloudflare Access n’a pas pu être vérifiée. Aucune donnée privée n’a été chargée.</p><p><a class="primary" href="/cdn-cgi/access/logout">Réinitialiser la connexion</a></p><p><a href="/private/growth">Retour au tableau de bord</a> · <a href="/">Site public</a></p><p>Si le problème persiste après connexion, contactez l’administrateur.</p></main></body></html>';
  const response = urunkGrowthResponse(html, 403, "text/html; charset=utf-8", request.method);
  response.headers.set("X-Urunk-Auth-Release", "v4.9.1");
  return response;
}
function urunkGrowthResponse(body: BodyInit | null, status = 200, type = "text/html; charset=utf-8", method = "GET"): Response {
  return new Response(method === "HEAD" ? null : body, {
    status,
    headers: {
      "Content-Type": type, "Cache-Control": "private, no-store, max-age=0",
      "CDN-Cache-Control": "no-store", "Cloudflare-CDN-Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()", "Vary": "Cf-Access-Jwt-Assertion, Cookie",
    },
  });
}
async function readBoundedBody(request: Request, maxBytes: number): Promise<{ ok: true; text: string } | { ok: false }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) return { ok: false };
  }
  if (!request.body) return { ok: true, text: "" };
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      if (part.value) {
        total += part.value.byteLength;
        if (total > maxBytes) { await reader.cancel().catch(() => undefined); return { ok: false }; }
        chunks.push(part.value);
      }
    }
  } finally { reader.releaseLock(); }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return { ok: true, text: new TextDecoder("utf-8", { fatal: false }).decode(merged) };
}
const URUNK_AUDIT_GOALS = CRM_AUDIT_GOALS;
const URUNK_AUDIT_SECTORS = CRM_AUDIT_SECTORS;
function urunkAuditWebsite(raw: unknown): string | null { return nativeCrmWebsite(raw) || null; }


const URUNK_CRM_STAGES=["new","contacted","qualified","proposal","won","lost"];
const URUNK_CRM_LABELS={new:"Nouveau",contacted:"Contacté",qualified:"Qualifié",proposal:"Proposition",won:"Gagné",lost:"Perdu"};
const URUNK_CRM_NOTIFICATIONS={pending:"En attente",accepted:"Accepté par Resend",failed:"Échec fournisseur",unknown:"À vérifier",sent:"Envoyé",delivered:"Livré",bounced:"Rebond",complained:"Plainte",delivery_delayed:"Retard",suppressed:"Supprimé"};
const urunkCrmHash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,"0")).join("");
function urunkCrmPath(x){if(!x)return "";try{const u=new URL(x||"/","https://urunk.com");return u.origin==="https://urunk.com"||u.origin==="https://www.urunk.com"?u.pathname.slice(0,200):""}catch{return ""}}
function urunkCrmAttribution(a){if(!a||a.consent_analytics!==true)return null;return {consent_analytics:true,landing_page:urunkCrmPath(a.landing_page||""),referrer_host:a.referrer_host||"",utm_source:a.utm_source||"",utm_medium:a.utm_medium||"",utm_campaign:a.utm_campaign||""}}

async function urunkCrmNotify(env,id,status,providerId=null){
 if(!id)return;
 try{await env.CRM_DB.prepare("UPDATE crm_leads SET notification_status=?, provider_id=COALESCE(?,provider_id), notification_updated_at=? WHERE id=? AND notification_status='pending'").bind(status,providerId,new Date().toISOString(),id).run()}catch{console.error(JSON.stringify({code:"CRM_NOTIFICATION_UPDATE_FAILED"}))}
}
function urunkCrmResponse(body,status=200,type="text/html; charset=utf-8",method="GET"){
 const r=urunkGrowthResponse(body,status,type,method);
 r.headers.set("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 return r;
}
const urunkCrmCsrf=async request=>urunkCrmHash("urunk-crm-csrf-v47|"+request.headers.get("Cf-Access-Jwt-Assertion"));
function urunkCrmCsvCell(value){let s=String(value??"");if(/^[\s]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function urunkCrmMonth(m){return /^\d{4}-(0[1-9]|1[0-2])$/.test(m||"")&&m.slice(0,4)>="2026"&&m.slice(0,4)<="2100"?m:new Date().toISOString().slice(0,7)}
function urunkCrmRender(rows,stats,csrf,filter,page,month){
 const e=urunkGrowthEscape, esc=e, fmt=x=>new Intl.NumberFormat("fr-MA",{maximumFractionDigits:2}).format(Number(x)||0),money=x=>fmt((Number(x)||0)/100)+" MAD";
 const count=s=>Number(stats.find(r=>r.stage===s)?.n||0),won=stats.find(r=>r.stage==="won"),total=stats.reduce((n,r)=>n+Number(r.n),0),pipeline=stats.filter(x=>!["won","lost"].includes(x.stage)).reduce((n,r)=>n+Number(r.value||0),0);
 const url=(p=0)=>"/private/growth/crm?stage="+encodeURIComponent(filter)+"&month="+encodeURIComponent(month)+"&page="+p;
 const options=(list,current,labels)=>list.map(x=>'<option value="'+e(x)+'"'+(x===current?' selected':'')+'>'+e(labels[x]||x)+'</option>').join("");
 const card=(label,value,detail)=>'<div class="metric"><small>'+e(label)+'</small><strong>'+e(value)+'</strong><small>'+e(detail)+'</small></div>';
 const action=(r,name)=>'<input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="id" value="'+e(r.id)+'"><input type="hidden" name="revision" value="'+e(r.revision)+'"><input type="hidden" name="action" value="'+e(name)+'">';
 const lead=r=>'<article><div class="head"><div><h3>'+e(r.business||r.name)+'</h3><p>'+e(r.name)+' · '+e(r.service)+'</p><small>'+e(r.created_at)+' · '+e(r.source)+' · '+e(r.lang.toUpperCase())+'</small></div><span class="pill">'+e(URUNK_CRM_LABELS[r.stage])+'</span></div><dl><dt>Courriel</dt><dd>'+e(r.email||"—")+'</dd><dt>Téléphone</dt><dd>'+e(r.phone||"—")+'</dd><dt>Page</dt><dd>'+e(r.page_path||"—")+'</dd><dt>Attribution</dt><dd>'+e(r.analytics_consent?([r.utm_source,r.utm_medium,r.utm_campaign].filter(Boolean).join(" / ")||r.referrer_host||"Consentement donné, source inconnue"):"Non consentie")+'</dd><dt>Notification</dt><dd>'+e(URUNK_CRM_NOTIFICATIONS[r.notification_status]||r.notification_status)+'</dd></dl><details><summary>Message reçu</summary><p class="message">'+e(r.message||"—")+'</p></details><form method="post" action="/private/growth/crm">'+action(r,"update")+'<div class="fields"><label>Étape<select name="stage">'+options(URUNK_CRM_STAGES,r.stage,URUNK_CRM_LABELS)+'</select></label><label>Montant potentiel / signé (MAD)<input name="value" type="number" min="0" max="1000000000" step="0.01" value="'+e((r.value_minor/100).toFixed(2))+'" required></label><label>Prochaine relance<input type="date" name="follow_up" value="'+e(r.follow_up||"")+'"></label></div><label>Note commerciale<textarea name="note" maxlength="2000" rows="3">'+e(r.note||"")+'</textarea></label><button type="submit">Enregistrer</button></form>'+(r.provider_id?'<form method="post" action="/private/growth/crm">'+action(r,"delivery")+'<button class="secondary" type="submit">Vérifier la livraison Resend</button></form>':'')+'<details class="danger"><summary>Effacer ce prospect</summary><form method="post" action="/private/growth/crm">'+action(r,"erase")+'<label>Pour confirmer l’effacement définitif, saisir SUPPRIMER<input name="confirm" required autocomplete="off"></label><button class="secondary" type="submit">Effacer définitivement</button></form></details></article>';
 const style='*{box-sizing:border-box}body{margin:0;background:#faf9f6;color:#0f2d25;font:16px/1.55 system-ui,sans-serif}header{padding:18px 24px;background:#0f2d25;color:white;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}header a{color:white}main{max-width:1240px;margin:auto;padding:28px 20px 64px}h1,h2,h3{font-family:Georgia,serif;font-weight:400;line-height:1.2;margin:0 0 12px}h1{font-size:clamp(32px,4vw,48px)}h3{font-size:24px}a{color:#895a13;text-underline-offset:3px}.grid,.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}.metric,article,.notice{background:white;border:1px solid #dad4c8;border-radius:12px;padding:20px}.metric strong{display:block;font-size:28px;margin:6px 0}.notice{background:#f3efe7;margin:20px 0}.head{display:flex;justify-content:space-between;gap:12px;align-items:start}.head p{margin:0}.pill{border-radius:20px;background:#f3efe7;padding:6px 12px;font-size:13px;white-space:nowrap}article{margin:16px 0}dl{display:grid;grid-template-columns:115px minmax(0,1fr);gap:7px;margin:18px 0}dt{font-weight:600}dd{margin:0;overflow-wrap:anywhere}form{margin:14px 0}label{display:block;font-size:14px;font-weight:600;margin:8px 0}input,select,textarea{width:100%;display:block;margin-top:5px;padding:10px 12px;border:1px solid #a9a99f;border-radius:8px;min-height:48px;font:inherit;background:white;color:#0f2d25}button,.button{display:inline-block;padding:12px 18px;background:#895a13;color:white;border:1px solid #895a13;border-radius:8px;text-decoration:none;font:600 15px system-ui;cursor:pointer;min-height:48px}.secondary{background:white;color:#0f2d25;border-color:#0f2d25}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid #895a13;outline-offset:3px}.message{white-space:pre-wrap;overflow-wrap:anywhere}.danger{margin-top:20px;border-top:1px solid #dad4c8;padding-top:12px}small{color:#52645b}nav{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:20px 0}@media(max-width:480px){.grid,.fields{grid-template-columns:minmax(0,1fr)}.head{flex-direction:column}dl{grid-template-columns:90px minmax(0,1fr)}main{padding:20px 14px}article{padding:16px}}';
 return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>URUNK | CRM</title><style>'+style+'</style></head><body><header><strong>URUNK · Lead Intelligence</strong><nav><a href="/private/growth">Analytics</a><a href="/cdn-cgi/access/logout">Déconnexion</a></nav></header><main><h1>Prospects & suivi commercial</h1><p>Demandes enregistrées depuis la mise en service du CRM V4.7. Les demandes antérieures ne sont pas importées.</p><div class="notice">Les montants signés sont déclarés par le propriétaire ; ils ne représentent pas des encaissements vérifiés. L’acceptation Resend ne prouve pas la livraison. Données privées, à utiliser uniquement pour traiter les demandes.</div><div class="grid">'+card("Demandes",fmt(total),month)+card("Qualifiés",fmt(count("qualified")+count("proposal")+count("won")),"Étapes actuelles")+card("Pipeline",money(pipeline),"Montants ouverts")+card("Projets gagnés",fmt(count("won")),money(won?.value))+'</div><form method="get" action="/private/growth/crm"><div class="fields"><label>Mois<input type="month" name="month" value="'+e(month)+'" required></label><label>Étape<select name="stage">'+options(["all",...URUNK_CRM_STAGES],filter,{all:"Toutes",...URUNK_CRM_LABELS})+'</select></label></div><button>Filtrer</button> <a class="button secondary" href="/private/growth/crm/export?month='+e(month)+'">Exporter le rapport mensuel</a></form><h2>Demandes</h2>'+(rows.length?rows.map(lead).join(""):'<article>Aucune demande enregistrée pour ce filtre.</article>')+'<nav aria-label="Pagination">'+(page>0?'<a href="'+e(url(page-1))+'">Précédent</a>':'')+'<span>Page '+(page+1)+'</span>'+(rows.length===25?'<a href="'+e(url(page+1))+'">Suivant</a>':'')+'</nav></main></body></html>';
}
async function urunkCrmRoute(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD","POST"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return fail("Authentication required",403);
 if(!env.CRM_DB)return fail("CRM unavailable",503);
 const path=url.pathname.replace(/\/$/,""),db=env.CRM_DB,month=urunkCrmMonth(url.searchParams.get("month"));
 if(!["/private/growth/crm","/private/growth/crm/export"].includes(path))return fail("Not found",404);
 try{
  if(request.method==="POST"){
   if(path!=="/private/growth/crm")return fail("Method not allowed",405);
   if(request.headers.get("Origin")!=="https://urunk.com"||request.headers.get("Sec-Fetch-Site")==="cross-site")return fail("Forbidden origin",403);
   if(!(request.headers.get("Content-Type")||"").startsWith("application/x-www-form-urlencoded"))return fail("Unsupported content type",415);
   const b=await readBoundedBody(request,8192);if(!b.ok)return fail("Payload too large",413);
   const f=new URLSearchParams(b.text),csrf=await urunkCrmCsrf(request);
   if(f.get("csrf")!==csrf)return fail("Invalid CSRF",403);
   const id=f.get("id")||"",revision=f.has("revision")?Number(f.get("revision")):-1;
   if(!/^[0-9a-f-]{36}$/i.test(id)||!Number.isSafeInteger(revision)||revision<0)return fail("Invalid request",400);
   const action=f.get("action"),now=new Date().toISOString();
   if(action==="update"){
    const stage=f.get("stage")||"",raw=f.get("value")||"",value=Math.round(Number(raw)*100),date=f.get("follow_up")||"",note=(f.get("note")||"").trim();
    if(!URUNK_CRM_STAGES.includes(stage)||!/^\d{1,10}(\.\d{1,2})?$/.test(raw)||!Number.isSafeInteger(value)||value<0||value>100000000000||note.length>2000||(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)))return fail("Invalid fields",400);
    const r=await db.prepare("UPDATE crm_leads SET stage=?,value_minor=?,follow_up=?,note=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=? RETURNING id").bind(stage,value,date,note,now,id,revision).first();if(!r?.id)return fail("Conflict; reload the record",409);
   }else if(action==="delivery"){
    const lead=await db.prepare("SELECT provider_id,notification_status FROM crm_leads WHERE id=?").bind(id).first();
    if(!lead||!lead.provider_id||!/^[A-Za-z0-9_-]{8,128}$/.test(lead.provider_id)||!env.RESEND_API_KEY)return fail("Delivery status unavailable",409);
    let res;try{res=await fetch("https://api.resend.com/emails/"+encodeURIComponent(lead.provider_id),{headers:{Authorization:"Bearer "+env.RESEND_API_KEY},redirect:"error",signal:AbortSignal.timeout(5000)})}catch{return fail("Provider unavailable",502)}
    if(!res.ok)return fail("Provider status not accessible",502);
    const data=await res.json(),status=String(data.last_event||"");
    if(!["sent","delivered","bounced","complained","delivery_delayed","suppressed","failed"].includes(status))return fail("No verified delivery state available",409);
    const r=await db.prepare("UPDATE crm_leads SET notification_status=?,notification_updated_at=? WHERE id=? AND notification_status=? RETURNING id").bind(status,now,id,lead.notification_status).first();if(!r?.id)return fail("Status changed; retry",409);
   }else if(action==="erase"){
    if(f.get("confirm")!=="SUPPRIMER")return fail("Confirmation required",400);
    const r=await db.batch([db.prepare("DELETE FROM crm_history WHERE lead_id=? AND EXISTS(SELECT 1 FROM crm_leads WHERE id=? AND revision=?)").bind(id,id,revision),db.prepare("DELETE FROM crm_leads WHERE id=? AND revision=?").bind(id,revision)]);if(!r.every(x=>x.success)||r[1].meta?.changes!==1)return fail("Conflict; reload the record",409);
   }else return fail("Invalid action",400);
   const out=urunkCrmResponse(null,303,"text/plain; charset=utf-8");out.headers.set("Location","/private/growth/crm");return out;
  }
  if(path.endsWith("/export")){
   const r=await db.prepare("SELECT stage,source,COUNT(*) AS leads,COALESCE(SUM(value_minor),0) AS value_minor FROM crm_leads WHERE substr(created_at,1,7)=? GROUP BY stage,source ORDER BY stage,source").bind(month).all();
   if(!r.success)return fail("Report unavailable",503);
   const lines=[["month","stage","form_source","leads","declared_value_MAD"],...r.results.map(x=>[month,x.stage,x.source,x.leads,(x.value_minor/100).toFixed(2)])].map(x=>x.map(urunkCrmCsvCell).join(",")).join("\r\n");
   const out=urunkCrmResponse(lines,200,"text/csv; charset=utf-8",request.method);out.headers.set("Content-Disposition",'attachment; filename="urunk-crm-'+month+'.csv"');return out;
  }
  const filter=URUNK_CRM_STAGES.includes(url.searchParams.get("stage"))?url.searchParams.get("stage"):"all",rawPage=Number(url.searchParams.get("page")||0),page=Number.isSafeInteger(rawPage)?Math.max(0,Math.min(1000,rawPage)):0;
  const [r,s]=await Promise.all([db.prepare("SELECT * FROM crm_leads WHERE substr(created_at,1,7)=? AND (?='all' OR stage=?) ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET ?").bind(month,filter,filter,page*25).all(),db.prepare("SELECT stage,COUNT(*) AS n,COALESCE(SUM(value_minor),0) AS value FROM crm_leads WHERE substr(created_at,1,7)=? GROUP BY stage").bind(month).all()]);
  if(!r.success||!s.success)return fail("CRM unavailable",503);
  return urunkCrmResponse(urunkCrmRender(r.results,s.results,await urunkCrmCsrf(request),filter,page,month),200,"text/html; charset=utf-8",request.method);
 }catch{console.error(JSON.stringify({code:"CRM_ROUTE_FAILED"}));return fail("CRM unavailable",503)}
}



const URUNK_SALES_BASE="/private/growth/crm/sales";
const URUNK_RETRY_MS=[300000,900000,3600000];
const URUNK_RETRY_LIMIT_MS=20*3600000;
const urunkSalesIso=n=>new Date(n).toISOString();

async function urunkSalesDispatch(env,id,now=Date.now(),send=fetch){
 const db=env.CRM_DB,at=urunkSalesIso(now),token=crypto.randomUUID(),cutoff=urunkSalesIso(now-URUNK_RETRY_LIMIT_MS);
 const q=await db.prepare("UPDATE crm_notification_queue SET attempts=attempts+1,lease_token=?,lease_until=? WHERE lead_id=? AND attempts<4 AND created_at>? AND next_attempt_at<=? AND lease_until<=? RETURNING *").bind(token,urunkSalesIso(now+120000),id,cutoff,at,at).first();
 if(!q)return {state:"not_claimed"};
 let state="unknown",provider=null,retry=true;
 try{
  if(!env.RESEND_API_KEY)throw Error("Provider not configured");
  const payload=JSON.parse(q.payload);
  if(!payload||typeof payload!=="object"||!Array.isArray(payload.to))throw Error("Invalid queue payload");
  const response=await send("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":q.idempotency_key},body:q.payload,redirect:"error",signal:AbortSignal.timeout(8000)});
  if(response.ok){
   const data=await response.json();
   if(typeof data.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(data.id)){state="accepted";provider=data.id;retry=false;}
  }else if(response.status===429||response.status===409||response.status>=500){state="unknown";}
  else{state="failed";retry=false;}
 }catch{}
 const next=now+(URUNK_RETRY_MS[q.attempts-1]||3600000);
 const again=retry&&q.attempts<4&&next-Date.parse(q.created_at)<URUNK_RETRY_LIMIT_MS;
 const guard=" EXISTS(SELECT 1 FROM crm_notification_queue WHERE lead_id=? AND lease_token=?)";
 const update=db.prepare("UPDATE crm_leads SET notification_status=?,provider_id=COALESCE(?,provider_id),notification_updated_at=? WHERE id=? AND notification_status IN ('pending','unknown','failed') AND"+guard).bind(state,provider,at,id,id,token);
 const finish=again?db.prepare("UPDATE crm_notification_queue SET next_attempt_at=?,lease_token='',lease_until='',last_status=? WHERE lead_id=? AND lease_token=?").bind(urunkSalesIso(next),state,id,token):db.prepare("DELETE FROM crm_notification_queue WHERE lead_id=? AND lease_token=?").bind(id,token);
 const r=await db.batch([update,finish]);if(!r.every(x=>x.success))throw Error("Queue commit failed");
 return {state,provider,retry:again};
}
async function urunkSalesRun(env,now=Date.now(),send=fetch){
 const db=env.CRM_DB,at=urunkSalesIso(now),cutoff=urunkSalesIso(now-URUNK_RETRY_LIMIT_MS);
 await db.batch([
  db.prepare("UPDATE crm_leads SET notification_status='unknown',notification_updated_at=? WHERE notification_status='pending' AND id IN (SELECT lead_id FROM crm_notification_queue WHERE (created_at<=? OR attempts>=4) AND lease_until<=?)").bind(at,cutoff,at),
  db.prepare("DELETE FROM crm_notification_queue WHERE (created_at<=? OR attempts>=4) AND lease_until<=?").bind(cutoff,at)
 ]);
 const rows=await db.prepare("SELECT lead_id FROM crm_notification_queue WHERE next_attempt_at<=? AND lease_until<=? AND attempts<4 AND created_at>? ORDER BY next_attempt_at LIMIT 3").bind(at,at,cutoff).all();
 let accepted=0,attempted=0,errors=0;
 for(const x of rows.results||[]){try{const r=await urunkSalesDispatch(env,x.lead_id,now,send);if(r.state!=="not_claimed")attempted++;if(r.state==="accepted")accepted++}catch{errors++}}
 const remaining=await db.prepare("SELECT COUNT(*) AS n FROM crm_notification_queue").first();
 await db.prepare("INSERT INTO crm_ops_runs(job,last_run,attempted,accepted,remaining,state) VALUES('notifications',?,?,?,?,?) ON CONFLICT(job) DO UPDATE SET last_run=excluded.last_run,attempted=excluded.attempted,accepted=excluded.accepted,remaining=excluded.remaining,state=excluded.state").bind(at,attempted,accepted,remaining?.n||0,errors?"partial":"ok").run();
 return {attempted,accepted,remaining:remaining?.n||0,errors};
}
const URUNK_QUOTE_STATES={draft:"Brouillon",issued:"Envoyé (déclaré)",accepted:"Accepté (déclaré)",declined:"Refusé (déclaré)"};
function urunkSalesDate(value){return value===""||(/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value)}
function urunkSalesHtml(title,body){
 return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+urunkGrowthEscape(title)+' | URUNK</title><style>@font-face{font-family:Gloock;src:url(/assets/urunk-fonts-v45/Iurb6YFw84WUY4NJiBak.woff2) format("woff2");font-display:swap}@font-face{font-family:Hanken;src:url(/assets/urunk-fonts-v45/ieVn2YZDLWuGJpnzaiwFXS9tYtpd59A.woff2) format("woff2");font-weight:400 600;font-display:swap}*{box-sizing:border-box}body{margin:0;background:#faf9f6;color:#0f2d25;font:16px/1.55 Hanken,system-ui,sans-serif}header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding:18px 24px;background:#0f2d25;color:#fff}header a{color:#fff}nav{display:flex;gap:16px;flex-wrap:wrap}main{max-width:1240px;padding:28px 20px 60px;margin:auto}h1,h2,h3{font-family:Gloock,Georgia,serif;font-weight:400;line-height:1.2}h1{font-size:clamp(32px,4vw,48px)}h2{font-size:27px}section,.metric{background:#fff;border:1px solid #dad4c8;border-radius:12px;padding:20px;margin:14px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px}.metric strong{display:block;font-size:30px}.muted{color:#52645b}.notice{background:#f3efe7;padding:16px;border-radius:8px}a{color:#895a13;text-underline-offset:3px}table{width:100%;border-collapse:collapse;text-align:left;font-size:14px}td,th{padding:12px;border-bottom:1px solid #dad4c8;overflow-wrap:anywhere}th{background:#f3efe7}.table{overflow:auto}label{display:block;margin:12px 0;font-weight:600}input,select,textarea{display:block;width:100%;min-height:48px;padding:10px 12px;border:1px solid #a9a99f;border-radius:8px;font:inherit;background:white;color:#0f2d25}button,.button{display:inline-block;background:#895a13;color:white;padding:12px 18px;border:0;border-radius:8px;font:600 15px Hanken,system-ui;min-height:48px;text-decoration:none}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #895a13;outline-offset:3px}@media(max-width:480px){main{padding:20px 14px}section{padding:14px}.grid{grid-template-columns:1fr 1fr}}</style></head><body><header><strong>URUNK · Sales Operations</strong><nav><a href="/private/growth">Analytics</a><a href="/private/growth/crm">CRM</a><a href="/cdn-cgi/access/logout">Déconnexion</a></nav></header><main><h1>'+urunkGrowthEscape(title)+'</h1>'+body+'</main></body></html>';
}
function urunkSalesRender(due,quotes,run,counts,today,poll){
 const e=urunkGrowthEscape,fmt=x=>new Intl.NumberFormat("fr-MA",{maximumFractionDigits:2}).format(Number(x)||0),money=x=>fmt(x/100)+" MAD";
 const metric=(n,v)=>'<div class="metric"><span class="muted">'+e(n)+'</span><strong>'+e(v)+'</strong></div>';
 const table=(h,rows)=>'<div class="table"><table><thead><tr>'+h.map(x=>'<th scope="col">'+e(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
 const link=r=>'<a href="'+URUNK_SALES_BASE+'?lead='+encodeURIComponent(r.id)+'">Devis</a> · <a href="/private/growth/crm?month='+e(r.created_at.slice(0,7))+'#lead-'+e(r.id)+'">CRM</a>';
 return urunkSalesHtml("Pilotage commercial",'<p class="muted">Relances et devis internes · '+e(today)+' · aucun envoi automatique aux prospects.</p><div class="grid">'+metric("Relances à traiter",counts.due)+metric("Notifications en attente",counts.queued)+metric("Notifications à vérifier",counts.alerts)+metric("Devis enregistrés",counts.quotes)+'</div><section><h2>Relances prioritaires</h2><p>Les dates sont comparées au calendrier de Casablanca. Les opportunités gagnées ou perdues sont exclues.</p>'+(due.length?table(["Prospect","Échéance","Étape","Action"],due.map(r=>'<tr><td>'+e(r.business||r.name)+'</td><td>'+e(r.follow_up)+'</td><td>'+e(URUNK_CRM_LABELS[r.stage])+'</td><td>'+link(r)+'</td></tr>')):'<p>Aucune relance échue.</p>')+'</section><section><h2>Devis et opportunités récentes</h2><p>Un devis interne par prospect. Les états et montants sont déclaratifs, pas des paiements vérifiés.</p>'+(quotes.length?table(["Prospect","Devis","Montant","Action"],quotes.map(r=>'<tr><td>'+e(r.business||r.name)+'</td><td>'+e(URUNK_QUOTE_STATES[r.quote_status]||"Non créé")+'</td><td>'+e(r.amount_minor==null?"—":money(r.amount_minor))+'</td><td>'+link(r)+'</td></tr>')):'<p>Aucun prospect enregistré.</p>')+'</section><section><h2>Suivi des notifications</h2><p class="notice">Relances automatiques des notifications internes seulement, maximum quatre tentatives. Les états inconnus nécessitent une vérification humaine.</p><p>Dernière exécution : '+e(run?.last_run||"Pas encore exécuté")+' · '+e(run?.state||"—")+'</p><p>Traitées : '+e(run?.attempted??"—")+' · acceptées : '+e(run?.accepted??"—")+' · restantes : '+e(run?.remaining??"—")+'</p><p>Vérification Resend : '+e(poll?.state||"Pas encore exécuté")+' · '+e(poll?.last_run||"—")+'</p><a href="/private/growth/crm/export">Rapport commercial mensuel CSV</a></section>');
}
function urunkSalesQuote(lead,quote,csrf){
 const e=urunkGrowthEscape,q=quote||{},opt=Object.entries(URUNK_QUOTE_STATES).map(([k,v])=>'<option value="'+e(k)+'"'+(k===(q.status||"draft")?' selected':'')+'>'+e(v)+'</option>').join("");
 return urunkSalesHtml("Devis interne",'<p><a href="'+URUNK_SALES_BASE+'">Retour au pilotage</a></p><section><h2>'+e(lead.business||lead.name)+'</h2><p>'+e(lead.service)+'</p><p class="notice">Ce document est un brouillon commercial interne. Aucun envoi, signature ou facture n’est généré automatiquement. Vérifiez taxes, conditions et périmètre avant tout envoi.</p><form method="post" action="'+URUNK_SALES_BASE+'"><input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="lead" value="'+e(lead.id)+'"><input type="hidden" name="revision" value="'+e(q.revision??-1)+'"><label>Intitulé<input name="title" maxlength="160" required value="'+e(q.title||lead.service)+'"></label><label>Périmètre et livrables<textarea name="scope" maxlength="6000" rows="8" required>'+e(q.scope||"")+'</textarea></label><div class="grid"><label>Montant déclaré (MAD)<input name="amount" type="number" min="0" max="1000000000" step="0.01" required value="'+e(((q.amount_minor??lead.value_minor??0)/100).toFixed(2))+'"></label><label>Validité<input name="valid" type="date" value="'+e(q.valid_until||"")+'"></label><label>État<select name="status">'+opt+'</select></label></div><button>Enregistrer le devis</button></form></section>');
}
async function urunkSalesRoute(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD","POST"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return fail("Authentication required",403);
 if(!env.CRM_DB)return fail("Sales unavailable",503);
 const db=env.CRM_DB,validId=x=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x||"");
 try{
  if(request.method==="POST"){
   if(request.headers.get("Origin")!=="https://urunk.com"||request.headers.get("Sec-Fetch-Site")==="cross-site")return fail("Forbidden origin",403);
   if(!(request.headers.get("Content-Type")||"").startsWith("application/x-www-form-urlencoded"))return fail("Unsupported media type",415);
   const body=await readBoundedBody(request,30000);if(!body.ok)return fail("Payload too large",413);
   const f=new URLSearchParams(body.text);
   if(f.get("csrf")!==await urunkCrmCsrf(request))return fail("Invalid CSRF",403);
   const id=f.get("lead"),rev=f.has("revision")?Number(f.get("revision")):NaN,title=(f.get("title")||"").trim(),scope=(f.get("scope")||"").trim(),raw=f.get("amount")||"",amount=Math.round(Number(raw)*100),valid=f.get("valid")||"",status=f.get("status"),now=urunkSalesIso(Date.now());
   if(!validId(id)||!Number.isSafeInteger(rev)||rev< -1||title.length<2||title.length>160||!scope||scope.length>6000||!/^\d{1,10}(\.\d{1,2})?$/.test(raw)||!Number.isSafeInteger(amount)||amount<0||amount>100000000000||!urunkSalesDate(valid)||!Object.hasOwn(URUNK_QUOTE_STATES,status))return fail("Invalid fields",400);
   const exists=await db.prepare("SELECT id FROM crm_leads WHERE id=?").bind(id).first();if(!exists)return fail("Not found",404);
   const r=rev===-1?await db.prepare("INSERT INTO crm_quotes(lead_id,title,scope,amount_minor,valid_until,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING lead_id").bind(id,title,scope,amount,valid,status,now,now).first():await db.prepare("UPDATE crm_quotes SET title=?,scope=?,amount_minor=?,valid_until=?,status=?,updated_at=?,revision=revision+1 WHERE lead_id=? AND revision=? RETURNING lead_id").bind(title,scope,amount,valid,status,now,id,rev).first();
   if(!r?.lead_id)return fail("Conflict; reload the record",409);
   const out=urunkCrmResponse(null,303,"text/plain; charset=utf-8");out.headers.set("Location",URUNK_SALES_BASE+"?lead="+encodeURIComponent(id));return out;
  }
  const id=url.searchParams.get("lead");
  if(id){if(!validId(id))return fail("Not found",404);const [lead,q]=await Promise.all([db.prepare("SELECT id,name,business,service,value_minor FROM crm_leads WHERE id=?").bind(id).first(),db.prepare("SELECT * FROM crm_quotes WHERE lead_id=?").bind(id).first()]);if(!lead)return fail("Not found",404);return urunkCrmResponse(urunkSalesQuote(lead,q,await urunkCrmCsrf(request)),200,"text/html; charset=utf-8",request.method)}
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Casablanca",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const [due,quotes,run,counts,poll]=await Promise.all([db.prepare("SELECT id,name,business,stage,follow_up,created_at FROM crm_leads WHERE stage NOT IN ('won','lost') AND follow_up<>'' AND follow_up<=? ORDER BY follow_up LIMIT 50").bind(today).all(),db.prepare("SELECT l.id,l.name,l.business,l.created_at,q.status AS quote_status,q.amount_minor FROM crm_leads l LEFT JOIN crm_quotes q ON q.lead_id=l.id ORDER BY l.created_at DESC LIMIT 50").all(),db.prepare("SELECT * FROM crm_ops_runs WHERE job='notifications'").first(),db.prepare("SELECT (SELECT COUNT(*) FROM crm_leads WHERE stage NOT IN ('won','lost') AND follow_up<>'' AND follow_up<=?) AS due,(SELECT COUNT(*) FROM crm_notification_queue) AS queued,(SELECT COUNT(*) FROM crm_leads WHERE notification_status IN ('unknown','failed','bounced','complained','suppressed')) AS alerts,(SELECT COUNT(*) FROM crm_quotes) AS quotes").bind(today).first(),db.prepare("SELECT * FROM crm_ops_runs WHERE job='delivery_poll'").first()]);
  if(!due.success||!quotes.success||!counts)return fail("Sales unavailable",503);
  return urunkCrmResponse(urunkSalesRender(due.results,quotes.results,run,counts,today,poll),200,"text/html; charset=utf-8",request.method);
 }catch{console.error(JSON.stringify({code:"SALES_ROUTE_FAILED"}));return fail("Sales unavailable",503)}
}

async function urunkSalesPollDelivery(env,now=Date.now(),get=fetch){
 const db=env.CRM_DB,at=urunkSalesIso(now),previous=await db.prepare("SELECT * FROM crm_ops_runs WHERE job='delivery_poll'").first();
 if(previous&&now-Date.parse(previous.last_run)<(previous.state==="permission_denied"?86400000:3600000))return {state:"not_due"};
 const rows=await db.prepare("SELECT id,provider_id,notification_status FROM crm_leads WHERE provider_id IS NOT NULL AND notification_status IN ('accepted','sent','delivery_delayed') AND created_at>? ORDER BY COALESCE(notification_updated_at,created_at) ASC LIMIT 3").bind(urunkSalesIso(now-7*86400000)).all();
 let attempted=0,updated=0,state="ok";
 for(const x of rows.results||[]){
  if(!env.RESEND_API_KEY||!/^[A-Za-z0-9_-]{8,128}$/.test(x.provider_id)){state="partial";continue}
  try{
   attempted++;
   const r=await get("https://api.resend.com/emails/"+encodeURIComponent(x.provider_id),{headers:{Authorization:"Bearer "+env.RESEND_API_KEY},redirect:"error",signal:AbortSignal.timeout(5000)});
   if(r.status===401||r.status===403){state="permission_denied";break}
   if(!r.ok){state="partial";continue}
   const d=await r.json(),next=String(d.last_event||"");
   if(!["sent","delivered","bounced","complained","delivery_delayed","suppressed","failed"].includes(next)){state="partial";continue}
   if(next==="sent"&&x.notification_status==="delivery_delayed")continue;
   const saved=await db.prepare("UPDATE crm_leads SET notification_status=?,notification_updated_at=? WHERE id=? AND provider_id=? AND notification_status=? RETURNING id").bind(next,at,x.id,x.provider_id,x.notification_status).first();
   if(saved&&next!==x.notification_status)updated++;
  }catch{state="partial"}
 }
 await db.prepare("INSERT INTO crm_ops_runs(job,last_run,attempted,accepted,remaining,state) VALUES('delivery_poll',?,?,?,0,?) ON CONFLICT(job) DO UPDATE SET last_run=excluded.last_run,attempted=excluded.attempted,accepted=excluded.accepted,remaining=excluded.remaining,state=excluded.state").bind(at,attempted,updated,state).run();
 return {state,attempted,updated};
}


// V5.0.4: deterministic evidence-based lead prioritization, not a purchase probability.
const URUNK_QUAL_BASE="/private/growth/crm/qualification";
const URUNK_QUAL_BUDGET={under_4000:5,from_4000:15,from_8000:20};
const URUNK_QUAL_TIME={within_30:15,within_90:10,later:5,research:0};
const URUNK_QUAL_BUDGET_LABEL={"":"Non communiqué",under_4000:"Moins de 4 000 MAD/mois",from_4000:"4 000–7 999 MAD/mois",from_8000:"8 000 MAD/mois et plus"};
const URUNK_QUAL_TIME_LABEL={"":"Non communiqué",within_30:"Dans les 30 jours",within_90:"Dans 31–90 jours",later:"Au-delà de 90 jours",research:"Exploration"};
function urunkQualificationFieldsV504(input: Record<string, unknown> = {}){
 const choice=(v,allowed)=>typeof v==="string"&&allowed.includes(v)?v:"";
 return {website:urunkAuditWebsite(input.website)||"",sector:choice(input.sector,URUNK_AUDIT_SECTORS),goal:choice(input.goal,URUNK_AUDIT_GOALS),budget:choice(input.budget,Object.keys(URUNK_QUAL_BUDGET)),timeframe:choice(input.timeframe,Object.keys(URUNK_QUAL_TIME))};
}
function urunkQualificationOptionsV504(labels,selected="",lang="fr"){
 const en={under_4000:"Under MAD 4,000/month",from_4000:"MAD 4,000–7,999/month",from_8000:"MAD 8,000+/month",within_30:"Within 30 days",within_90:"31–90 days",later:"Over 90 days",research:"Exploring"};
 return Object.entries(labels).map(([key,label])=>'<option value="'+key+'"'+(key===selected?' selected':'')+'>'+urunkGrowthEscape(lang==="en"?(en[key]||"Not disclosed"):label)+'</option>').join("");
}
const URUNK_QUAL_SQL_SCORE="(CASE WHEN length(trim(business))>=2 THEN 15 ELSE 0 END + CASE WHEN length(trim(email))>0 OR length(trim(phone))>0 THEN 10 ELSE 0 END + CASE WHEN qualification_website<>'' THEN 15 ELSE 0 END + CASE WHEN qualification_goal IN ('visibility','local','leads','bookings','technical') THEN 15 ELSE 0 END + CASE WHEN qualification_sector IN ('hospitality','tourism','b2b','local','ecommerce') THEN 10 WHEN qualification_sector='other' THEN 5 ELSE 0 END + CASE qualification_budget WHEN 'under_4000' THEN 5 WHEN 'from_4000' THEN 15 WHEN 'from_8000' THEN 20 ELSE 0 END + CASE qualification_timeframe WHEN 'within_30' THEN 15 WHEN 'within_90' THEN 10 WHEN 'later' THEN 5 ELSE 0 END)";
function urunkQualificationActionV504(r){
 if(r.stage==="won"||r.stage==="lost")return "Dossier clôturé — aucune relance automatique.";
 if(!r.qualification_website||!r.qualification_goal||!r.qualification_sector)return "Confirmer le site, le secteur et l’objectif.";
 if(!r.qualification_budget||!r.qualification_timeframe)return "Confirmer le budget mensuel et le calendrier.";
 if(r.qualification_budget==="under_4000")return "Vérifier le périmètre et proposer une solution adaptée au budget.";
 if(r.qualification_timeframe==="research"||r.qualification_timeframe==="later")return "Proposer une revue initiale et convenir d’un suivi adapté.";
 if(r.score>=80)return "Revue humaine prioritaire : vérifier le besoin et proposer un entretien.";
 return "Examiner le besoin et définir les prochaines étapes.";
}
async function urunkQualificationRouteV504(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD","POST"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return urunkAccessRecoveryV491(request);
 if(!env.CRM_DB)return fail("CRM unavailable",503);
 const db=env.CRM_DB;
 try{
  const month=urunkCrmMonth(url.searchParams.get("month"));
  const filter=["all","high","medium","review","closed"].includes(url.searchParams.get("priority"))?url.searchParams.get("priority"):"all";
  const page=Math.min(1000,Math.max(0,Math.floor(Number(url.searchParams.get("page"))||0)));
  if(request.method==="POST"){
   if(request.headers.get("Origin")!=="https://urunk.com"||request.headers.get("Sec-Fetch-Site")==="cross-site")return fail("Forbidden origin",403);
   if(!(request.headers.get("Content-Type")||"").startsWith("application/x-www-form-urlencoded"))return fail("Unsupported content type",415);
   const body=await readBoundedBody(request,8192);if(!body.ok)return fail("Payload too large",413);
   const f=new URLSearchParams(body.text);
   if(f.get("csrf")!==await urunkCrmCsrf(request))return fail("Invalid CSRF",403);
   const id=f.get("id")||"",rev=f.get("revision");
   if(!/^[0-9a-f-]{36}$/i.test(id)||!/^\d{1,12}$/.test(rev||""))return fail("Invalid request",400);
   const raw=Object.fromEntries(["website","sector","goal","budget","timeframe"].map(k=>[k,(f.get(k)||"").trim()])),q=urunkQualificationFieldsV504(raw);
   if(Object.keys(raw).some(k=>raw[k]&&!q[k]))return fail("Invalid qualification fields",400);
   const r=await db.prepare("UPDATE crm_leads SET qualification_website=?,qualification_sector=?,qualification_goal=?,qualification_budget=?,qualification_timeframe=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=? RETURNING id").bind(q.website,q.sector,q.goal,q.budget,q.timeframe,new Date().toISOString(),id,Number(rev)).first();
   if(!r?.id)return fail("Conflict; reload the record",409);
   const out=urunkCrmResponse(null,303,"text/plain; charset=utf-8");out.headers.set("Location",URUNK_QUAL_BASE+"?month="+month+"&priority="+filter+"&page="+page);return out;
  }
  const cte="WITH scored AS (SELECT id,revision,business,name,service,stage,created_at,qualification_website,qualification_sector,qualification_goal,qualification_budget,qualification_timeframe,"+URUNK_QUAL_SQL_SCORE+" AS score FROM crm_leads WHERE substr(created_at,1,7)=?), classified AS (SELECT *,CASE WHEN stage IN ('won','lost') THEN 'closed' WHEN score>=80 THEN 'high' WHEN score>=55 THEN 'medium' ELSE 'review' END AS priority FROM scored) ";
  const [rows,counts]=await Promise.all([db.prepare(cte+"SELECT * FROM classified WHERE (?='all' AND priority<>'closed') OR priority=? ORDER BY score DESC,created_at DESC,id DESC LIMIT 25 OFFSET ?").bind(month,filter,filter,page*25).all(),db.prepare(cte+"SELECT priority,COUNT(*) AS n FROM classified GROUP BY priority").bind(month).all()]);
  if(!rows.success||!counts.success)return fail("Qualification unavailable",503);
  const e=urunkGrowthEscape,csrf=await urunkCrmCsrf(request);
  const labels={all:"Ouverts",high:"Priorité élevée",medium:"À qualifier",review:"Informations insuffisantes",closed:"Clôturés"};
  const options=(values,selected)=>'<option value="">Non communiqué</option>'+values.map(v=>'<option value="'+e(v)+'"'+(v===selected?' selected':'')+'>'+e(v)+'</option>').join("");
  const cards=Object.entries(labels).filter(([k])=>k!=="all").map(([k,v])=>'<div class="metric"><small>'+e(v)+'</small><strong>'+Number(counts.results.find(x=>x.priority===k)?.n||0)+'</strong></div>').join("");
  const link=(p)=>URUNK_QUAL_BASE+"?month="+month+"&priority="+filter+"&page="+p;
  const content=rows.results.map(r=>'<article><h3>'+e(r.business||r.name)+'</h3><p>'+e(r.service)+' · '+e(r.stage)+' · <strong>'+r.score+'/100 · '+e(labels[r.priority])+'</strong></p><p>'+e(urunkQualificationActionV504(r))+'</p><form method="post" action="'+e(link(page))+'"><input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="id" value="'+e(r.id)+'"><input type="hidden" name="revision" value="'+r.revision+'"><label>Site web<input name="website" type="url" maxlength="400" value="'+e(r.qualification_website)+'"></label><label>Secteur<select name="sector">'+options(URUNK_AUDIT_SECTORS,r.qualification_sector)+'</select></label><label>Objectif<select name="goal">'+options(URUNK_AUDIT_GOALS,r.qualification_goal)+'</select></label><label>Budget mensuel d’honoraires (hors média)<select name="budget">'+urunkQualificationOptionsV504(URUNK_QUAL_BUDGET_LABEL,r.qualification_budget)+'</select></label><label>Calendrier<select name="timeframe">'+urunkQualificationOptionsV504(URUNK_QUAL_TIME_LABEL,r.qualification_timeframe)+'</select></label><button type="submit">Enregistrer la qualification</button></form><a href="/private/growth/crm?month='+e(month)+'#lead-'+e(r.id)+'">CRM</a></article>').join("");
  const body='<nav><a href="/private/growth/crm">CRM</a> · <a href="/private/growth/crm/sales">Ventes</a> · <a href="/private/growth/crm/revenue">Revenus</a></nav><section><h2>Priorisation V5.0.4</h2><p>Score indicatif sur 100, fondé sur les informations communiquées : entreprise 15, contact 10, site 15, objectif 15, secteur 10, budget mensuel 20, calendrier 15. Les informations absentes ne sont pas estimées. Le score ne prédit pas un achat et ne modifie pas l’étape CRM.</p><div class="grid">'+cards+'</div></section><form method="get" action="'+URUNK_QUAL_BASE+'"><label>Mois<input type="month" name="month" value="'+e(month)+'"></label><label>Priorité<select name="priority">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'"'+(k===filter?' selected':'')+'>'+e(v)+'</option>').join("")+'</select></label><button>Filtrer</button></form>'+ (content||'<p>Aucune demande enregistrée pour ce filtre.</p>')+'<nav>'+(page>0?'<a href="'+e(link(page-1))+'">Précédent</a> · ':'')+'Page '+(page+1)+(rows.results.length===25?' · <a href="'+e(link(page+1))+'">Suivant</a>':'')+'</nav>';
  const out=urunkCrmResponse(urunkSalesHtml("Qualification des prospects",body),200,"text/html; charset=utf-8",request.method);out.headers.set("X-Urunk-Release","v5.0.4");return out;
 }catch{console.error(JSON.stringify({code:"QUALIFICATION_ROUTE_FAILED"}));return fail("Qualification unavailable",503)}
}


// V5.0.5 — derived follow-up schedule; no external message sending.
const URUNK_FOLLOW_BASE="/private/growth/crm/follow-up";
function urunkFollowTodayV505(now=new Date()){
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Casablanca",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const v=t=>p.find(x=>x.type===t).value;
 return v("year")+"-"+v("month")+"-"+v("day");
}
function urunkFollowAddV505(date,days){const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
function urunkFollowDelayV505(score){return score>=80?1:score>=55?3:7}
const URUNK_FOLLOW_CTE_V505="WITH scored AS (SELECT l.*,q.status AS quote_status,q.valid_until AS quote_until,q.updated_at AS quote_updated,"+URUNK_QUAL_SQL_SCORE+" AS score FROM crm_leads l LEFT JOIN crm_quotes q ON q.lead_id=l.id WHERE l.stage NOT IN ('won','lost')), scheduled AS (SELECT *,CASE WHEN follow_up<>'' THEN follow_up ELSE date(CASE WHEN last_follow_up_at<>'' THEN last_follow_up_at ELSE created_at END,CASE WHEN score>=80 THEN '+1 day' WHEN score>=55 THEN '+3 days' ELSE '+7 days' END) END AS due_date, CASE WHEN quote_status='issued' AND quote_until<>'' AND (last_follow_up_at='' OR date(last_follow_up_at)<date(quote_until,'-3 days') OR quote_updated>last_follow_up_at) THEN date(quote_until,'-3 days') ELSE NULL END AS quote_due FROM scored), queue AS (SELECT *,CASE WHEN quote_due IS NOT NULL AND quote_due<due_date THEN quote_due ELSE due_date END AS next_date FROM scheduled) ";
function urunkFollowDraftV505(r){
 const fr=r.lang!=="en",name=r.name||"",issued=r.quote_status==="issued",contacted=!!r.last_follow_up_at||r.stage!=="new";
 const subject=fr?(issued?"Suivi de votre devis URUNK":contacted?"Suite à votre demande URUNK":"Votre demande auprès d’URUNK"):(issued?"Following up on your URUNK proposal":contacted?"Following up on your URUNK inquiry":"Your inquiry with URUNK");
 const body=fr?( "Bonjour "+name+",\n\n"+(issued?"Je reviens vers vous au sujet de votre devis. Avez-vous des questions sur le périmètre ou souhaitez-vous convenir d’un échange ?":contacted?"Je reviens vers vous au sujet de votre demande. Souhaitez-vous préciser vos priorités ou convenir d’un échange ?":"Merci pour votre demande. Pour mieux comprendre votre projet, pourrions-nous préciser vos objectifs et votre calendrier ?")+"\n\nCordialement,\nURUNK"):("Hello "+name+",\n\n"+(issued?"I am following up on your proposal. Do you have any questions about the scope, or would you like to arrange a discussion?":contacted?"I am following up on your inquiry. Would you like to clarify your priorities or arrange a discussion?":"Thank you for your inquiry. Could we clarify your objectives and timeframe to better understand your project?")+"\n\nKind regards,\nURUNK");
 return {subject,body};
}
async function urunkFollowRouteV505(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD","POST"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return urunkAccessRecoveryV491(request);
 if(!env.CRM_DB)return fail("CRM unavailable",503);
 const db=env.CRM_DB,today=urunkFollowTodayV505();
 const filter=["all","overdue","today","upcoming","quotes"].includes(url.searchParams.get("filter"))?url.searchParams.get("filter"):"all";
 const raw=Number(url.searchParams.get("page")||0),page=Number.isSafeInteger(raw)?Math.min(1000,Math.max(0,raw)):0;
 try{
  if(request.method==="POST"){
   if(request.headers.get("Origin")!=="https://urunk.com"||request.headers.get("Sec-Fetch-Site")==="cross-site")return fail("Forbidden origin",403);
   if(!(request.headers.get("Content-Type")||"").startsWith("application/x-www-form-urlencoded"))return fail("Unsupported content type",415);
   const b=await readBoundedBody(request,8192);if(!b.ok)return fail("Payload too large",413);
   const f=new URLSearchParams(b.text);if(f.get("csrf")!==await urunkCrmCsrf(request))return fail("Invalid CSRF",403);
   const id=f.get("id")||"",rev=f.get("revision")||"",action=f.get("action"),date=f.get("date")||"";
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!/^\d{1,12}$/.test(rev)||!["schedule","record"].includes(action)||!date||!urunkSalesDate(date)||date<today||date>urunkFollowAddV505(today,730))return fail("Invalid follow-up fields",400);
   if(action==="record"&&f.get("confirmed")!=="yes")return fail("Confirm completed human contact",400);
   const now=new Date().toISOString();
   const r=await db.prepare("UPDATE crm_leads SET follow_up=?,last_follow_up_at=CASE WHEN ?='record' THEN ? ELSE last_follow_up_at END,updated_at=?,revision=revision+1 WHERE id=? AND revision=? AND stage NOT IN ('won','lost') RETURNING id").bind(date,action,now,now,id,Number(rev)).first();
   if(!r?.id)return fail("Conflict; reload the record",409);
   const out=urunkCrmResponse(null,303,"text/plain; charset=utf-8");out.headers.set("Location",URUNK_FOLLOW_BASE+"?filter="+filter+"&page="+page);return out;
  }
  const where={all:"1=1",overdue:"next_date<?",today:"next_date=?",upcoming:"next_date>?",quotes:"quote_due IS NOT NULL AND quote_due<=?"}[filter];
  const args=filter==="all"?[]:[today];
  const [rows,counts,pipeline]=await Promise.all([
   db.prepare(URUNK_FOLLOW_CTE_V505+"SELECT id,revision,name,business,lang,service,stage,email,phone,score,follow_up,last_follow_up_at,due_date,next_date,quote_status,quote_until,quote_due,created_at FROM queue WHERE "+where+" ORDER BY next_date ASC,score DESC,id ASC LIMIT 26 OFFSET ?").bind(...args,page*25).all(),
   db.prepare(URUNK_FOLLOW_CTE_V505+"SELECT COUNT(*) AS open,SUM(next_date<?) AS overdue,SUM(next_date=?) AS today,SUM(next_date>?) AS upcoming,SUM(quote_due IS NOT NULL AND quote_due<=?) AS quotes FROM queue").bind(today,today,today,today).first(),
   db.prepare("SELECT stage,COUNT(*) AS n,COALESCE(SUM(value_minor),0) AS value_minor FROM crm_leads GROUP BY stage").all()
  ]);
  if(!rows.success||!counts||!pipeline.success)return fail("Follow-up unavailable",503);
  const leads=rows.results.slice(0,25),csrf=await urunkCrmCsrf(request),e=urunkGrowthEscape;
  const history=leads.length?await db.batch(leads.map(r=>db.prepare("SELECT occurred_at,action,previous_stage,next_stage FROM crm_history WHERE lead_id=? ORDER BY id DESC LIMIT 8").bind(r.id))):[];
  if(history.some(x=>!x.success))return fail("History unavailable",503);
  const labels={all:"Tous les ouverts",overdue:"En retard",today:"Aujourd’hui",upcoming:"À venir",quotes:"Devis à relancer"};
  const link=p=>URUNK_FOLLOW_BASE+"?filter="+filter+"&page="+p;
  const card=(name,n)=>'<div class="metric"><small>'+e(name)+'</small><strong>'+Number(n||0)+'</strong></div>';
  const fmt=n=>new Intl.NumberFormat("fr-MA",{maximumFractionDigits:2}).format(Number(n||0)/100)+" MAD";
  const stageNames={new:"Nouveau",contacted:"Contacté",qualified:"Qualifié",proposal:"Proposition",won:"Gagné",lost:"Perdu"};
  const pipelineCards=Object.keys(stageNames).map(s=>{const r=pipeline.results.find(x=>x.stage===s);return '<div class="metric"><small>'+e(stageNames[s])+'</small><strong>'+Number(r?.n||0)+'</strong><small>'+e(fmt(r?.value_minor))+' déclarés</small></div>'}).join("");
  const content=leads.map((r,i)=>{
   const draft=urunkFollowDraftV505(r),recommended=urunkFollowAddV505(today,urunkFollowDelayV505(r.score)),planned=r.follow_up>=today?r.follow_up:recommended;
   const events=(history[i]?.results||[]).map(x=>'<li>'+e(x.occurred_at)+' · '+e(x.action)+(x.previous_stage&&x.next_stage?' · '+e(x.previous_stage)+' → '+e(x.next_stage):'')+'</li>').join("");
   return '<article><h3>'+e(r.business||r.name)+'</h3><p>'+e(r.service)+' · '+e(stageNames[r.stage]||r.stage)+' · '+r.score+'/100</p><p><strong>Prochaine action : '+e(r.next_date||"—")+'</strong> · '+(r.next_date<today?"En retard":r.next_date===today?"Aujourd’hui":"À venir")+' · '+(r.quote_due&&r.quote_due===r.next_date?"Rappel de devis":r.follow_up?"Date choisie par le propriétaire":"Échéance suggérée automatiquement")+'</p>'+(r.quote_due?'<p>Devis émis : validité '+e(r.quote_until)+' · rappel à partir du '+e(r.quote_due)+'</p>':'')+'<p>Dernier contact déclaré : '+e(r.last_follow_up_at||"Non enregistré")+'</p><p>Contact : '+e([r.email,r.phone].filter(Boolean).join(" · ")||"—")+'</p><details><summary>Brouillon de message '+e(r.lang.toUpperCase())+' — aucun envoi automatique</summary><p><strong>'+e(draft.subject)+'</strong></p><textarea rows="8" readonly aria-label="Brouillon">'+e(draft.body)+'</textarea></details><form method="post" action="'+e(link(page))+'"><input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="id" value="'+e(r.id)+'"><input type="hidden" name="revision" value="'+r.revision+'"><label>Prochaine relance<input type="date" name="date" min="'+today+'" max="'+urunkFollowAddV505(today,730)+'" value="'+e(planned)+'" required></label><button name="action" value="schedule" type="submit">Planifier</button><label><input type="checkbox" name="confirmed" value="yes"> Je confirme avoir effectué le contact moi-même.</label><button name="action" value="record" type="submit">Enregistrer le contact effectué</button></form><details><summary>Historique récent</summary>'+(events?'<ul>'+events+'</ul>':'<p>Aucun événement.</p>')+'</details><p><a href="/private/growth/crm?month='+e(r.created_at.slice(0,7))+'#lead-'+e(r.id)+'">CRM</a> · <a href="/private/growth/crm/sales?lead='+e(r.id)+'">Devis</a></p></article>';
  }).join("");
  const body='<nav><a href="/private/growth/crm">CRM</a> · <a href="/private/growth/crm/qualification">Qualification</a> · <a href="/private/growth/crm/sales">Devis</a> · <a href="/private/growth/crm/revenue">Revenus</a></nav><section><h2>Relances prioritaires · '+e(today)+'</h2><p>Échéances suggérées : 1 jour pour un score ≥ 80, 3 jours pour 55–79, 7 jours sinon. Les dates manuelles priment sur ces suggestions ; les devis émis sont signalés 3 jours avant leur expiration. Une relance de devis déclarée après le seuil clôt le rappel, sauf nouvelle modification du devis. Les dates de référence automatiques proviennent des horodatages UTC ; la date du jour est celle du Maroc. Les dossiers gagnés ou perdus sont exclus. Aucun message n’est envoyé automatiquement.</p><div class="grid">'+card("Ouverts",counts.open)+card("En retard",counts.overdue)+card("Aujourd’hui",counts.today)+card("À venir",counts.upcoming)+card("Devis à relancer",counts.quotes)+'</div></section><section><h2>Pipeline commercial · tous les dossiers</h2><div class="grid">'+pipelineCards+'</div><p class="muted">Montants déclarés, non encaissés vérifiés.</p></section><form method="get" action="'+URUNK_FOLLOW_BASE+'"><label>Filtrer<select name="filter">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'"'+(k===filter?' selected':'')+'>'+e(v)+'</option>').join("")+'</select></label><button>Afficher</button></form>'+ (content||'<p>Aucune relance pour ce filtre.</p>')+'<nav>'+(page>0?'<a href="'+e(link(page-1))+'">Précédent</a> · ':'')+'Page '+(page+1)+(rows.results.length>25?' · <a href="'+e(link(page+1))+'">Suivant</a>':'')+'</nav>';
  const out=urunkCrmResponse(urunkSalesHtml("Relances & pipeline",body),200,"text/html; charset=utf-8",request.method);out.headers.set("X-Urunk-Release","v5.0.5");return out;
 }catch{console.error(JSON.stringify({code:"FOLLOWUP_ROUTE_FAILED"}));return fail("Follow-up unavailable",503)}
}


// URUNK V4.9: read-only acquisition and declared revenue intelligence.
// Integrate before the generic /private/growth/crm router. Existing V4.8 helpers required.
const URUNK_REVENUE_BASE="/private/growth/crm/revenue";
const URUNK_REVENUE_SQL={
 totals:"SELECT COUNT(*) AS leads, COALESCE(SUM(stage IN ('qualified','proposal','won')),0) AS qualified_now, COALESCE(SUM(stage='won'),0) AS won, COALESCE(SUM(stage='lost'),0) AS lost, COALESCE(SUM(CASE WHEN stage='won' THEN value_minor ELSE 0 END),0) AS won_minor, COALESCE(SUM(CASE WHEN stage NOT IN ('won','lost') THEN value_minor ELSE 0 END),0) AS pipeline_minor, COALESCE(SUM(analytics_consent),0) AS consented FROM crm_leads WHERE created_at>=? AND created_at<?",
 quotes:"SELECT COUNT(*) AS quotes, COALESCE(SUM(q.status='accepted'),0) AS accepted, COALESCE(SUM(CASE WHEN q.status='accepted' THEN q.amount_minor ELSE 0 END),0) AS accepted_minor FROM crm_quotes q JOIN crm_leads l ON l.id=q.lead_id WHERE l.created_at>=? AND l.created_at<?",
 groups:"SELECT CASE WHEN analytics_consent=0 THEN 'Sans consentement analytique' WHEN TRIM(utm_source)<>'' THEN LOWER(SUBSTR(TRIM(utm_source),1,100)) WHEN TRIM(referrer_host)<>'' THEN LOWER(SUBSTR(TRIM(referrer_host),1,100)) ELSE 'Source non attribuée' END AS label, COUNT(*) AS leads, SUM(stage IN ('qualified','proposal','won')) AS qualified, SUM(stage='won') AS won, SUM(CASE WHEN stage='won' THEN value_minor ELSE 0 END) AS won_minor FROM crm_leads WHERE created_at>=? AND created_at<? GROUP BY 1 ORDER BY leads DESC, label LIMIT 30",
 services:"SELECT SUBSTR(service,1,120) AS label, COUNT(*) AS leads, SUM(stage IN ('qualified','proposal','won')) AS qualified, SUM(stage='won') AS won, SUM(CASE WHEN stage='won' THEN value_minor ELSE 0 END) AS won_minor FROM crm_leads WHERE created_at>=? AND created_at<? GROUP BY 1 ORDER BY leads DESC, label LIMIT 30",
 pages:"SELECT CASE WHEN analytics_consent=0 THEN 'Sans consentement analytique' ELSE COALESCE(NULLIF(landing_page,''),'Page non attribuée') END AS label, COUNT(*) AS leads, SUM(stage IN ('qualified','proposal','won')) AS qualified, SUM(stage='won') AS won, SUM(CASE WHEN stage='won' THEN value_minor ELSE 0 END) AS won_minor FROM crm_leads WHERE created_at>=? AND created_at<? GROUP BY 1 ORDER BY leads DESC, label LIMIT 30",
 monthly:"SELECT SUBSTR(created_at,1,7) AS month, COUNT(*) AS leads, SUM(stage IN ('qualified','proposal','won')) AS qualified, SUM(stage='won') AS won, SUM(CASE WHEN stage='won' THEN value_minor ELSE 0 END) AS won_minor FROM crm_leads WHERE created_at>=? AND created_at<? GROUP BY 1 ORDER BY 1 DESC",
 activity:"SELECT COUNT(*) AS due FROM crm_leads WHERE stage NOT IN ('won','lost') AND follow_up<>'' AND follow_up<=?",
};
function urunkRevenuePeriod(raw,now=new Date()){
 const current=now.toISOString().slice(0,7);
 const endMonth=/^20[2-9]\d-(0[1-9]|1[0-2])$/.test(raw||"")&&raw>= "2026-01"&&raw<=current?raw:current;
 const y=Number(endMonth.slice(0,4)),m=Number(endMonth.slice(5,7))-1;
 const iso=(offset)=>new Date(Date.UTC(y,m+offset,1)).toISOString();
 return {month:endMonth,current,start:iso(0),end:iso(1),yearStart:iso(-11)};
}
function urunkRevenueRender(period,t,q,groups,services,pages,monthly,activity){
 const e=urunkGrowthEscape,fmt=n=>new Intl.NumberFormat("fr-MA",{maximumFractionDigits:2}).format(Number(n)||0),money=n=>fmt((Number(n)||0)/100)+" MAD",pct=(n,d)=>d?fmt(100*n/d)+" %":"—";
 const metric=(label,value,sub)=>'<div class="metric"><span class="muted">'+e(label)+'</span><strong>'+e(value)+'</strong><small>'+e(sub)+'</small></div>';
 const table=(headers,rows)=>rows.length?'<div class="table"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+e(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+e(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':'<p class="muted">Aucune donnée enregistrée sur cette période.</p>';
 const groupTable=rows=>table(["Segment","Prospects","Qualifiés / proposition / gagnés","Gagnés","Valeur gagnée déclarée"],rows.map(r=>[r.label,fmt(r.leads),fmt(r.qualified),fmt(r.won),money(r.won_minor)]));
 const nav='<nav aria-label="Pilotage"><a href="/private/growth">Analytics</a> · <a href="/private/growth/crm">CRM</a> · <a href="/private/growth/crm/sales">Devis et relances</a></nav>';
 const next=!t.leads?'Collecter les premières demandes entrantes et vérifier leur enregistrement dans le CRM. Aucun canal ne peut être évalué sans données.':activity.due?'Traiter les relances échues dans Sales Operations avant d’augmenter les dépenses d’acquisition.':!t.qualified_now?'Qualifier les demandes reçues et documenter leurs besoins avant de proposer un devis.':!t.won?'Examiner les opportunités qualifiées et les propositions ouvertes ; consigner les motifs de perte.':'Comparer les cohortes, vérifier les paiements dans la comptabilité et privilégier les services dont la conversion est confirmée.';
 const body=nav+'<p class="muted">V4.9 · Cohorte de création des prospects (UTC), état actuel du CRM. Les données historiques peuvent évoluer lorsque les opportunités progressent.</p><section><h2>Période analysée</h2><form method="get" action="'+URUNK_REVENUE_BASE+'"><label>Mois<input type="month" name="month" value="'+e(period.month)+'" min="2026-01" max="'+e(period.current)+'" required></label><button type="submit">Afficher</button></form></section><div class="grid">'+metric("Prospects",fmt(t.leads),"Demandes enregistrées")+metric("Qualifiés ou avancés",fmt(t.qualified_now),"État actuel")+metric("Opportunités gagnées",fmt(t.won),"État déclaré")+metric("Taux de conclusion",pct(t.won,t.won+t.lost),"Gagnées / clôturées")+metric("Valeur gagnée",money(t.won_minor),"Déclarée, pas encaissée")+metric("Pipeline ouvert",money(t.pipeline_minor),"Valeur potentielle déclarée")+metric("Devis acceptés",fmt(q.accepted),"État déclaré")+metric("Encaissements","Non mesurés","Aucune source comptable")+'</div><section><h2>Action commerciale prioritaire</h2><p class="notice">'+e(next)+'</p><p>Relances échues, tous mois : '+e(fmt(activity.due))+' · <a href="/private/growth/crm/sales">Ouvrir le pilotage commercial</a></p></section><section><h2>Acquisition par source</h2><p>Attribution consentie : '+e(pct(t.consented,t.leads))+'. Les données sans consentement ou non attribuées sont séparées. 30 segments maximum.</p>'+groupTable(groups)+'</section><section><h2>Performance par service</h2>'+groupTable(services)+'</section><section><h2>Pages de destination</h2>'+groupTable(pages)+'</section><section><h2>Cohortes sur 12 mois</h2>'+table(["Mois de création","Prospects","Qualifiés / avancés","Gagnés","Valeur gagnée déclarée"],monthly.map(r=>[r.month,fmt(r.leads),fmt(r.qualified),fmt(r.won),money(r.won_minor)]))+'</section><section><h2>Intégrité financière</h2><p>Devis acceptés (cohorte) : '+e(money(q.accepted_minor))+'. Ne pas additionner aux valeurs gagnées : les mêmes opportunités peuvent être présentes dans les deux indicateurs. Les recettes encaissées, coûts publicitaires, CAC, ROAS et marge ne sont pas mesurés. Aucun montant estimé n’est présenté comme un paiement.</p></section>';
 return urunkSalesHtml("Acquisition & revenus",body);
}
async function urunkRevenueRoute(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return fail("Authentication required",403);
 if(!env.CRM_DB)return fail("Revenue unavailable",503);
 try{
  const db=env.CRM_DB,p=urunkRevenuePeriod(url.searchParams.get("month"));
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Casablanca",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const queries=Object.entries(URUNK_REVENUE_SQL).map(([k,sql])=>db.prepare(sql).bind(...(k==="activity"?[today]:k==="monthly"?[p.yearStart,p.end]:[p.start,p.end])));
  const results=await db.batch(queries);
  if(results.length!==7||!results.every(x=>x.success&&Array.isArray(x.results)))return fail("Revenue unavailable",503);
  const [t,q,g,s,l,m,a]=results.map(x=>x.results);
  if(!t[0]||!q[0]||!a[0])return fail("Revenue unavailable",503);
  const response=urunkCrmResponse(urunkRevenueRender(p,t[0],q[0],g,s,l,m,a[0]),200,"text/html; charset=utf-8",request.method);
  response.headers.set("X-Urunk-Release","v4.9");
  return response;
 }catch{console.error(JSON.stringify({code:"REVENUE_ROUTE_FAILED"}));return fail("Revenue unavailable",503);}
}


// V5.0.6 private manual ledger. No payment provider or bank details.
const URUNK_BILL_BASE="/private/growth/crm/contracts";
const URUNK_BILL_OFFERS={"seo-growth":"SEO Growth","ads-performance":"Ads Performance","growth-partner":"Growth Partner",maintenance:"Maintenance",custom:"Sur mesure"};
const URUNK_BILL_STATES=["draft","active","paused","ended"];
function urunkBillMoneyV506(v){if(typeof v!=="string"||!/^\d{1,10}(\.\d{1,2})?$/.test(v))return null;const [a,b=""]=v.split(".");const n=Number(a)*100+Number(b.padEnd(2,"0"));return Number.isSafeInteger(n)&&n>0&&n<=100000000000?n:null}
function urunkBillDateV506(v){return !!v&&urunkSalesDate(v)}
function urunkBillTextV506(v,max){return typeof v==="string"&&v.trim().length<=max&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():null}
function urunkBillIdV506(v){return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)}
const URUNK_BILL_METRICS_V506="SELECT (SELECT COUNT(*) FROM crm_clients_v506) AS clients,(SELECT COUNT(*) FROM crm_contracts_v506 WHERE status='active' AND start_date<=?1) AS active,(SELECT COUNT(DISTINCT client_id) FROM crm_contracts_v506 WHERE status='active' AND start_date<=?1) AS active_clients,(SELECT COALESCE(SUM(monthly_minor),0) FROM crm_contracts_v506 WHERE status='active' AND start_date<=?1) AS mrr,(SELECT COUNT(*) FROM crm_contracts_v506 WHERE status='active' AND start_date<=?1 AND renewal_date<>'' AND renewal_date<=?2) AS renewals,(SELECT COUNT(*) FROM crm_contracts_v506 WHERE status='ended') AS ended,(SELECT COALESCE(SUM(amount_minor),0) FROM crm_invoices_v506 WHERE substr(issue_date,1,7)=?3) AS invoiced,(SELECT COALESCE(SUM(amount_minor),0) FROM crm_payments_v506 WHERE substr(received_date,1,7)=?3) AS collected,(SELECT COALESCE(SUM(i.amount_minor-COALESCE(p.paid,0)),0) FROM crm_invoices_v506 i LEFT JOIN (SELECT invoice_id,SUM(amount_minor) AS paid FROM crm_payments_v506 GROUP BY invoice_id) p ON p.invoice_id=i.id) AS outstanding,(SELECT COALESCE(SUM(i.amount_minor-COALESCE(p.paid,0)),0) FROM crm_invoices_v506 i LEFT JOIN (SELECT invoice_id,SUM(amount_minor) AS paid FROM crm_payments_v506 GROUP BY invoice_id) p ON p.invoice_id=i.id WHERE i.due_date<?1) AS overdue";
async function urunkBillRouteV506(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD","POST"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return urunkAccessRecoveryV491(request);
 if(!env.CRM_DB)return fail("CRM unavailable",503);
 const db=env.CRM_DB,today=urunkFollowTodayV505(),month=today.slice(0,7),renew=urunkFollowAddV505(today,30);
 const raw=Number(url.searchParams.get("page")||0),page=Number.isSafeInteger(raw)?Math.min(10000,Math.max(0,raw)):0;
 const client=url.searchParams.get("client")||"";
 if(client&&!urunkBillIdV506(client))return fail("Invalid client",400);
 try{
  if(request.method==="POST"){
   if(request.headers.get("Origin")!=="https://urunk.com"||request.headers.get("Sec-Fetch-Site")==="cross-site")return fail("Forbidden origin",403);
   if(!(request.headers.get("Content-Type")||"").startsWith("application/x-www-form-urlencoded"))return fail("Unsupported content type",415);
   const b=await readBoundedBody(request,8192);if(!b.ok)return fail("Payload too large",413);
   const f=new URLSearchParams(b.text);if(f.get("csrf")!==await urunkCrmCsrf(request))return fail("Invalid CSRF",403);
   const action=f.get("action"),now=new Date().toISOString(),id=crypto.randomUUID();let result,returnClient=client;
   if(action==="client"){
    const name=urunkBillTextV506(f.get("name"),160),lead=f.get("lead")||"";
    if(!name||name.length<2||(lead&&!urunkBillIdV506(lead)))return fail("Invalid client fields",400);
    result=await db.prepare("INSERT INTO crm_clients_v506(id,name,lead_id,created_at) SELECT ?,?,?,? WHERE ?='' OR EXISTS(SELECT 1 FROM crm_leads WHERE id=? AND stage='won') ON CONFLICT DO NOTHING RETURNING id").bind(id,name,lead||null,now,lead,lead).first();returnClient=id;
   }else if(action==="contract"){
    const c=f.get("client"),offer=f.get("offer"),ref=urunkBillTextV506(f.get("signed_ref")||"",120),status=f.get("status"),amount=urunkBillMoneyV506(f.get("monthly")),start=f.get("start"),renewal=f.get("renewal")||"";
    if(!urunkBillIdV506(c)||!Object.hasOwn(URUNK_BILL_OFFERS,offer)||ref===null||!["draft","active"].includes(status)||(status==="active"&&!ref)||!amount||!urunkBillDateV506(start)||(renewal&&(!urunkBillDateV506(renewal)||renewal<start)))return fail("Invalid contract fields",400);
    result=await db.prepare("INSERT INTO crm_contracts_v506(id,client_id,offer,signed_ref,status,monthly_minor,start_date,renewal_date,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM crm_clients_v506 WHERE id=?) ON CONFLICT DO NOTHING RETURNING id").bind(id,c,offer,ref,status,amount,start,renewal,now,now,c).first();returnClient=c;
   }else if(action==="contract_update"){
    const c=f.get("client"),contract=f.get("id"),rev=f.get("revision"),status=f.get("status"),ref=urunkBillTextV506(f.get("signed_ref")||"",120),renewal=f.get("renewal")||"",end=f.get("end")||"";
    if(!urunkBillIdV506(c)||!urunkBillIdV506(contract)||!/^\d{1,12}$/.test(rev||"")||!URUNK_BILL_STATES.includes(status)||ref===null||(status!=="draft"&&!ref)||(renewal&&!urunkBillDateV506(renewal))||(status==="ended"?(!urunkBillDateV506(end)||end>today):!!end))return fail("Invalid contract status or date",400);
    result=await db.prepare("UPDATE crm_contracts_v506 SET status=?,signed_ref=?,renewal_date=?,end_date=?,revision=revision+1,updated_at=? WHERE id=? AND client_id=? AND revision=? AND status<>'ended' AND (status='draft' OR ?<>'draft') AND (?='' OR ?>=start_date) AND (?='' OR ?>=start_date) RETURNING id").bind(status,ref,renewal,end,now,contract,c,Number(rev),status,renewal,renewal,end,end).first();returnClient=c;
   }else if(action==="invoice"){
    const c=f.get("client"),contract=f.get("contract")||"",ref=urunkBillTextV506(f.get("ref"),120),amount=urunkBillMoneyV506(f.get("amount")),issue=f.get("issue"),due=f.get("due");
    if(!urunkBillIdV506(c)||(contract&&!urunkBillIdV506(contract))||!ref||!amount||!urunkBillDateV506(issue)||issue>today||!urunkBillDateV506(due)||due<issue)return fail("Invalid invoice fields",400);
    result=await db.prepare("INSERT INTO crm_invoices_v506(id,client_id,contract_id,invoice_ref,amount_minor,issue_date,due_date,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM crm_clients_v506 WHERE id=?) AND (?='' OR EXISTS(SELECT 1 FROM crm_contracts_v506 WHERE id=? AND client_id=? AND status<>'draft')) ON CONFLICT DO NOTHING RETURNING id").bind(id,c,contract||null,ref,amount,issue,due,now,c,contract,contract,c).first();returnClient=c;
   }else if(action==="payment"){
    const c=f.get("client"),invoice=f.get("invoice"),ref=urunkBillTextV506(f.get("ref"),120),amount=urunkBillMoneyV506(f.get("amount")),date=f.get("received");
    if(!urunkBillIdV506(c)||!urunkBillIdV506(invoice)||!ref||!amount||!urunkBillDateV506(date)||date>today||f.get("confirmed")!=="yes")return fail("Invalid or unconfirmed payment",400);
    result=await db.prepare("INSERT INTO crm_payments_v506(id,invoice_id,payment_ref,amount_minor,received_date,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM crm_invoices_v506 i WHERE i.id=? AND i.client_id=? AND i.issue_date<=? AND i.amount_minor>=?+COALESCE((SELECT SUM(amount_minor) FROM crm_payments_v506 WHERE invoice_id=i.id),0)) ON CONFLICT DO NOTHING RETURNING id").bind(id,invoice,ref,amount,date,now,invoice,c,date,amount).first();returnClient=c;
   }else return fail("Invalid action",400);
   if(!result?.id)return fail("Conflict or invalid reference; reload the register",409);
   const out=urunkCrmResponse(null,303,"text/plain; charset=utf-8");out.headers.set("Location",URUNK_BILL_BASE+(returnClient?"?client="+returnClient:""));return out;
  }
  const [metrics,clients,won]=await Promise.all([db.prepare(URUNK_BILL_METRICS_V506).bind(today,renew,month).first(),db.prepare("SELECT id,name,lead_id FROM crm_clients_v506 ORDER BY name,id LIMIT 26 OFFSET ?").bind(page*25).all(),db.prepare("SELECT id,business,name FROM crm_leads WHERE stage='won' AND NOT EXISTS(SELECT 1 FROM crm_clients_v506 c WHERE c.lead_id=crm_leads.id) ORDER BY created_at DESC LIMIT 50").all()]);
  if(!metrics||!clients.success||!won.success)return fail("Register unavailable",503);
  const e=urunkGrowthEscape,csrf=await urunkCrmCsrf(request),money=n=>new Intl.NumberFormat("fr-MA",{maximumFractionDigits:2}).format(Number(n||0)/100)+" MAD";
  const hidden=(action,c="")=>'<input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="action" value="'+action+'">'+(c?'<input type="hidden" name="client" value="'+e(c)+'">':'');
  const input=(label,name,type="text",value="",attrs="")=>'<label>'+e(label)+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'" '+attrs+'></label>';
  const date=(label,name,value="",required=false)=>input(label,name,"date",value,required?"required":"");
  const amount=(label,name)=>input(label,name,"number","","min=\"0.01\" max=\"1000000000\" step=\"0.01\" required");
  const opt=(value,label,selected="")=>'<option value="'+e(value)+'"'+(value===selected?' selected':'')+'>'+e(label)+'</option>';
  const select=(label,name,options)=>'<label>'+e(label)+'<select name="'+name+'">'+options+'</select></label>';
  const form=(inner)=>'<form method="post" action="'+URUNK_BILL_BASE+(client?"?client="+e(client):"")+'">'+inner+'</form>';
  const button=t=>'<button type="submit">'+e(t)+'</button>';
  const metric=(label,value)=>'<div class="metric"><small>'+e(label)+'</small><strong>'+e(value)+'</strong></div>';
  const cards=metric("Clients enregistrés",metrics.clients)+metric("Clients actifs",metrics.active_clients)+metric("Contrats actifs",metrics.active)+metric("MRR contractuel HT",money(metrics.mrr))+metric("ARR annualisé HT",money(Number(metrics.mrr)*12))+metric("Facturé ce mois",money(metrics.invoiced))+metric("Encaissements déclarés ce mois",money(metrics.collected))+metric("Reste à encaisser",money(metrics.outstanding))+metric("Impayés échus",money(metrics.overdue))+metric("Renouvellements à échéance ≤ 30 j",metrics.renewals)+metric("Contrats terminés (cumul)",metrics.ended);
  const createClient=form(hidden("client")+input("Raison sociale","name","text","","required minlength=\"2\" maxlength=\"160\"")+select("Prospect gagné associé (facultatif)","lead",opt("","Aucun")+won.results.map(r=>opt(r.id,r.business||r.name)).join(""))+button("Créer le compte client"));
  let detail="";
  if(client){
   const [c,contracts,invoices,payments]=await Promise.all([db.prepare("SELECT id,name FROM crm_clients_v506 WHERE id=?").bind(client).first(),db.prepare("SELECT * FROM crm_contracts_v506 WHERE client_id=? ORDER BY created_at DESC LIMIT 100").bind(client).all(),db.prepare("SELECT i.*,COALESCE((SELECT SUM(amount_minor) FROM crm_payments_v506 WHERE invoice_id=i.id),0) AS paid FROM crm_invoices_v506 i WHERE i.client_id=? ORDER BY issue_date DESC,id DESC LIMIT 100").bind(client).all(),db.prepare("SELECT p.*,i.invoice_ref FROM crm_payments_v506 p JOIN crm_invoices_v506 i ON i.id=p.invoice_id WHERE i.client_id=? ORDER BY received_date DESC,p.id DESC LIMIT 100").bind(client).all()]);
   if(!c)return fail("Client not found",404);if(!contracts.success||!invoices.success||!payments.success)return fail("Client register unavailable",503);
   const contractForm=form(hidden("contract",client)+select("Offre","offer",Object.entries(URUNK_BILL_OFFERS).map(([k,v])=>opt(k,v)).join(""))+input("Référence du contrat signé (requise si actif)","signed_ref","text","","maxlength=\"120\"")+select("Statut","status",opt("draft","Brouillon")+opt("active","Actif signé"))+amount("Honoraires mensuels HT (MAD), hors média","monthly")+date("Début","start",today,true)+date("Renouvellement","renewal")+button("Créer le contrat"));
   const stateLabels={draft:"Brouillon",active:"Actif",paused:"Suspendu",ended:"Terminé"};
   const contractRows=contracts.results.map(r=>'<article><h3>'+e(URUNK_BILL_OFFERS[r.offer])+' · '+e(stateLabels[r.status])+'</h3><p>'+e(money(r.monthly_minor))+'/mois HT · Début '+e(r.start_date)+' · Fin '+e(r.end_date||"—")+'</p>'+(r.status==="ended"?'':form(hidden("contract_update",client)+'<input type="hidden" name="id" value="'+e(r.id)+'"><input type="hidden" name="revision" value="'+r.revision+'">'+select("Statut","status",URUNK_BILL_STATES.filter(s=>r.status==="draft"||s!=="draft").map(s=>opt(s,stateLabels[s],r.status)).join(""))+input("Référence signée","signed_ref","text",r.signed_ref,"maxlength=\"120\"")+date("Renouvellement","renewal",r.renewal_date)+date("Date de fin (si terminé)","end")+button("Enregistrer")) )+'</article>').join("");
   const invoiceForm=form(hidden("invoice",client)+input("Référence de facture existante","ref","text","","required maxlength=\"120\"")+select("Contrat associé (facultatif)","contract",opt("","Projet ponctuel")+contracts.results.filter(r=>r.status!=="draft").map(r=>opt(r.id,URUNK_BILL_OFFERS[r.offer]+" · "+r.signed_ref)).join(""))+amount("Total facture à payer (MAD, taxes incluses si applicables)","amount")+date("Émission","issue",today,true)+date("Échéance","due",today,true)+button("Enregistrer la facture"));
   const invoiceRows=invoices.results.map(r=>'<article><h3>'+e(r.invoice_ref)+'</h3><p>'+e(money(r.amount_minor))+' · Encaissé '+e(money(r.paid))+' · Solde '+e(money(r.amount_minor-r.paid))+'</p><p>Émise '+e(r.issue_date)+' · Échéance '+e(r.due_date)+' · '+(r.paid===r.amount_minor?"Soldée":r.due_date<today?"Échue":"Ouverte")+'</p>'+(r.paid<r.amount_minor?form(hidden("payment",client)+'<input type="hidden" name="invoice" value="'+e(r.id)+'">'+input("Référence interne de rapprochement (sans coordonnées bancaires)","ref","text","","required maxlength=\"120\"")+amount("Montant reçu (MAD)","amount")+date("Date d’encaissement","received",today,true)+'<label><input type="checkbox" name="confirmed" value="yes" required> Je confirme le paiement reçu et rapproché.</label>'+button("Enregistrer le paiement")):"")+'</article>').join("");
   const paymentRows=payments.results.map(r=>'<li>'+e(r.received_date)+' · '+e(r.invoice_ref)+' · '+e(r.payment_ref)+' · '+e(money(r.amount_minor))+'</li>').join("");
   detail='<section><h2>'+e(c.name)+'</h2><h3>Nouveau contrat</h3>'+contractForm+'<h3>Contrats (100 derniers)</h3>'+(contractRows||'<p>Aucun contrat.</p>')+'<h3>Nouvelle facture</h3>'+invoiceForm+'<h3>Factures (100 dernières)</h3>'+(invoiceRows||'<p>Aucune facture.</p>')+'<h3>Paiements (100 derniers)</h3>'+(paymentRows?'<ul>'+paymentRows+'</ul>':'<p>Aucun paiement.</p>')+'</section>';
  }
  const body='<nav><a href="/private/growth/crm">CRM</a> · <a href="/private/growth/crm/follow-up">Relances</a> · <a href="/private/growth/crm/revenue">Revenus</a></nav><section><h2>Registre commercial · '+e(month)+'</h2><p>MRR : honoraires mensuels HT des contrats actifs signés ayant débuté, hors dépenses publicitaires, taxes et projets ponctuels. ARR = 12 × MRR, non une prévision. Factures et paiements : montants saisis et rapprochés par le propriétaire, pas de vérification bancaire automatique. Les factures sont des références de documents existants, non des factures fiscales générées ici.</p><div class="grid">'+cards+'</div><p>Les renouvellements incluent les dates dépassées ; taux de rétention non calculé faute d’historique de cohortes. Aucun débit automatique.</p></section><section><h2>Créer un client</h2>'+createClient+'<h2>Clients</h2>'+(clients.results.length?'<ul>'+clients.results.slice(0,25).map(r=>'<li><a href="'+URUNK_BILL_BASE+'?client='+e(r.id)+'">'+e(r.name)+'</a></li>').join("")+'</ul>':'<p>Aucun client enregistré.</p>')+'<nav>'+(page>0?'<a href="'+URUNK_BILL_BASE+'?page='+(page-1)+'">Précédent</a> · ':'')+'Page '+(page+1)+(clients.results.length>25?' · <a href="'+URUNK_BILL_BASE+'?page='+(page+1)+'">Suivant</a>':'')+'</nav></section>'+detail+'<p class="muted">Les factures et paiements enregistrés ne sont pas modifiables dans cette version. En cas d’erreur, suspendre les nouvelles saisies concernées et faire vérifier le registre avant correction. Ne pas saisir de données bancaires ou de carte.</p>';
  const out=urunkCrmResponse(urunkSalesHtml("Contrats & encaissements",body),200,"text/html; charset=utf-8",request.method);out.headers.set("X-Urunk-Release","v5.0.6");return out;
 }catch{console.error(JSON.stringify({code:"CONTRACT_LEDGER_FAILED"}));return fail("Register unavailable",503)}
}


// V5.0.7 — private management accounting; no bank access or payment execution.
const URUNK_BI_BASE="/private/growth/crm/intelligence";
const URUNK_BI_CHANNELS={organic:"SEO organique",paid_search:"Search payant",paid_social:"Social payant",referral:"Recommandation",direct:"Direct",other:"Autre",unknown:"Inconnu"};
const URUNK_BI_CATS={acquisition:"Acquisition",delivery:"Production / livraison",overhead:"Frais généraux"};
const URUNK_BI_SQL="WITH inv AS (SELECT i.*,n.net_minor FROM crm_invoices_v506 i LEFT JOIN crm_invoice_net_v507 n ON n.invoice_id=i.id WHERE substr(i.issue_date,1,7)=?1), costs AS (SELECT * FROM crm_costs_v507 WHERE substr(incurred_date,1,7)=?1) SELECT (SELECT COUNT(*) FROM inv) AS invoice_count,(SELECT COUNT(net_minor) FROM inv) AS net_count,(SELECT COALESCE(SUM(net_minor),0) FROM inv) AS net,(SELECT COALESCE(SUM(amount_minor),0) FROM inv) AS billed_gross,(SELECT COALESCE(SUM(net_minor),0) FROM costs WHERE category='acquisition') AS acquisition,(SELECT COALESCE(SUM(net_minor),0) FROM costs WHERE category='delivery') AS delivery,(SELECT COALESCE(SUM(net_minor),0) FROM costs WHERE category='overhead') AS overhead,(SELECT COUNT(*) FROM crm_acquisitions_v507 WHERE substr(acquired_date,1,7)=?1) AS acquired,(SELECT COALESCE(SUM(amount_minor),0) FROM crm_payments_v506 WHERE substr(received_date,1,7)=?1) AS cash_in,(SELECT COALESCE(SUM(paid_minor),0) FROM crm_costs_v507 WHERE substr(paid_date,1,7)=?1) AS cash_out,(SELECT COALESCE(SUM(net_minor),0) FROM costs WHERE category='delivery' AND client_id IS NULL) AS unallocated";
const URUNK_BI_CHANNEL_SQL="WITH spend AS (SELECT channel,SUM(net_minor) AS spend FROM crm_costs_v507 WHERE category='acquisition' AND substr(incurred_date,1,7)=?1 GROUP BY channel), acquired AS (SELECT channel,COUNT(*) AS clients FROM crm_acquisitions_v507 WHERE substr(acquired_date,1,7)=?1 GROUP BY channel), channels AS (SELECT channel FROM spend UNION SELECT channel FROM acquired) SELECT c.channel,COALESCE(s.spend,0) AS spend,COALESCE(a.clients,0) AS clients FROM channels c LEFT JOIN spend s ON s.channel=c.channel LEFT JOIN acquired a ON a.channel=c.channel ORDER BY spend DESC,c.channel";
const URUNK_BI_CLIENT_SQL="WITH inv AS (SELECT i.client_id,COUNT(*) AS invoices,COUNT(n.net_minor) AS net_count,COALESCE(SUM(n.net_minor),0) AS net FROM crm_invoices_v506 i LEFT JOIN crm_invoice_net_v507 n ON n.invoice_id=i.id WHERE substr(i.issue_date,1,7)=?1 GROUP BY i.client_id), costs AS (SELECT client_id,SUM(net_minor) AS delivery FROM crm_costs_v507 WHERE category='delivery' AND client_id IS NOT NULL AND substr(incurred_date,1,7)=?1 GROUP BY client_id) SELECT c.id,c.name,COALESCE(i.invoices,0) AS invoices,COALESCE(i.net_count,0) AS net_count,COALESCE(i.net,0) AS net,COALESCE(d.delivery,0) AS delivery FROM crm_clients_v506 c LEFT JOIN inv i ON i.client_id=c.id LEFT JOIN costs d ON d.client_id=c.id WHERE i.client_id IS NOT NULL OR d.client_id IS NOT NULL ORDER BY net DESC,c.id LIMIT 100";
function urunkBiValuesV507(m,review){
 const cost=review?.cost_complete===1,acq=review?.acquisition_complete===1,cash=review?.cash_complete===1,netKnown=m.invoice_count===m.net_count;
 const contribution=cost&&netKnown?m.net-m.delivery:null;
 return {contribution,margin:contribution!==null&&m.net>0?100*contribution/m.net:null,operating:contribution!==null?contribution-m.acquisition-m.overhead:null,cac:cost&&acq&&m.acquired>0?m.acquisition/m.acquired:null,cashNet:cash?m.cash_in-m.cash_out:null};
}
function urunkBiMonthV507(value,today){return /^\d{4}-(0[1-9]|1[0-2])$/.test(value||"")&&value>="2020-01"&&value<=today.slice(0,7)?value:today.slice(0,7)}
function urunkBiZeroMoneyV507(v){return typeof v==="string"&&/^0(?:\.0{1,2})?$/.test(v)?0:urunkBillMoneyV506(v)}
async function urunkBiRouteV507(request,env,url){
 const fail=(msg,status)=>urunkCrmResponse(msg,status,"text/plain; charset=utf-8",request.method);
 if(url.hostname!=="urunk.com")return fail("Not found",404);
 if(!["GET","HEAD","POST"].includes(request.method))return fail("Method not allowed",405);
 if(!await urunkGrowthAuthorized(request,env))return urunkAccessRecoveryV491(request);
 if(!env.CRM_DB)return fail("CRM unavailable",503);
 const db=env.CRM_DB,today=urunkFollowTodayV505(),month=urunkBiMonthV507(url.searchParams.get("month"),today);
 try{
  if(request.method==="POST"){
   if(request.headers.get("Origin")!=="https://urunk.com"||request.headers.get("Sec-Fetch-Site")==="cross-site")return fail("Forbidden origin",403);
   if(!(request.headers.get("Content-Type")||"").startsWith("application/x-www-form-urlencoded"))return fail("Unsupported content type",415);
   const b=await readBoundedBody(request,8192);if(!b.ok)return fail("Payload too large",413);
   const f=new URLSearchParams(b.text);if(f.get("csrf")!==await urunkCrmCsrf(request))return fail("Invalid CSRF",403);
   const action=f.get("action"),now=new Date().toISOString();let result;
   if(action==="cost"){
    const ref=urunkBillTextV506(f.get("ref"),120),cat=f.get("category"),channel=f.get("channel")||"",client=f.get("client")||"",date=f.get("incurred"),net=urunkBillMoneyV506(f.get("net")),paidDate=f.get("paid_date")||"",paid=urunkBiZeroMoneyV507(f.get("paid")||"0");
    if(!ref||!Object.hasOwn(URUNK_BI_CATS,cat)||(cat==="acquisition"?!Object.hasOwn(URUNK_BI_CHANNELS,channel):!!channel)||(client&&(!urunkBillIdV506(client)||cat!=="delivery"))||!urunkBillDateV506(date)||date>today||!net||paid===null||(paidDate?(!urunkBillDateV506(paidDate)||paidDate>today||paid===0||f.get("confirmed")!=="yes"):paid!==0))return fail("Invalid cost fields",400);
    result=await db.prepare("INSERT INTO crm_costs_v507(id,ref,category,channel,client_id,incurred_date,net_minor,paid_date,paid_minor,created_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?='' OR EXISTS(SELECT 1 FROM crm_clients_v506 WHERE id=?) ON CONFLICT DO NOTHING RETURNING id").bind(crypto.randomUUID(),ref,cat,channel,client||null,date,net,paidDate,paid,now,client,client).first();
   }else if(action==="net"){
    const id=f.get("invoice"),net=urunkBiZeroMoneyV507(f.get("net"));
    if(!urunkBillIdV506(id)||net===null)return fail("Invalid net amount",400);
    result=await db.prepare("INSERT INTO crm_invoice_net_v507(invoice_id,net_minor,updated_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM crm_invoices_v506 WHERE id=? AND amount_minor>=?) ON CONFLICT(invoice_id) DO UPDATE SET net_minor=excluded.net_minor,updated_at=excluded.updated_at RETURNING invoice_id AS id").bind(id,net,now,id,net).first();
   }else if(action==="acquisition"){
    const id=f.get("client"),date=f.get("acquired"),channel=f.get("channel");
    if(!urunkBillIdV506(id)||!urunkBillDateV506(date)||date>today||!Object.hasOwn(URUNK_BI_CHANNELS,channel))return fail("Invalid acquisition",400);
    result=await db.prepare("INSERT INTO crm_acquisitions_v507(client_id,acquired_date,channel,updated_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM crm_clients_v506 WHERE id=?) ON CONFLICT(client_id) DO UPDATE SET acquired_date=excluded.acquired_date,channel=excluded.channel,updated_at=excluded.updated_at RETURNING client_id AS id").bind(id,date,channel,now,id).first();
   }else if(action==="review"){
    if(f.get("month")!==month)return fail("Invalid review month",400);
    result=await db.prepare("INSERT INTO crm_month_review_v507(month,cost_complete,acquisition_complete,cash_complete,reviewed_at) VALUES(?,?,?,?,?) ON CONFLICT(month) DO UPDATE SET cost_complete=excluded.cost_complete,acquisition_complete=excluded.acquisition_complete,cash_complete=excluded.cash_complete,reviewed_at=excluded.reviewed_at RETURNING month AS id").bind(month,f.get("cost_complete")==="yes"?1:0,f.get("acquisition_complete")==="yes"?1:0,f.get("cash_complete")==="yes"?1:0,now).first();
   }else return fail("Invalid action",400);
   if(!result?.id)return fail("Conflict or invalid reference; reload the register",409);
   const out=urunkCrmResponse(null,303,"text/plain; charset=utf-8");out.headers.set("Location",URUNK_BI_BASE+"?month="+month);return out;
  }
  const [m,review,channels,clientRows,clients,invoices,costs]=await Promise.all([
   db.prepare(URUNK_BI_SQL).bind(month).first(),db.prepare("SELECT * FROM crm_month_review_v507 WHERE month=?").bind(month).first(),
   db.prepare(URUNK_BI_CHANNEL_SQL).bind(month).all(),db.prepare(URUNK_BI_CLIENT_SQL).bind(month).all(),
   db.prepare("SELECT c.id,c.name,a.acquired_date,a.channel FROM crm_clients_v506 c LEFT JOIN crm_acquisitions_v507 a ON a.client_id=c.id ORDER BY c.name,c.id LIMIT 100").all(),
   db.prepare("SELECT i.id,i.invoice_ref,i.amount_minor,n.net_minor FROM crm_invoices_v506 i LEFT JOIN crm_invoice_net_v507 n ON n.invoice_id=i.id WHERE substr(i.issue_date,1,7)=? ORDER BY i.issue_date DESC,i.id LIMIT 100").bind(month).all(),
   db.prepare("SELECT c.*,cl.name AS client_name FROM crm_costs_v507 c LEFT JOIN crm_clients_v506 cl ON cl.id=c.client_id WHERE substr(incurred_date,1,7)=? OR substr(paid_date,1,7)=? ORDER BY incurred_date DESC,id LIMIT 100").bind(month,month).all()
  ]);
  if(!m||[channels,clientRows,clients,invoices,costs].some(x=>!x.success))return fail("BI unavailable",503);
  const v=urunkBiValuesV507(m,review),e=urunkGrowthEscape,csrf=await urunkCrmCsrf(request),money=n=>n===null?"Non calculable":new Intl.NumberFormat("fr-MA",{maximumFractionDigits:2}).format(n/100)+" MAD",pct=n=>n===null?"Non calculable":n.toFixed(1)+" %";
  const opt=(k,t)=>'<option value="'+e(k)+'">'+e(t)+'</option>',select=(l,n,o)=>'<label>'+e(l)+'<select name="'+n+'">'+o+'</select></label>';
  const input=(l,n,t="text",value="",attr="")=>'<label>'+e(l)+'<input name="'+n+'" type="'+t+'" value="'+e(value)+'" '+attr+'></label>';
  const amount=(l,n,zero=false)=>input(l,n,"number","","min=\""+(zero?"0":"0.01")+"\" max=\"1000000000\" step=\"0.01\""+(n==="paid"?"":" required"));
  const form=(action,body)=>'<form method="post" action="'+URUNK_BI_BASE+'?month='+e(month)+'"><input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="action" value="'+action+'">'+body+'<button type="submit">Enregistrer</button></form>';
  const checkbox=(name,label,checked=false)=>'<label><input type="checkbox" name="'+name+'" value="yes"'+(checked?' checked':'')+'> '+e(label)+'</label>';
  const metric=(l,val)=>'<div class="metric"><small>'+e(l)+'</small><strong>'+e(val)+'</strong></div>';
  const cards=metric("Facturé TTC enregistré",money(m.billed_gross))+metric("Facturé HT renseigné",money(m.net))+metric("Coûts acquisition HT",money(m.acquisition))+metric("Coûts directs HT",money(m.delivery))+metric("Frais généraux HT",money(m.overhead))+metric("Marge brute indicative",money(v.contribution))+metric("Taux de marge brute",pct(v.margin))+metric("Contribution après coûts saisis",money(v.operating))+metric("Nouveaux clients déclarés",String(m.acquired))+metric("CAC indicatif",money(v.cac))+metric("Encaissements déclarés",money(m.cash_in))+metric("Décaissements déclarés",money(m.cash_out))+metric("Flux net déclaré",money(v.cashNet));
  const channelRows=channels.results.map(r=>'<tr><td>'+e(URUNK_BI_CHANNELS[r.channel])+'</td><td>'+e(money(r.spend))+'</td><td>'+r.clients+'</td><td>'+e(money(review?.cost_complete===1&&review?.acquisition_complete===1&&r.clients>0&&r.channel!=="unknown"?r.spend/r.clients:null))+'</td></tr>').join("");
  const clientTable=clientRows.results.map(r=>'<tr><td>'+e(r.name)+'</td><td>'+e(money(r.net))+'</td><td>'+e(money(r.delivery))+'</td><td>'+e(money(review?.cost_complete===1&&r.invoices===r.net_count?r.net-r.delivery:null))+'</td></tr>').join("");
  const clientOptions=clients.results.map(r=>opt(r.id,r.name)).join(""),channelOptions=Object.entries(URUNK_BI_CHANNELS).map(([k,t])=>opt(k,t)).join("");
  const costForm=form("cost",input("Référence unique de dépense","ref","text","","required maxlength=\"120\"")+select("Catégorie","category",Object.entries(URUNK_BI_CATS).map(([k,t])=>opt(k,t)).join(""))+select("Canal (uniquement acquisition)","channel",opt("","Aucun")+channelOptions)+select("Client (uniquement coûts directs)","client",opt("","Non affecté")+clientOptions)+input("Date de charge","incurred","date",today,"required")+amount("Montant HT / hors taxe récupérable (MAD)","net")+input("Date de décaissement (facultatif)","paid_date","date")+amount("Montant effectivement payé TTC (facultatif)","paid",true)+checkbox("confirmed","Je confirme le décaissement saisi."));
  const netForm=invoices.results.length?form("net",select("Facture","invoice",invoices.results.map(r=>opt(r.id,r.invoice_ref+" · TTC "+money(r.amount_minor)+" · HT "+(r.net_minor===null?"à renseigner":money(r.net_minor)))).join(""))+amount("Montant HT de la facture (MAD)","net",true)):"<p>Aucune facture pour ce mois.</p>";
  const acqForm=clients.results.length?form("acquisition",select("Client","client",clientOptions)+input("Date réelle d’acquisition","acquired","date",today,"required")+select("Canal déclaré (pas d’inférence automatique)","channel",opt("unknown","Inconnu")+Object.entries(URUNK_BI_CHANNELS).filter(([k])=>k!=="unknown").map(([k,t])=>opt(k,t)).join(""))):"<p>Aucun client enregistré.</p>";
  const acqList=clients.results.map(r=>'<li>'+e(r.name)+' · '+e(r.acquired_date||"Date non renseignée")+' · '+e(URUNK_BI_CHANNELS[r.channel]||"Canal non renseigné")+'</li>').join("");
  const reviewForm=form("review",'<input type="hidden" name="month" value="'+e(month)+'">'+checkbox("cost_complete","Toutes les charges HT du mois sont renseignées, y compris coûts directs et frais généraux.",review?.cost_complete===1)+checkbox("acquisition_complete","Tous les nouveaux clients du mois et leurs canaux sont renseignés.",review?.acquisition_complete===1)+checkbox("cash_complete","Tous les encaissements et décaissements du mois sont rapprochés dans ce registre.",review?.cash_complete===1));
  const costRows=costs.results.map(r=>'<tr><td>'+e(r.ref)+'</td><td>'+e(r.incurred_date)+'</td><td>'+e(URUNK_BI_CATS[r.category])+'</td><td>'+e(URUNK_BI_CHANNELS[r.channel]||r.client_name||"—")+'</td><td>'+e(money(r.net_minor))+'</td><td>'+e(r.paid_date?money(r.paid_minor)+" · "+r.paid_date:"Non renseigné")+'</td></tr>').join("");
  const table=(heads,rows)=>'<div style="overflow:auto"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+e(x)+'</th>').join("")+'</tr></thead><tbody>'+(rows||'<tr><td colspan="'+heads.length+'">Aucune donnée.</td></tr>')+'</tbody></table></div>';
  const body='<nav><a href="/private/growth/crm">CRM</a> · <a href="/private/growth/crm/contracts">Contrats</a> · <a href="/private/growth/crm/revenue">Revenus</a></nav><section><h2>Rentabilité & acquisition · '+e(month)+'</h2><p>Gestion interne, non comptabilité légale. Base factures HT (date d’émission, non reconnaissance comptable du chiffre d’affaires). Le CAC rapproche dépenses et acquisitions du même mois, sans attribution causale ni ROAS. Flux de trésorerie limité aux écritures de ce registre.</p><form method="get" action="'+URUNK_BI_BASE+'">'+input("Mois","month","month",month,'max="'+today.slice(0,7)+'" required')+'<button>Afficher</button></form><p>Couverture HT : '+m.net_count+'/'+m.invoice_count+' factures. Revue : '+e(review?.reviewed_at||"Non effectuée")+'. Les indicateurs incomplets sont non calculables.</p><div class="grid">'+cards+'</div></section><section><h2>Acquisition par canal</h2>'+table(["Canal","Dépenses HT","Clients déclarés","CAC indicatif"],channelRows)+'</section><section><h2>Contribution directe par client (100 premiers)</h2><p>Coûts directs non affectés : '+e(money(m.unallocated))+'. Les frais généraux et acquisition ne sont pas ventilés. Les contributions clients ne constituent pas un bénéfice net.</p>'+table(["Client","Facturé HT renseigné","Coûts directs affectés","Contribution affectée"],clientTable)+'</section><section><h2>Nouvelle dépense</h2>'+costForm+'<p>Une écriture de décaissement par référence ; paiements fractionnés et corrections non pris en charge. Ne pas saisir de données bancaires.</p><h3>Dépenses (100 dernières)</h3>'+table(["Référence","Date","Catégorie","Canal / client","HT","Payé"],costRows)+'</section><section><h2>Montant HT des factures</h2>'+netForm+'<h2>Acquisition des clients</h2>'+acqForm+(acqList?'<ul>'+acqList+'</ul>':"")+'</section><section><h2>Revue de complétude</h2><p>Confirmer uniquement après rapprochement ; les nouvelles écritures concernées réinitialisent les confirmations. Le mois courant reste provisoire. Les formulaires clients et factures affichent les 100 premiers résultats.</p>'+reviewForm+'</section>';
  const out=urunkCrmResponse(urunkSalesHtml("Business Intelligence",body),200,"text/html; charset=utf-8",request.method);out.headers.set("X-Urunk-Release","v5.0.7");return out;
 }catch{console.error(JSON.stringify({code:"BI_ROUTE_FAILED"}));return fail("BI unavailable",503)}
}



export async function dispatchCrmNotification(env: CrmRuntimeEnv, leadId: string, now = Date.now(), send: typeof fetch = fetch): Promise<{ state: string; provider?: string | null; retry?: boolean }> {
  return urunkSalesDispatch(env, leadId, now, send);
}
export async function runCrmScheduledTasks(env: CrmRuntimeEnv): Promise<{ notifications: any; delivery: any }> {
  if (!env.CRM_DB) return { notifications: { state: "skipped" }, delivery: { state: "skipped" } };
  const notifications = await urunkSalesRun(env);
  const delivery = await urunkSalesPollDelivery(env);
  return { notifications, delivery };
}
export async function handleCrmRequest(request: Request, env: CrmRuntimeEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/, "");
  if (!path.startsWith("/private/growth/crm")) return null;
  if (path === "/private/growth/crm/sales") return urunkSalesRoute(request, env, url);
  if (path === "/private/growth/crm/qualification") return urunkQualificationRouteV504(request, env, url);
  if (path === "/private/growth/crm/follow-up") return urunkFollowRouteV505(request, env, url);
  if (path === "/private/growth/crm/contracts") return urunkBillRouteV506(request, env, url);
  if (path === "/private/growth/crm/revenue") return urunkRevenueRoute(request, env, url);
  if (path === "/private/growth/crm/intelligence") return urunkBiRouteV507(request, env, url);
  return urunkCrmRoute(request, env, url);
}
