// Offline synthetic test fixture. No live credentials, network, D1 binding, or email.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto, generateKeyPairSync, sign } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,'ops',p),'utf8');
const source=read('access-recovery-v492.js');
const checks=[];
const check=(label,actual,expected)=>{assert.equal(actual,expected,label);checks.push(label)};
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for(const n of ['47','48','504','505','506','507']) db.exec(read('crm-schema-v'+n+'.sql'));
const id='00000000-0000-4000-8000-000000000001';
const month=new Date().toISOString().slice(0,7);
const stamp=month+'-01T00:00:00Z';
db.prepare('INSERT INTO crm_leads(id,request_key,fingerprint,created_at,updated_at,name,email,business,service,lang,source,privacy_accepted_at,analytics_consent) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(id,'test-key','test-fingerprint',stamp,stamp,'Synthetic Person','qa@example.invalid','Synthetic Business','SEO','fr','test',stamp,0);
let dbCalls=0;
const adapter={prepare(sql){dbCalls++;const statement=db.prepare(sql);return {bind(...params){return {
  async first(){return statement.get(...params)||null},
  async all(){return {success:true,results:statement.all(...params)}},
  async run(){const r=statement.run(...params);return {success:true,meta:{changes:r.changes}}}
}}}}};
const makeKey=kid=>{const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});return {privateKey,jwk:{...publicKey.export({format:'jwk'}),kid,alg:'RS256',use:'sig'}}};
const k1=makeKey('synthetic-a'),k2=makeKey('synthetic-b');
let keys=[k1.jwk], networkMode='ok', fetchCalls=0;
const issuer='https://issuer.invalid', audience='synthetic-audience', owner='owner@example.invalid';
const fakeFetch=async input=>{
  fetchCalls++;
  const u=new URL(input);
  assert.equal(u.origin,issuer,'no real network permitted');
  assert.equal(u.pathname,'/cdn-cgi/access/certs');
  if(networkMode==='offline') throw Error('synthetic outage');
  if(networkMode==='redirect')return new Response(null,{status:302,headers:{Location:'https://another.invalid/certs'}});
  return Response.json({keys});
};
const context=vm.createContext({Request,Response,Headers,URL,URLSearchParams,TextEncoder,TextDecoder,Uint8Array,AbortSignal,atob,crypto:webcrypto,fetch:fakeFetch,console:{warn(){},error(){}}});
const growth=read('growth-dashboard-v46.js'),crm=read('crm-module-v47.js'),sales=read('sales-module-v48.js'),audit=read('audit-funnel-v504.js');
function line(src,prefix){const out=src.split('\n').find(l=>l.startsWith(prefix));assert.ok(out,prefix);return out}
function fn(src,name){const start=src.indexOf('function '+name+'(');assert.ok(start>=0,name);const end=src.indexOf('\n}',start);assert.ok(end>=0,name);return src.slice(start,end+2)}
const helperSource=[
  'const URUNK_GROWTH_ISSUER='+JSON.stringify(issuer)+';',
  'let urunkGrowthKeys={expires:0,keys:[]};',
  line(growth,'const urunkGrowthEscape='),line(growth,'const urunkGrowthB64='),
  fn(growth,'urunkGrowthResponse'),fn(crm,'urunkCrmResponse'),
  line(crm,'const urunkCrmHash='),line(crm,'function urunkCrmMonth('),
  // Production V4.9.1+ CSRF helper binds to the verified session rather than an unverified header.
  'const urunkCrmCsrf=async request=>urunkCrmHash("urunk-crm-csrf-v47|"+urunkVerifiedSessionsV491.get(request));',
  fn(sales,'urunkSalesHtml'),fn(audit,'urunkAuditWebsite'),
  line(audit,'const URUNK_AUDIT_GOALS='),line(audit,'const URUNK_AUDIT_SECTORS='),
  // Minimal local transport adapter: this is not a test of the production stream reader.
  'async function readBoundedBody(request,max){const text=await request.text();return {ok:new TextEncoder().encode(text).length<=max,text}}'
].join('\n');
vm.runInContext(helperSource+'\n'+source+'\n'+read('qualification-module-v504.js')+
  '\n;globalThis.testAPI={auth:urunkGrowthAuthorized,route:urunkQualificationRouteV504,clear:()=>{urunkGrowthKeys={expires:0,keys:[]}}};',context);
