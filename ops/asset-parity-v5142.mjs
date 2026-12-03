// V5.1.4.2 native source and logical asset parity gate.
// Hashes are intentionally different after a fresh Vite build. Compare logical module families,
// source ownership and emitted references instead of requiring obsolete production filenames.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
const sourceMap=JSON.parse(fs.readFileSync(path.join(root,'ops/native-source-map-v5142.json'),'utf8'));
const archive=fs.readFileSync(path.join(root,'ops/live-content-overlay-v48.js'),'utf8');
const fontManifest=JSON.parse(fs.readFileSync(path.join(root,'ops/font-assets-v45.json'),'utf8'));
const patchDispositions=JSON.parse(fs.readFileSync(path.join(root,'ops/native-patch-dispositions-v5142.json'),'utf8'));
const patchDataMatch=archive.match(/const URUNK_PATCH_DATA = new Set\((\[[^\n]+\])\);/);
const patchPairsMatch=archive.match(/const URUNK_PATCH_PAIRS = (\[[\s\S]*?\]);\n/);
assert.ok(patchDataMatch,'legacy overlay asset list not found');
assert.ok(patchPairsMatch,'legacy overlay source patch list not found');
const patchData=JSON.parse(patchDataMatch[1]);
const patchPairs=JSON.parse(patchPairsMatch[1]);
const observed=[
  'index-lhwrxhgz.js','vendor-react-dqb3m5gr.js','vendor-helmet-eaf4nmbj.js',
  'vendor-router-c3h58oqm.js','vendor-icons-chdfz7s6.js','index-dzwlw4ue.css',
  'chunk-home-fr-oteob7g2.js','chunk-home-nzlczk83.js','chunk-section-mh95shug.js',
  'chunk-optimized-image-mhsy9ukf.js','chunk-contact-client-e8o91cun.js',
  'chunk-section-heading-e6o78el6.js','chunk-eyebrow-fvhvh23i.js',
  'chunk-footer-nav-mb5dpwez.js','chunk-cookie-consent-g5lzdo6r.js',
  'chunk-pricing-fr-kncib1zo.js','chunk-pricing-gz9vjjpn.js'
].map(name=>'/assets/'+name);
const legacyTargets=[...new Set([...patchData,...observed,'/assets/chunk-post-c7uz01dz.js'])].sort();
const retiredByStem=new Map(sourceMap.retiredModules.map(item=>[item.stem,item]));
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const file=path.join(dir,entry.name);
  return entry.isDirectory()?walk(file):[file];
});
assert.ok(fs.existsSync(dist),'Build dist/ before running asset parity');
const distFiles=walk(dist);
const relativeFiles=distFiles.map(file=>path.relative(dist,file).split(path.sep).join('/'));
const assetFiles=relativeFiles.filter(file=>file.startsWith('assets/'));
const sourceTextExtensions=/\.(?:ts|tsx|js|jsx|css|html|txt|md|json|xml|csv|jsonc)$/.test.bind(/\.(?:ts|tsx|js|jsx|css|html|txt|md|json|xml|csv|jsonc)$/);
const sourceFiles=[...walk(path.join(root,'src')),...walk(path.join(root,'public'))]
  .filter(file=>sourceTextExtensions.test(file));
sourceFiles.push(path.join(root,'index.html'),path.join(root,'worker.ts'),path.join(root,'prerender.ts'),path.join(root,'generate-sitemaps.ts'));
const sourceText=sourceFiles.map(file=>({path:path.relative(root,file).split(path.sep).join('/'),text:fs.readFileSync(file,'utf8')}));

const missingSourceModules=sourceMap.sourceModules.filter(file=>!fs.existsSync(path.join(root,file)));
const missingLogicalChunks=[];
const logicalChunkInventory=sourceMap.logicalChunks.map(item=>{
  const prefix=item.stem+'-';
  const matches=assetFiles.filter(file=>{
    const name=path.posix.basename(file);
    return name.startsWith(prefix)&&name.endsWith(item.ext);
  });
  if(matches.length<item.min)missingLogicalChunks.push({stem:item.stem,extension:item.ext,minimum:item.min,found:matches.length});
  return {...item,emitted:matches};
});

