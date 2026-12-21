'use strict';
// Only the QA controller substitutes the HTTPS response. No login, update or installer is launched.
const { _electron:electron }=require('playwright-core');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'apex-update-'));
async function run(){
  const executablePath=path.resolve(__dirname,'dist/win-unpacked/ApexGP.exe');
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile],timeout:90000});
  try{
    const p=await app.firstWindow();
    p.setDefaultTimeout(90000);
    await p.waitForURL('apexgp://game/index.html');
    const assets=Object.fromEntries(['windows','android','macos-arm64','macos-x64'].map(t=>[t,{size:1,sha512:'A'.repeat(86)+'=='}]));
    await app.evaluate((_,assets)=>{
      globalThis.feed={approved:true,version:'0.5.0',mandatory:true,minimumSupportedVersion:'0.5.0',commit:'abcdef0',assets};
      globalThis.fetch=async url=>{
        if(url!=='https://apex.ismailstudio.my/version.json'||!globalThis.feed)throw Error('offline');
        if(globalThis.delay)await new Promise(done=>{globalThis.ready=done});
        return Response.json(globalThis.feed);
      };
    },assets);
    await p.reload();
    await p.waitForSelector('#updatePanel[open]');
    assert.equal(await p.textContent('#currentVersion'),'0.4.0');
    assert.equal(await p.textContent('#latestVersion'),'0.5.0');
    assert.equal(await p.isVisible('#updateSkip'),false);
    await p.keyboard.press('Escape');
    assert(await p.isVisible('#updatePanel'));
    assert(!await p.isVisible('#settingsPanel'));
    await p.click('#updateNow');
    await p.waitForFunction(()=>$('updateStatus').textContent.includes('Could not install'));
    console.log('Approved newer version blocks play, missing publisher configuration blocks install');
    await app.evaluate(()=>{globalThis.saved=globalThis.feed;globalThis.feed=null});
    await p.click('#updateRetry');
    await p.waitForSelector('#updatePanel',{state:'hidden'});
    await app.evaluate(()=>{globalThis.delay=true;globalThis.feed=globalThis.saved});
    await p.evaluate(()=>dispatchEvent(new Event('focus')));
    await p.selectOption('#opponents','solo');
    await p.click('#goBtn');
    await p.waitForFunction(()=>S==='race'&&!Loading.active);
    await app.evaluate(()=>{globalThis.delay=false;globalThis.ready()});
    await p.waitForTimeout(500);
    assert(await p.evaluate(()=>S==='race'&&!$('updatePanel').open));
    await p.keyboard.press('Escape');
    await p.click('#quitRaceBtn');
    await p.waitForSelector('#updatePanel[open]');
    console.log('Failed check restores Solo, delayed response leaves race intact, garage checks again');
    await app.evaluate(()=>{globalThis.feed.mandatory=false;globalThis.feed.minimumSupportedVersion='0.4.0'});
    await p.evaluate(()=>dispatchEvent(new Event('apexresume')));
    await p.click('#updateSkip');
    await p.waitForSelector('#updatePanel',{state:'hidden'});
    console.log('Resume and optional update passed');
  }finally{await app.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
