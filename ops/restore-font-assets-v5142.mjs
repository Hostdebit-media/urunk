// Restore the archived, licensed v45 font files into the native static asset tree.
// This is deterministic, offline and runs before Vite copies public/ into dist/.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const manifestPath=path.join(root,'ops/font-assets-v45.json');
const outputDir=path.join(root,'public/assets/urunk-fonts-v45');
const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
assert.ok(Array.isArray(manifest.files)&&manifest.files.length>0,'font manifest must contain files');
assert.ok(manifest.css&&typeof manifest.css==='string','font manifest CSS is required');

fs.rmSync(outputDir,{recursive:true,force:true});
fs.mkdirSync(outputDir,{recursive:true});
const written=[];
for(const file of manifest.files){
  const filename=path.basename(new URL(file.u).pathname);
  assert.match(filename,/^[A-Za-z0-9._-]+\.woff2$/,'unexpected font filename');
  const bytes=Buffer.from(file.base64,'base64');
  assert.equal(bytes.byteLength,file.bytes,filename+' byte count mismatch');
  assert.equal(bytes.subarray(0,4).toString('ascii'),'wOF2',filename+' is not WOFF2');
  fs.writeFileSync(path.join(outputDir,filename),bytes);
  written.push({filename,bytes:bytes.byteLength});
}
const localCss=manifest.css.replace(
  /https:\/\/fonts\.gstatic\.com\/(?:[^/]+\/)+([^/]+\.woff2)/g,
  '/assets/urunk-fonts-v45/$1'
);
assert.ok(!/fonts\.gstatic\.com|fonts\.googleapis\.com/.test(localCss),'font CSS must be self-hosted');
for(const file of manifest.files){
  const filename=path.basename(new URL(file.u).pathname);
  assert.ok(localCss.includes('/assets/urunk-fonts-v45/'+filename),'font CSS missing '+filename);
}
fs.writeFileSync(path.join(outputDir,'fonts.css'),localCss);
const licenseFiles=[];
for(const item of manifest.licenses||[]){
  assert.match(item.f,/^[A-Za-z0-9._-]+$/,'unexpected font license family');
  const name=item.f+'-OFL.txt';
  fs.writeFileSync(path.join(outputDir,name),item.license);
  licenseFiles.push(name);
}
const report={version:'v45',files:written,cssBytes:Buffer.byteLength(localCss),licenses:licenseFiles,source:'ops/font-assets-v45.json'};
fs.writeFileSync(path.join(outputDir,'asset-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
