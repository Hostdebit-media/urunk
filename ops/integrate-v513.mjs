// Deterministic, offline integration of the archived production overlay.
// No credentials, Cloudflare API requests, network or deployment.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
const hash=s=>createHash('sha256').update(s).digest('hex');
const expected={
  core:'cb1ea914a424d69ea3d47f009eefdc720d05a80a1eca8125ec4920cd98868697',
  overlay:'cb0654e8bba07c95da9f5174a1b54c499b49b08e154fe8d3c4af040a37ee2093',
  worker:'73a6fbca4178381d740b0dc49801b6d9c416a3aa8f38ac2da98b44af41b9bf83'
};
function replace(s,a,b,n=1){
  assert.ok(a,'empty edit anchor');
  assert.equal(s.split(a).length-1,n,'unexpected anchor count: '+a.slice(0,90));
  return s.replaceAll(a,()=>b);
}
function edits(s,entries){for(const [a,b] of entries)s=replace(s,a,b);return s;}
function append(s,module,separator='\n\n'){return s.trimEnd()+separator+module.trimEnd()+'\n';}
function manifest(name){return json('ops/'+name+'.json');}
function rewriteJSON(s,name,fn){
  const prefix='const '+name+'=';
  const line=s.split('\n').find(l=>l.startsWith(prefix));
  assert.ok(line&&line.endsWith(';'),'missing JSON constant: '+name);
  const value=JSON.parse(line.slice(prefix.length,-1));
  fn(value);
  return replace(s,line,prefix+JSON.stringify(value)+';');
}
function buildOverlay(){
  let s=read('ops/live-content-overlay-v48.js');
  const revenue=manifest('revenue-integration-v49');
  s=edits(s,revenue.edits);
  s=append(s,read(revenue.appendModule));
  const access=manifest('access-integration-v491');
  for(let i=0;i<access.edits.length;i++)s=replace(s,...access.edits[i],access.counts[i]);
  const a=s.indexOf('async function urunkGrowthAuthorized(');
  const b=s.indexOf(access.endAnchor,a);
  assert.ok(a>=0&&b>a,'missing auth integration range');
  s=s.slice(0,a)+read('ops/access-recovery-v492.js')+'\n'+s.slice(b);
  const commercial=manifest('commercial-integration-v501');
  s=rewriteJSON(s,'URUNK_AUTHORITY_BLOCKS',value=>{
    for(const [p,block] of Object.entries(commercial.blocks)){
      assert.equal(typeof value[p],'string');value[p]=block+value[p];
    }
  });
  s=rewriteJSON(s,'URUNK_AUTHORITY_FIXES',value=>value.push(...commercial.fixes));
  s=replace(s,'"cache-control":"public, max-age=3600","x-content-type-options":"nosniff","x-urunk-content-release":"v45-live-overlay"',
    '"cache-control":path==="/tarifs"||path==="/en/pricing"?"no-store":"public, max-age=3600","x-content-type-options":"nosniff","x-urunk-content-release":path==="/tarifs"||path==="/en/pricing"?"v501-commercial":"v45-live-overlay"');
  const audit=manifest('audit-integration-v502');
  s=edits(s,audit.edits.slice(1));
  s=append(s,read(audit.append));
  s=append(s,audit.extra);
  s=append(s,'for(const p of '+JSON.stringify(audit.ctaPaths)+"){URUNK_AUTHORITY_BLOCKS[p]+=p==='/en'||p.startsWith('/en/')?URUNK_AUDIT_CTA_EN:URUNK_AUDIT_CTA_FR;}");
  const industry=manifest('industry-integration-v503');
  s=replace(s,read(industry.replaceModule[0]),read(industry.replaceModule[1]));
  s=edits(s,industry.edits);
  s=append(s,read(industry.append));
  s=append(s,industry.init);
  const qual=manifest('qualification-integration-v504');
  s=replace(s,read(qual.replace[0]),read(qual.replace[1]));
  s=edits(s,qual.edits.slice(1));
  s=append(s,read(qual.append));
  for(const name of ['followup-integration-v505','contracts-integration-v506','intelligence-integration-v507']){
    const m=manifest(name);s=edits(s,m.edits);s=append(s,read(m.append),'\n\n\n');
  }
  return s+'\n';
}
function buildCore(base){
  let core=base.trimEnd()+'\n';
  assert.equal(hash(core),expected.core,'compiled core does not match production-derived baseline');
  core=edits(core,manifest('crm-contact-patch-v47'));
  core=edits(core,manifest('sales-contact-patch-v48'));
  core=edits(core,manifest('audit-integration-v502').edits.slice(0,1));
  core=edits(core,manifest('qualification-integration-v504').edits.slice(0,1));
  return core.trimEnd()+'\n'.repeat(23);
}
const overlay=buildOverlay();
const actual=hash(overlay);
assert.equal(actual,expected.overlay,'assembled overlay fingerprint differs; do not deploy');
const args=process.argv.slice(2);
if(args.length===0){
  console.log(JSON.stringify({overlay:'PASS',sha256:actual,fullWorker:'NOT_TESTED'},null,2));
}else{
  assert.equal(args.length,2,'usage: node ops/integrate-v513.mjs [compiled-core.js new-output.js]');
  const [input,output]=args;
  const worker=buildCore(fs.readFileSync(input,'utf8'))+overlay;
  assert.equal(hash(worker),expected.worker,'whole Worker fingerprint differs; do not deploy');
  fs.writeFileSync(output,worker,{flag:'wx'});
  console.log(JSON.stringify({overlay:'PASS',fullWorker:'PASS',sha256:hash(worker),deployed:false},null,2));
}
