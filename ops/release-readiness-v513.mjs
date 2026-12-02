// Candidate asset compatibility gate. No network, deploy, or credentials.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
const worker=path.join(root,'.reconcile/worker.mjs');
const source=fs.readFileSync(worker,'utf8');
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(hash(source),'73a6fbca4178381d740b0dc49801b6d9c416a3aa8f38ac2da98b44af41b9bf83');
const archive=fs.readFileSync(path.join(root,'ops/live-content-overlay-v48.js'),'utf8');
const patchData=JSON.parse(archive.match(/const URUNK_PATCH_DATA = new Set\((\[[^\n]+\])\);/)[1]);
const observed=['index-lhwrxhgz.js','vendor-react-dqb3m5gr.js','vendor-helmet-eaf4nmbj.js','vendor-router-c3h58oqm.js','vendor-icons-chdfz7s6.js','index-dzwlw4ue.css','chunk-home-fr-oteob7g2.js','chunk-home-nzlczk83.js','chunk-section-mh95shug.js','chunk-optimized-image-mhsy9ukf.js','chunk-contact-client-e8o91cun.js','chunk-section-heading-e6o78el6.js','chunk-eyebrow-fvhvh23i.js','chunk-footer-nav-mb5dpwez.js','chunk-cookie-consent-g5lzdo6r.js','chunk-pricing-fr-kncib1zo.js','chunk-pricing-gz9vjjpn.js'].map(x=>'/assets/'+x);
const targets=[...new Set([...patchData,...observed,'/assets/chunk-post-c7uz01dz.js'])].sort();
const exists=p=>fs.existsSync(path.join(dist,p.replace(/^\//,'')));
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()?walk(p):[p]})}
assert.ok(fs.existsSync(dist),'build website before acceptance');
const files=walk(dist);
const html=files.filter(p=>p.endsWith('.html'));
const refs=new Set();
for(const file of html){
 const s=fs.readFileSync(file,'utf8');
 for(const m of s.matchAll(/(?:src|href)\s*=\s*["'](\/assets\/[^"'?#\s]+)[^"']*["']/g))refs.add(m[1]);
}
const missing=[...refs].filter(p=>!exists(p)).sort();
const absent=targets.filter(p=>!exists(p));
const inventory=files.map(file=>({path:path.relative(dist,file).split(path.sep).join('/'),sha256:hash(fs.readFileSync(file)),bytes:fs.statSync(file).size})).sort((a,b)=>a.path.localeCompare(b.path));
const report={
 scope:'candidate filesystem; filename compatibility is necessary but not byte/content parity with production',
 worker_sha256:hash(source),file_count:files.length,html_count:html.length,
 html_asset_references:refs.size,missing_html_assets:missing,
 production_observed_assets:observed.length,missing_observed_assets:observed.filter(p=>!exists(p)),
 production_overlay_targets:targets.length,missing_overlay_targets:absent,
 original_ts_modules_present:['src/data/canonicalRoutes.ts','src/utils/attribution.ts'].filter(p=>fs.existsSync(path.join(root,p))),
 independent_typescript_recovery:false,full_production_asset_bytes_verified:false,live_owner_acceptance:false,real_email_acceptance:false,
 status:'NO_GO',
 blockers:['Independent original TypeScript recovery incomplete','Full production asset byte equivalence unverified','Live owner and real email acceptance outstanding',...(absent.length?['Legacy overlay asset filenames missing']:[]),...(missing.length?['Candidate HTML references missing assets']:[])]
};
fs.mkdirSync(path.join(root,'.reconcile'),{recursive:true});
fs.writeFileSync(path.join(root,'.reconcile/assets-inventory.json'),JSON.stringify(inventory,null,2)+'\n');
fs.writeFileSync(path.join(root,'.reconcile/readiness.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(process.argv.includes('--require-ready'))throw Error('NO_GO: release gate intentionally closed until independent source, assets and live workflow acceptance are complete');
