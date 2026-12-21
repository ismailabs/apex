'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const release = require('../release.js');
const {createHash}=require('node:crypto');
const example = {
  approved:true,mandatory:true,version:'0.10.0',minimumSupportedVersion:'0.4.0',commit:'1234abc',
  assets:Object.fromEntries(release.targets.map(t=>[t,{size:100,sha512:createHash('sha512').update(t).digest('base64')}]))
};
test('Only complete approved stable releases can trigger an update',()=>{
  assert.deepEqual(release.update(example),{version:'0.10.0',required:true});
  assert.equal(release.update(example,'0.10.0'),null);
  assert.equal(release.update(example,'1.0.0'),null);
  assert.equal(release.update({...example,mandatory:false}).required,false);
  assert.equal(release.update({...example,mandatory:false},'0.3.9').required,true);
  for(const bad of [{approved:false},{version:'0.5.0-dev'},{version:'../../x'},{commit:''},
    {minimumSupportedVersion:'1.0.0'},{mandatory:'false'},{assets:{}},
    {assets:{...example.assets,windows:{size:1,sha512:'bad'}}}]){
    assert.equal(release.update({...example,...bad}),null);
    assert.throws(()=>release.url({...example,...bad},'windows'));
  }
  assert.throws(()=>release.url(example,'__proto__'));
});
test('Downloads are fixed to approved tagged assets and never arbitrary URLs',()=>{
  const download=require('../api/download.js');
  const manifest=require('../version.json');
  const original=structuredClone(manifest);
  const run=(platform,method='GET')=>{
    const res={setHeader(key,value){this[key]=value},status(code){this.code=code;return this},end(){}};
    download({query:{platform},method},res);
    return res;
  };
  try {
    Object.assign(manifest,{approved:false});
    assert.equal(run('android').code,503);
    assert.equal(run('windows','POST').code,405);
    Object.assign(manifest,example);
    for(const platform of release.targets) {
      const result=run(platform);
      assert.equal(result.code,302);
      assert.equal(result['Cache-Control'],'no-store');
      assert.equal(result.Location,'https://github.com/ismailabs/apex/releases/download/v0.10.0/'+release.filename(platform,example.version));
    }
    for(const input of ['../','__proto__',['windows'],'https://example.org']) assert.equal(run(input).code,404);
  } finally {Object.assign(manifest,original)}
});
test('Worker does not intercept downloads, API routes, or the release manifest even offline',()=>{
  const events={};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../sw.js'),'utf8'),{
    URL,self:{location:{origin:release.site},addEventListener:(name,fn)=>events[name]=fn}
  });
  for(const path of ['/version.json','/download/android','/api/download?platform=windows']){
    events.fetch({request:{url:release.site+path,method:'GET',mode:'navigate'},respondWith(){assert.fail('worker intercepted '+path)}});
  }
});
