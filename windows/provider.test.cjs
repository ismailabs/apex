'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {ApprovedProvider}=require('./updates.cjs');
const release=require('./game/release.js');

test('Desktop updater selects the approved URL and checksum without accepting an external feed',async()=>{
  const assets=Object.fromEntries(release.targets.map(t=>[t,{size:7,sha512:'A'.repeat(86)+'==',url:'https://example.org/file'}]));
  const manifest={approved:true,commit:'abcdef0',mandatory:true,version:'0.5.0',minimumSupportedVersion:'0.5.0',assets};
  for (const target of ['windows','macos-arm64','macos-x64']) {
    const source=new ApprovedProvider({manifest,target},null,{});
    const info=await source.getLatestVersion();
    assert.equal(info.version,'0.5.0');
    const [file]=source.resolveFiles(info);
    assert.equal(file.url.href,release.url(manifest,target));
    assert.equal(file.info.sha512,assets[target].sha512);
    assert.equal(file.info.size,7);
  }
  manifest.approved=false;
  assert.throws(()=>new ApprovedProvider({manifest,target:'windows'},null,{}));
});