const legacyAssetResults=legacyTargets.map(target=>{
  const name=path.posix.basename(target);
  const extension=path.posix.extname(name);
  const stem=name.replace(/-[a-z0-9]{8}(?=\.(?:js|css)$)/,'').replace(/\.(?:js|css)$/,'');
  const retired=retiredByStem.get(stem);
  if(retired)return {target,stem,status:'retired-in-native-source',replacementSources:retired.replacementSources,reason:retired.reason};
  const matches=assetFiles.filter(file=>{
    const emitted=path.posix.basename(file);
    return emitted.startsWith(stem+'-')&&emitted.endsWith(extension);
  });
  return {target,stem,status:matches.length?'logical-match':'missing',matches};
});
const missingLegacyAssets=legacyAssetResults.filter(item=>item.status==='missing');

const htmlFiles=distFiles.filter(file=>file.endsWith('.html'));
const assetReferences=new Set();
for(const file of htmlFiles){
  const html=fs.readFileSync(file,'utf8');
  for(const match of html.matchAll(/(?:src|href)\s*=\s*["'](\/assets\/[^"'?#\s]+)[^"']*["']/g))assetReferences.add(match[1]);
}
const missingHtmlAssets=[...assetReferences].filter(ref=>!fs.existsSync(path.join(dist,ref.replace(/^\//,'')))).sort();
const missingRoutes=sourceMap.requiredRoutes.filter(file=>!fs.existsSync(path.join(dist,file)));

const missingFonts=[];
for(const font of fontManifest.files){
  const name=path.posix.basename(new URL(font.u).pathname);
  const file=path.join(dist,'assets/urunk-fonts-v45',name);
  if(!fs.existsSync(file)||fs.statSync(file).size!==font.bytes)missingFonts.push(name);
}
const localFontCssPath=path.join(dist,'assets/urunk-fonts-v45/fonts.css');
const localFontCssExists=fs.existsSync(localFontCssPath);
const localFontCss=localFontCssExists?fs.readFileSync(localFontCssPath,'utf8'):'';
const externalFontReferences=/fonts\.gstatic\.com|fonts\.googleapis\.com/.test(localFontCss);
const fontLicenseFiles=(fontManifest.licenses||[]).map(item=>item.f+'-OFL.txt');
const missingFontLicenses=fontLicenseFiles.filter(name=>!fs.existsSync(path.join(dist,'assets/urunk-fonts-v45',name)));

const normalizeHtml=value=>value.replace(/&amp;/g,'&').replace(/&apos;|&#39;|&#x27;/gi,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const normalizedSourceText=sourceText.map(item=>({...item,normalized:normalizeHtml(item.text)}));
const sourceBlob=normalizedSourceText.map(item=>item.normalized).join('\n');
const buildTextFiles=distFiles.filter(file=>/\.(?:html|js|css|json)$/.test(file));
const buildTextItems=buildTextFiles.map(file=>({path:file,text:normalizeHtml(fs.readFileSync(file,'utf8'))}));
const buildBlob=buildTextItems.map(item=>item.text).join('\n');
const sourceAndBuildBlob=sourceBlob+'\n'+buildBlob;
const staleSourcePatches=[];
const migratedSourcePatches=[];
const unmatchedSourcePatches=[];
for(let index=0;index<patchPairs.length;index++){
  const pair=patchPairs[index];
  const oldNeedle=normalizeHtml(pair.old);
  const newNeedle=normalizeHtml(pair.newer);
  const oldSourceFiles=normalizedSourceText.filter(file=>file.normalized.includes(oldNeedle)).map(file=>file.path);
  const oldBuildFiles=buildTextItems.filter(file=>file.text.includes(oldNeedle)).map(file=>path.relative(dist,file.path).split(path.sep).join('/'));
  const oldPresent=oldSourceFiles.length>0||oldBuildFiles.length>0;
  const newPresent=sourceAndBuildBlob.includes(newNeedle);
  if(oldPresent)staleSourcePatches.push({index,kind:pair.kind,field:pair.field,old:pair.old.slice(0,180),sourceFiles:oldSourceFiles,buildFiles:oldBuildFiles});
  else if(newPresent)migratedSourcePatches.push(index);
  else unmatchedSourcePatches.push({index,kind:pair.kind,field:pair.field});
}
const dispositionMap=new Map(patchDispositions.dispositions.map(item=>[item.index,item]));
const reviewedNativeEquivalentPatches=unmatchedSourcePatches.map(item=>({...item,disposition:dispositionMap.get(item.index)})).filter(item=>item.disposition);
const unreviewedSourcePatches=unmatchedSourcePatches.filter(item=>!dispositionMap.has(item.index));
const missingDispositionSources=reviewedNativeEquivalentPatches.flatMap(item=>item.disposition.sourceModules.filter(file=>!fs.existsSync(path.join(root,file))).map(file=>({index:item.index,path:file})));
const retiredImportReferences=sourceMap.retiredModules.flatMap(item=>{
  const matcher=new RegExp("import[^;]*\\b"+item.identifier+"\\b[^;]*from\\s*[\"'][^\"']+[\"']","m");
  return sourceText.filter(file=>matcher.test(file.text)).map(file=>({identifier:item.identifier,path:file.path}));
});
const workerText=fs.readFileSync(path.join(root,'worker.ts'),'utf8');
const legacyOverlayRuntimeReferences=/live-content-overlay-v48|URUNK_PATCH_DATA|urunkAssetResponse/.test(workerText);
const emittedAssetNames=new Set(assetFiles.map(file=>path.posix.basename(file)));
const exactLegacyAssetMatches=legacyTargets.filter(target=>emittedAssetNames.has(path.posix.basename(target)));
const oldAssetReferencesInBuild=legacyTargets.filter(target=>{
  const name=path.posix.basename(target);
  if(emittedAssetNames.has(name))return false;
  return distFiles.some(file=>{
    if(!/\.(?:html|js|css|json)$/.test(file))return false;
    return fs.readFileSync(file,'utf8').includes(name);
  });
});

const report={
  version:sourceMap.version,
  status:missingSourceModules.length||missingLogicalChunks.length||missingLegacyAssets.length||missingHtmlAssets.length||missingRoutes.length||missingFonts.length||missingFontLicenses.length||!localFontCssExists||externalFontReferences||staleSourcePatches.length||unreviewedSourcePatches.length||missingDispositionSources.length||retiredImportReferences.length||legacyOverlayRuntimeReferences||oldAssetReferencesInBuild.length?'NO_GO':'PASS',
  legacy_asset_targets:legacyTargets.length,
  logical_asset_matches:legacyAssetResults.filter(item=>item.status==='logical-match').length,
  retired_legacy_modules:legacyAssetResults.filter(item=>item.status==='retired-in-native-source').length,
  missing_logical_legacy_assets:missingLegacyAssets,
  missing_logical_chunks:missingLogicalChunks,
  source_modules_required:sourceMap.sourceModules.length,
  source_modules_present:sourceMap.sourceModules.length-missingSourceModules.length,
  missing_source_modules:missingSourceModules,
  required_routes:sourceMap.requiredRoutes.length,
  missing_routes:missingRoutes,
  html_asset_references:assetReferences.size,
  missing_html_assets:missingHtmlAssets,
  font_assets_expected:fontManifest.files.length,
  missing_font_assets:missingFonts,
  local_font_css_exists:localFontCssExists,
  external_font_references:externalFontReferences,
  missing_font_licenses:missingFontLicenses,
  overlay_source_patch_pairs:patchPairs.length,
  migrated_source_patch_pairs:migratedSourcePatches.length,
  stale_source_patch_pairs:staleSourcePatches,
  unmatched_source_patch_pairs:unmatchedSourcePatches,
  reviewed_native_equivalent_patch_pairs:reviewedNativeEquivalentPatches,
  unreviewed_source_patch_pairs:unreviewedSourcePatches,
  missing_disposition_sources:missingDispositionSources,
  retired_import_references:retiredImportReferences,
  legacy_overlay_runtime_references:legacyOverlayRuntimeReferences,
  exact_legacy_asset_hash_matches:exactLegacyAssetMatches,
  old_hashed_asset_references_in_build:oldAssetReferencesInBuild,
  logical_chunk_inventory:logicalChunkInventory,
  legacy_asset_mapping:legacyAssetResults
};
fs.mkdirSync(path.join(root,'.reconcile'),{recursive:true});
fs.writeFileSync(path.join(root,'.reconcile/asset-parity.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(process.argv.includes('--strict')&&report.status!=='PASS')process.exitCode=1;
