'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('../windows/node_modules/playwright-core');
const {preview,digest}=require('./download-preview.cjs');
const out=path.join(require('node:os').tmpdir(),'apex-download-qa');
fs.mkdirSync(out,{recursive:true});

async function run() {
  const {server,base,manifest}=await preview();
  let browser;
  try {
    for(const [target,asset] of Object.entries(manifest.assets)){
      const response=await fetch(base+'/download/'+target);
      assert.equal(response.status,200);
      assert.match(response.headers.get('content-disposition'),/^attachment/);
      assert.equal(+response.headers.get('content-length'),asset.size);
      assert.equal(await digest(response.body),asset.sha512);
      console.log(target,asset.size,'bytes match');
    }
    browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
    const errors=[];
    async function setup(mobile=false) {
      const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},
        isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
      p.setDefaultTimeout(90000);
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      await p.route('https://**/*',route=>{
        const name=path.basename(new URL(route.request().url()).pathname);
        if(['three.min.js','peerjs.min.js','supabase.js'].includes(name))
          return route.fulfill({path:path.resolve('windows/game/vendor',name),headers:{'Access-Control-Allow-Origin':'*'}});
        return route.abort();
      });
      return p;
    }
    const p=await setup();
    await p.goto(base);
    await p.waitForSelector('#installNotice[open]');
    await p.screenshot({path:path.join(out,'install.png')});
    await p.click('#installAction');
    await p.waitForSelector('#downloadLink[href]');
    for(const target of Object.keys(manifest.assets)) {
      const [name,chip]=target.split('-');
      await p.click('[data-os="'+name+'"]');
      if(chip) await p.click('[data-chip="'+chip+'"]');
      assert.equal(await p.getAttribute('#downloadLink','href'),'/download/'+target);
    }
    await p.screenshot({path:path.join(out,'downloads.png')});
    await p.keyboard.press('Escape');
    await p.waitForSelector('#downloads',{state:'hidden'});
    for (const [width,height] of [[640,360],[844,390],[1024,560],[1280,720],[2560,1080]]) {
      await p.setViewportSize({width,height});
      const check=selector=>p.evaluate(selector=>Array.from(document.querySelectorAll(selector)).filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width && (r.top<0 || r.left<0 || r.bottom>innerHeight || r.right>innerWidth ||
          !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
      }).map(el=>el.id||el.textContent),selector);
      if(width===640) await p.screenshot({path:path.join(out,'small.png')});
      assert.deepEqual(await check('#modeList button,#tools button'),[],width+' garage');
      await p.click('#downloadsBtn');
      await p.waitForSelector('#downloadLink[href]');
      if(width===640) await p.screenshot({path:path.join(out,'compact.png')});
      assert.deepEqual(await check('#downloads button,#downloadLink'),[],width+' downloads');
      await p.click('#downloadsBack');
    }
    console.log('Download layout passed',out);
    await p.setViewportSize({width:1024,height:560});
    await p.reload();
    await p.click('#installDismiss');
    assert(!await p.isVisible('#installNotice'));
    await p.route('**/version.json',r=>r.fulfill({json:{approved:false,version:null}}));
    await p.click('#downloadsBtn');
    await p.waitForFunction(()=>$('downloadMessage').textContent.includes('coming soon'));
    assert.equal(await p.getAttribute('#downloadLink','href'),null);
    await p.click('#downloadsBack');
    await p.unroute('**/version.json');
    manifest.version='0.5.0';
    await p.evaluate(()=>dispatchEvent(new Event('focus')));
    await p.waitForEvent('domcontentloaded');
    await p.waitForFunction(()=>sessionStorage.apexReload==='0.5.0' && $('installNotice')?.open);
    await p.click('#installDismiss');
    await p.close();
    console.log('Fresh prompts, unpublished channel and browser reload passed');
    manifest.version='0.4.0';
    const phone=await setup(true);
    await phone.addInitScript(()=>{
      window.locks=[];
      screen.orientation.lock=async mode=>{window.locks.push(mode);throw Error('Denied')};
    });
    await phone.goto(base);
    await phone.tap('#installDismiss');
    await phone.waitForSelector('#rotateWarn');
    await phone.waitForFunction(()=>window.locks.includes('landscape'));
    await phone.setViewportSize({width:844,height:390});
    await phone.waitForSelector('#rotateWarn',{state:'hidden'});
    await phone.close();
    console.log('Gesture, landscape request and rotation fallback passed');
    assert.deepEqual(errors,[]);
  } finally {if(browser) await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