const api=context.testAPI;
const env={URUNK_GROWTH_ACCESS_AUD:audience,URUNK_GROWTH_ACCESS_EMAIL:owner,CRM_DB:adapter};
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(extra={},key=k1,header={}){
  const now=Math.floor(Date.now()/1000);
  const data=b64({alg:'RS256',kid:key.jwk.kid,...header})+'.'+b64({iss:issuer,aud:[audience],sub:'synthetic-user',email:owner,iat:now,exp:now+120,...extra});
  return data+'.'+sign('RSA-SHA256',Buffer.from(data),key.privateKey).toString('base64url');
}
const good=token();
const url='https://urunk.com/private/growth/crm/qualification?month='+month;
const request=(t,options={})=>{
  const headers=new Headers(options.headers);
  if(t)headers.set('Cf-Access-Jwt-Assertion',t);
  return new Request(options.url||url,{method:options.method||'GET',headers,body:options.body});
};
const route=(req)=>api.route(req,env,new URL(req.url));
check('valid signed synthetic owner JWT',await api.auth(request(good),env),true);
check('missing token',await api.auth(request(),env),false);
check('malformed token',await api.auth(request('invalid'),env),false);
check('wrong audience',await api.auth(request(token({aud:['wrong']})),env),false);
check('wrong owner',await api.auth(request(token({email:'other@example.invalid'})),env),false);
check('wrong issuer',await api.auth(request(token({iss:'https://other.invalid'})),env),false);
check('expired token',await api.auth(request(token({exp:1})),env),false);
check('algorithm restriction',await api.auth(request(token({},k1,{alg:'none'})),env),false);
check('invalid signature',await api.auth(request(good.slice(0,good.lastIndexOf('.')+1)+Buffer.alloc(256).toString('base64url')),env),false);
check('cookie-only owner session',await api.auth(request(null,{headers:{Cookie:'CF_Authorization='+good}}),env),true);
check('ambiguous cookies rejected',await api.auth(request(null,{headers:{Cookie:'CF_Authorization='+good+'; CF_Authorization=other'}}),env),false);
keys=[k2.jwk];
check('rotated JWKS key',await api.auth(request(token({},k2)),env),true);
api.clear();networkMode='offline';
check('JWKS outage fails closed',await api.auth(request(good),env),false);
api.clear();networkMode='redirect';
check('cross-origin JWKS redirect rejected',await api.auth(request(good),env),false);
api.clear();networkMode='ok';keys=[k1.jwk];
let before=dbCalls;
let response=await route(request());
check('unauthenticated private route',response.status,403);
check('no database access before auth',dbCalls,before);
response=await route(request(good));
check('authenticated qualification page',response.status,200);
check('private cache control',response.headers.get('cache-control'),'private, no-store, max-age=0');
const html=await response.text();
check('synthetic record shown',html.includes('Synthetic Business'),true);
const csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1];assert.ok(csrf);
const fields={id,revision:'0',website:'https://example.com',sector:'b2b',goal:'leads',budget:'from_8000',timeframe:'within_30'};
const post=(csrf,origin='https://urunk.com')=>request(good,{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...fields,csrf})});
check('wrong origin rejected',(await route(post(csrf,'https://another.invalid'))).status,403);
check('bad CSRF rejected',(await route(post('bad'))).status,403);
check('rejected writes leave revision',db.prepare('SELECT revision FROM crm_leads').get().revision,0);
check('authenticated qualification update',(await route(post(csrf))).status,303);
check('local revision advanced',db.prepare('SELECT revision FROM crm_leads').get().revision,1);
check('local budget saved',db.prepare('SELECT qualification_budget FROM crm_leads').get().qualification_budget,'from_8000');
check('stale revision rejected',(await route(post(csrf))).status,409);
check('alternate hostname rejected',(await route(request(good,{url:'https://alternate.invalid/private/growth/crm/qualification'}))).status,404);
check('local database integrity',db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
db.close();
console.log(JSON.stringify({passed:checks.length,checks,fetchCalls,scope:'synthetic archived auth and qualification modules, local SQLite adapter, no live sign-in or email'},null,2));
