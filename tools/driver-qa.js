// HTTP integration test: real UI, Supabase RPCs backed by disposable local Postgres.
// Use playwright-core, three@0.128.0 and @electric-sql/pglite on NODE_PATH.
'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
const {database,id}=require('./driver-db-qa');
(async()=>{
  const {db,call}=await database(),errors=[];
  const browser=await chromium.launch({executablePath:process.env.APEX_BROWSER,headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
    p.setDefaultTimeout(60000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const local='http://127.0.0.1:8000/';
    await p.exposeFunction('driverRPC',async(user,name,args)=>{
      try{return {data:await call(user,name,args)}}catch(e){console.error(e.message);return {error:e.message}}
    });
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
      if(u.pathname.endsWith('/supabase.js'))return r.fulfill({contentType:'application/javascript',body:`
        let notify;
        const current=()=>localStorage.testUser?{user:{id:localStorage.testUser,user_metadata:{}},access_token:'local'}:null;
        window.supabase={createClient(){return {
          auth:{
            onAuthStateChange(cb){notify=cb;setTimeout(()=>cb('INITIAL_SESSION',current()),5);return {data:{subscription:{}}}},
            async signInWithOAuth(){localStorage.testUser='${id(1)}';notify('SIGNED_IN',current());return {}},
            async signOut(){delete localStorage.testUser;notify('SIGNED_OUT',null);return {}},
            async getSession(){return {data:{session:current()}}}
          },
          realtime:{async setAuth(){}},
          rpc:(name,args)=>window.failSave?Promise.resolve({error:'Unavailable'}):window.driverRPC(current()?.user.id,name,args)
        }}};
      `});
      if(u.origin!==new URL(local).origin)return r.abort();
      return r.continue();
    });
    const snap=async(name)=>{
      if(!process.env.REVIEW)return;
      if(name!=='loading')await p.waitForTimeout(300);
      await p.screenshot({path:path.join(process.env.REVIEW,name+'.jpg'),quality:94});
    };
    const click=s=>p.locator(s).click();
    const ready=()=>p.waitForFunction(()=>window.Garage&&window.Paddock&&!Loading.active);
    const saved=()=>p.waitForFunction(()=>Driver.status==='saved');
    await p.goto(local,{waitUntil:'domcontentloaded'});await ready();
    await p.waitForSelector('#loginPrompt');await snap('garage');
    await click('#promptDismiss');await click('#carLabel');
    await click('#swatches [aria-label="Purple"]');await snap('paint');
    await click('#paintBack');
    assert.equal(await p.evaluate(()=>Driver.paint(0,'laferrari')),5);
    const count=await p.evaluate(()=>{
      let combinations=0,locked=0;
      for(const [i,car] of CARS.entries()){
        pick(i);
        if($('carLabel').textContent!=='Customise')throw Error('Label for '+car.id);
        if($('carLabel').disabled){locked++;if(ApexDriver.paintable.has(car.id))throw Error(car.id);continue}
        $('carLabel').click();
        for(const [number,b] of [...$('swatches').children].entries()){
          b.click();
          if(Driver.paint(0,car.id)!==number)throw Error('Missing paint '+car.id);
          const model=POOL_A[i];
          applyBodyPaint(model,number);
          if(!model.paintParts?.mats.size||model.paintParts.buffers.length!==2)throw Error('Paint at distance '+car.id+' '+model.paintParts?.mats.size+' '+model.paintParts?.buffers.length);
          if([...model.paintParts.mats.values()].some(m=>'#'+m.color.getHexString()!==ApexDriver.colours[number]))throw Error(car.id+' colour mismatch');
          combinations++;
        }
        $('originalPaint').click();
        const model=POOL_A[i];
        applyBodyPaint(model,null);
        if(Driver.paint(0,car.id)!==null||[...model.paintParts.mats.values()].some(m=>'#'+m.color.getHexString()!==car.liv.m))throw Error('Original '+car.id);
        if(car.id==='z06gt3'&&[...model.paintParts.mats.values()].filter(m=>m.map&&m.onBeforeCompile.toString().includes('decal')).length<3)throw Error('Corvette wrap');
        $('paintBack').click();
      }
      pick(1);return {combinations,locked};
    });
    assert.deepEqual(count,{combinations:180,locked:6});console.log(count);
    for(const [id,name] of [['z06gt3','corvette'],['solus','solus']]){
      await p.evaluate(id=>pick(CARS.findIndex(c=>c.id===id)),id);
      await click('#carLabel');await click('#swatches [aria-label="Purple"]');await snap(name+'-purple');
      await click('#originalPaint');await snap(name+'-original');
      await p.keyboard.press('ArrowRight');
      assert.equal(await p.getAttribute('#swatches button:first-child','aria-pressed'),'true');
      await p.keyboard.press('ArrowLeft');assert.equal(await p.getAttribute('#originalPaint','aria-pressed'),'true');
      await click('#paintBack');
    }
    await p.evaluate(()=>pick(1));
    for(const [width,height] of [[640,360],[844,390],[1023,560],[1024,559],[1024,560],[1366,768],[2560,1080]]){
      await p.setViewportSize({width,height});
      const ok=width>=1024&&height>=560;
      await p.waitForFunction(ok=>$('modeSplitBtn').hidden!==ok,ok);
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#modeList button,#tools button')].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width&&(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||r.x<0||r.right>innerWidth);
      }).map(el=>el.id)),[],'navigation '+width);
    }
    await p.setViewportSize({width:1366,height:768});
    await click('#modeSplitBtn');await click('#model2');await click('#p2car1');
    await click('#bindP1');await click('#bindList button:first-child');
    await p.keyboard.press('ArrowUp');
    assert.match(await p.textContent('#bindHelp'),/Player 2/);
    await p.keyboard.press('i');await click('#bindSave');
    assert.equal(await p.evaluate(()=>splitKeys[0].gas),'KeyI');
    await click('#bindP2');await click('#bindList button:first-child');await p.keyboard.press('k');
    await click('#bindSave');await p.reload({waitUntil:'domcontentloaded'});await ready();
    await click('#modeSplitBtn');
    assert.deepEqual(await p.evaluate(()=>splitKeys.map(k=>k.gas)),['KeyI','KeyK']);
    for(const [button,panel,name] of [['#carLabel','#splitPaint1','Red'],['#paintP2','#splitPaint2','Blue']]){
      await click(button);await click(panel+' [aria-label="'+name+'"]');await p.keyboard.press('Escape');
    }
    await snap('two-paints');
    await p.evaluate(()=>{
      // The second grid slot normally has an alternate factory livery for AI.
      const model=POOL_B[1];
      Driver.setPaint(1,'laferrari',null);
      paintPlayer(1,model,1,ALT_LIV[1]);
      if(model.finish!==CARS[1].liv.m)throw Error('Wrong P2 original colour');
      Driver.setPaint(1,'laferrari',4);
    });
    await p.evaluate(()=>{
      pickMap(1);Graphics.prefs.quality='Low';Graphics.save('quality');LAPS=5;init();
    });
    await p.waitForFunction(()=>S==='race'&&raceT>.2);
    await p.keyboard.down('i');await p.keyboard.down('k');
    await p.waitForFunction(()=>pl.spd>3&&pl2.spd>3);
    await p.keyboard.up('i');await p.keyboard.up('k');
    await snap('split-colours');
    await p.evaluate(()=>{
      paused=true;
      function pass(c,at){raceT=at;c.maxLaps=++c.laps;lapEv(c)}
      pass(pl,1);pass(pl2,1);
      if(Driver.data.laps.sepang)throw Error('Start incorrectly counted');
      respawn(pl2);pass(pl2,100);pass(pl,103.3);
      if(Driver.data.laps.sepang?.ms!==102300)throw Error('Reset leaked into best');
      pass(pl2,200.8);
      if(Driver.data.laps.sepang.ms!==100800)throw Error('P2 did not improve');
      if(pl.m.finish!==ApexDriver.colours[0]||pl2.m.finish!==ApexDriver.colours[4])throw Error('Shared paint');
      const finish=pl.m.midCar.material;
      if(pl.m.rain===pl2.m.rain||finish.color.getHex()!==0xd1d2d6)throw Error('Shared lights or tinted finish');
      for(const {m} of [pl,pl2]){
        const paint=new THREE.Color(m.finish);
        for(const part of [m.midCar,m.distant.children[0]]){
          const colours=part.geometry.attributes.color,entry=m.paintParts.buffers.find(b=>b.attribute===colours);
          if(part.material!==finish||!entry?.indices.length)throw Error('Missing distance paint');
          const pixel=new THREE.Color();
          for(const i of entry.indices)if(pixel.fromBufferAttribute(colours,i).getHex()!==paint.getHex())
            throw Error('Wrong distance colour for '+m.carId);
        }
      }
    });
    await p.evaluate(()=>{
      quitToHome();setMode(false);
      Driver.lap('classic','laferrari',33442);
      Driver.lap('classic','laferrari',33600);
    });
    await p.reload({waitUntil:'domcontentloaded'});await ready();await p.waitForSelector('#loginPrompt');
    await click('#promptLogin');await saved();
    assert.equal(await p.isVisible('#loginPrompt'),false);
    const data=await p.evaluate(()=>Driver.data);
    assert.match(data.profile.name,/^Racer \d{4}$/);
    assert.equal(data.laps.sepang.ms,100800);assert.equal(data.paints['1:laferrari'],4);assert.equal(data.paints['0:laferrari'],0);
    await click('#profileBtn');
    assert.equal(await p.locator('#personalBests .circuitFlag').count(),12);
    assert.equal(await p.locator('#personalBests .circuitFlag').first().evaluate(f=>getComputedStyle(f).stroke),'none');
    assert.equal(await p.locator('#personalBests .bestRow:has(img[src="assets/sepang.svg"]) b').textContent(),'1:40.800');
    assert.equal(await p.locator('dialog[open]').count(),0);
    assert(await p.isVisible('#modeList'));assert(!(await p.isVisible('#machine')));
    await click('#personalBests .bestRow:has(img[src="assets/sepang.svg"])');await p.waitForSelector('.lapRow');
    assert.equal(await p.locator('#trackRail .circuitFlag').count(),12);
    assert.equal(await p.locator('.trackHero h3').textContent(),'Sepang');
    async function fullscreen(){
      await p.keyboard.press('f');await p.waitForFunction(()=>!!document.fullscreenElement);
      await p.keyboard.press('f');await p.waitForFunction(()=>!document.fullscreenElement);
    }
    await fullscreen();
    await click('#profileBtn');await fullscreen();
    assert(await p.isHidden('#editDriver'));
    await click('#editProfile');await p.fill('#driverName','');await p.keyboard.press('f');
    assert.equal(await p.inputValue('#driverName'),'f');
    assert(await p.evaluate(()=>!document.fullscreenElement));
    await p.keyboard.press('Escape');assert(await p.isHidden('#editDriver'));
    await click('#editProfile');await p.fill('#driverName','Mika 27');
    for(const [selector,n] of [['#badgeIcons',20],['#badgeColours',10]]){
      const values=await p.evaluate(sel=>[...document.querySelector(sel).children].map(el=>{el.click();return el.getAttribute('aria-pressed')}),selector);
      assert.equal(values.length,n);assert(values.every(x=>x==='true'));
    }
    await click('#badgeIcons [aria-label="Racing stripes"]');await click('#badgeColours [aria-label="Yellow"]');
    await click('#saveDriver');await saved();await snap('profile');
    const centred=()=>p.evaluate(()=>{
      const badge=document.querySelector('#profileBtn .badge');
      const b=badge.getBoundingClientRect(),s=badge.querySelector('svg').getBoundingClientRect();
      return s.width>0&&Math.abs(b.left+b.width/2-s.left-s.width/2)<.6&&Math.abs(b.top+b.height/2-s.top-s.height/2)<.6;
    });
    assert(await centred(),'navigation badge must centre the icon');
    assert(await p.evaluate(()=>$('bigBadge').innerHTML===$('profileBtn').querySelector('.badge').outerHTML));
    assert(await p.isHidden('#editDriver'));await click('#editProfile');await p.evaluate(()=>{window.failSave=true});await p.fill('#driverName','Mika');await click('#saveDriver');
    await p.waitForSelector('#retryDriver');await p.evaluate(()=>{window.failSave=false});await click('#retryDriver');await saved();
    assert.equal(await p.evaluate(()=>Driver.profile.name),'Mika');
    await click('#backDriver');
    const tracks=await p.evaluate(()=>APEX_MAPS.LIST.map(m=>m.id));
    for(const [i,name,car] of [[2,'Kai','jesko'],[3,'Nova','svj'],[4,'Leon','f80'],[5,'Rio','w16']]){
      await call(id(i),'apex_sync_driver',{p_driver:id(i),p_patch:{profile:{name,icon:i,colour:i},laps:Object.fromEntries(tracks.map((t,j)=>[t,{ms:[41000,94500,72000,115000,97000,435000,104000,98000,97000,92000,102000,77000][j]+i*2012,car}]))}});
    }
    await click('#profileBtn');await click('#editProfile');
    await p.fill('#driverName',' kAi ');await click('#saveDriver');
    await p.waitForFunction(()=>$('saveNote')?.textContent.includes('taken'));
    assert.equal(await p.evaluate(()=>Driver.profile.name),'Mika');
    await click('#cancelDriver');await click('#boardBtn');await p.waitForSelector('.lapRow');
    assert.equal(new URL(p.url()).hash,'#leaderboard');
    assert.equal(await p.locator('#driverPage').evaluate(el=>el.offsetWidth),1366);
    const ordered=await p.evaluate(()=>circuitMenu.map(i=>APEX_MAPS.LIST[i].name.split(',')[0]));
    assert.deepEqual(await p.locator('#trackRail strong').allTextContents(),ordered);
    for(let i=0;i<tracks.length;i++){
      await p.locator('#trackRail button').nth(i).click();
      assert.equal(await p.locator('.trackHero h3').textContent(),ordered[i]);
      assert(await p.evaluate(()=>document.activeElement.matches('#trackRail [aria-pressed=true]')));
      assert.equal(await p.locator('.medal').count(),3);
      const names=await p.locator('.lapRow strong').allTextContents();
      assert.equal(new Set(names).size,names.length,'One place per driver at '+ordered[i]);
      if(i===0){
        assert.equal(names[0],'Mika');
        assert.match(await p.locator('.lapRow').first().textContent(),/0:33\.442/);
        assert.doesNotMatch((await p.locator('.lapRow').allTextContents()).join(' '),/0:33\.600/);
        assert.match(await p.locator('.trackHero').textContent(),/0:33\.442.*#1/);
        await snap('ranked-classic');
      }
      const winner=p.locator('.lapRow').first();
      const name=await winner.locator('strong').textContent();
      assert(name&&!(await p.locator('#trackRail').textContent()).includes(name));
      assert.equal(await p.locator('#trackRail button').nth(i).locator('b').textContent(),await winner.locator('b').last().textContent());
    }
    await p.locator('#trackRail button:has(img[src="assets/spa.svg"])').click();
    for(const width of [640,808,1024,1366,2560]){
      await p.setViewportSize({width,height:Math.max(360,Math.round(width*.56))});
      const name=await p.locator('#trackRail [aria-pressed=true] strong').evaluate(el=>[el.textContent,el.scrollWidth-el.clientWidth]);
      assert.equal(name[0],'Spa Francorchamps');assert(name[1]<=1,'Spa rail overflow '+width+'px '+name[1]);
      assert.equal(await p.locator('.trackHero h3').textContent(),'Spa Francorchamps');
      if(width===640||width===1366)await snap('spa-board-'+width);
    }
    await p.setViewportSize({width:1366,height:768});
    await p.locator('#trackRail button').nth(1).click();await snap('leaderboard');
    await p.setViewportSize({width:640,height:360});await snap('small-board');
    assert(await centred(),'compact navigation badge must centre the icon');
    await click('#backDriver');await click('#profileBtn');await snap('small-profile');
    assert.equal(await p.locator('.bestRow:has(img[src="assets/spa.svg"]) strong').textContent(),'Spa Francorchamps');
    await click('#driverOut');await p.waitForFunction(()=>!Driver.id);
    await click('#modeSingleBtn');
    assert.equal(await p.isVisible('#driverPage'),false);
    await click('#profileBtn');
    assert.deepEqual(await p.evaluate(()=>Driver.data.laps),{});
    await p.keyboard.press('Escape');
    await click('#settingsBtn');
    for(const label of ['Graphics','Controls','Camera','HUD']){
      await click('[data-tab='+label+']');
      if(label==='Graphics')for(const b of await p.locator('.qualityLevels button:visible').all())await b.click();
      if(label==='Controls')for(const b of await p.locator('.inputChoices button').all())await b.click();
      await snap('small-'+label);
    }
    await click('#settingsClose');
    await p.setViewportSize({width:1366,height:768});
    await p.evaluate(()=>{pickMap(1);pick(1);$('opponents').value='solo'});
    await click('#settingsBtn');await click('[data-tab=Graphics]');await click('#optionsGraphics .restore');
    assert.equal(await p.evaluate(()=>CircuitFX.prefs.quality),await p.evaluate(()=>CircuitFX.defaults.quality));
    if(!await p.isVisible('#circuit-quality'))await click('.circuitOptions summary');
    await p.selectOption('#circuit-quality','Medium');
    assert.equal(await p.evaluate(()=>CircuitFX.prefs.quality),'Medium');
    await snap('settings');await click('#settingsClose');
    await click('#goBtn');await p.waitForSelector('#loading:not([hidden])');await snap('loading');
    await p.waitForFunction(()=>S==='race');
    await p.keyboard.down('w');await p.waitForFunction(()=>pl.spd>15);
    await snap('chase');await p.keyboard.press('c');await p.waitForFunction(()=>pl.m.cockpit?.root.visible);await snap('cockpit');
    await p.keyboard.up('w');await p.keyboard.press('c');
    await p.setViewportSize({width:844,height:390});
    await p.evaluate(()=>{enableMobileUI();setCam(CAM_CHASE)});await snap('mobile');
    assert.deepEqual(errors,[]);console.log('Driver UI, timing, remote storage simulation, controls, resize and cameras passed');
  }finally{await browser.close();await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
