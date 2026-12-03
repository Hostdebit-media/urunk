// Non-deploying release gate. Native asset hashes intentionally differ from the archived Worker.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
const worker=path.join(root,'.reconcile/worker.mjs');
const parityPath=path.join(root,'.reconcile/asset-parity.json');
assert.ok(fs.existsSync(dist),'Build dist/ before release readiness');
assert.ok(fs.existsSync(worker),'Reconstruct the archived production Worker before release readiness');
assert.ok(fs.existsSync(parityPath),'Run ops/asset-parity-v5142.mjs before release readiness');
const workerSource=fs.readFileSync(worker,'utf8');
const workerSha256=createHash('sha256').update(workerSource).digest('hex');
assert.equal(workerSha256,'73a6fbca4178381d740b0dc49801b6d9c416a3aa8f38ac2da98b44af41b9bf83');
const parity=JSON.parse(fs.readFileSync(parityPath,'utf8'));
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const file=path.join(dir,entry.name);
  return entry.isDirectory()?walk(file):[file];
});
const files=walk(dist);
const htmlCount=files.filter(file=>file.endsWith('.html')).length;
const blockers=[];
if(parity.status!=='PASS')blockers.push('Native source, logical asset or content parity is incomplete');
blockers.push('Authenticated Cloudflare Access acceptance is outstanding');
blockers.push('End-to-end CRM lead, notification retry and delivery-history acceptance is outstanding');
blockers.push('Owner-approved controlled notification acceptance is outstanding');
const report={
  scope:'candidate native frontend and Worker source; no production mutations or credentials used',
  worker_sha256:workerSha256,
  file_count:files.length,
  html_count:htmlCount,
  native_asset_parity:parity,
  native_source_modules_present:parity.source_modules_present,
  native_source_modules_required:parity.source_modules_required,
  native_frontend_source_recovery:parity.missing_source_modules.length===0&&parity.stale_source_patch_pairs.length===0,
  candidate_worker_entrypoint_present:fs.existsSync(path.join(root,'worker.ts')),
  production_worker_source_equivalence_verified:false,
  legacy_asset_byte_equivalence_required:false,
  production_asset_byte_equivalence_verified:false,
  authenticated_access_acceptance:false,
  crm_end_to_end_acceptance:false,
  owner_approved_notification_acceptance:false,
  production_worker_deployed:false,
  production_d1_migrated:false,
  status:'NO_GO',
  blockers
};
fs.mkdirSync(path.join(root,'.reconcile'),{recursive:true});
fs.writeFileSync(path.join(root,'.reconcile/readiness.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(root,'.reconcile/assets-inventory.json'),JSON.stringify(files.map(file=>({
  path:path.relative(dist,file).split(path.sep).join('/'),
  sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  bytes:fs.statSync(file).size
})).sort((a,b)=>a.path.localeCompare(b.path)),null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(process.argv.includes('--require-ready'))throw new Error('NO_GO: live authenticated and owner-approved acceptance gates remain closed');
