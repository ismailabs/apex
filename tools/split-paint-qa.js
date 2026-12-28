'use strict';
// Serve on port 8000. Freeze idle rotation so the untouched half can be compared pixel for pixel.
const playwright=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const engine=process.env.APEX_ENGINE||'chromium';
  const browser=await playwright[engine].launch(engine==='chromium'?{executablePath:process.env.APEX_BROWSER}:{});
  try{
    const p=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.pathname.endsWith('/three.min.js'))return r.fulfill({path:require.resolve('three'),contentType:'application/javascript'});
      return u.hostname==='127.0.0.1'?r.continue():r.abort();
    });
    await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.Garage&&!Loading.active);
    await p.evaluate(()=>document.fonts.ready.then(()=>true));
    const click=id=>p.locator(id).click();
    const shot=async name=>{
      if(process.env.REVIEW)await p.screenshot({path:path.join(process.env.REVIEW,name+'.png')});
    };
    const drag=async x=>{
      await p.mouse.move(x,380);await p.mouse.down();await p.mouse.move(x+60,380,{steps:4});await p.mouse.up();
    };
    const half=async right=>{
      await p.mouse.move(0,0);
      return p.screenshot({clip:{x:right?684:0,y:78,width:682,height:530}});
    };
    const same=async(right,before)=>assert(before.equals(await half(right)),'Unexpected change to Player '+(right?2:1));
    const colours=()=>p.evaluate(()=>[0,1].map(slot=>Driver.paint(slot,'laferrari')));
    const rich=await p.evaluate(()=>richSelect);
    const glyph=()=>rich?p.locator('.opponentSetting:visible .rivalGlyph svg path').getAttribute('d'):
      p.locator('.opponentSetting:visible select').evaluate(s=>s.selectedOptions[0].textContent.split(' ')[0]);
    const choose=async value=>{
      if(!rich)return p.selectOption('#splitRivals',value);
      await click('#splitRivals');await click('#splitRivals option[value='+value+']');
    };
    const robot=await glyph();
    await click('#modeSplitBtn');
    await p.evaluate(()=>{pick(1);pickP2(1)});
    assert.equal(await glyph(),robot);
    let duel;
    if(rich){
      await click('#splitRivals');
      await p.waitForSelector('#splitRivals:open');
      const cards=await p.locator('#splitRivals option').evaluateAll(options=>options.map(o=>{
        const r=o.getBoundingClientRect(),icon=o.querySelector('svg');
        return {label:o.textContent,path:icon.querySelector('path').getAttribute('d'),
          width:icon.getBoundingClientRect().width,x:r.x,y:r.y};
      }));
      assert.deepEqual(cards.map(c=>c.label),['AI','1v1']);
      assert.equal(cards[0].path,robot);assert.notEqual(cards[1].path,robot);
      assert(cards.every(c=>c.width===26)&&cards[1].x>cards[0].x&&cards[1].y===cards[0].y);
      duel=cards[1].path;
      await shot('rivals-open');
      await p.keyboard.press('End');await p.keyboard.press('Enter');
    }else{
      assert.deepEqual(await p.locator('#splitRivals option').allTextContents(),['🤖 AI','👥 1v1']);
      duel='👥';
      await choose('duel');
    }
    assert.equal(await p.inputValue('#splitRivals'),'duel');
    assert.equal(await glyph(),duel);assert(await p.isHidden('#diffLabel'));
    await shot('rivals-1v1');
    await click('#modeSingleBtn');
    assert.equal(await glyph(),robot);assert(await p.isVisible('#diffLabel'));
    await click('#modeSplitBtn');
    assert.equal(await glyph(),duel);
    await choose('ai');
    assert.equal(await glyph(),robot);assert(await p.isVisible('#diffLabel'));
    const right=await half(true);
    await click('#carLabel');
    await click('#splitPaint1 [aria-label="Blue"]');
    await same(true,right);await shot('customise-left');
    await drag(300);await same(true,right);
    await click('#nextP2');assert(await p.isVisible('#splitPaint1'));
    await click('#prevP2');await click('#splitPaint1 .paintHeading button');
    const left=await half(false);
    await click('#paintP2');
    await click('#splitPaint2 [aria-label="Yellow"]');
    await same(false,left);await shot('customise-right');
    await drag(1000);await same(false,left);
    await click('#carLabel');
    await p.keyboard.press('ArrowRight');assert.deepEqual(await colours(),[5,2]);
    await click('#splitPaint2 .factoryPaint');assert.deepEqual(await colours(),[5,null]);
    assert(await p.evaluate(()=>document.activeElement===$('splitPaint2').querySelector('.factoryPaint')));
    await p.keyboard.press('ArrowLeft');assert.deepEqual(await colours(),[5,9]);
    await p.keyboard.press('Escape');
    assert(await p.isVisible('#splitPaint1'));assert(await p.isVisible('#paintP2'));
    assert.equal(await p.evaluate(()=>document.activeElement.id),'paintP2');
    await click('#paintP2');await click('#splitPaint2 [aria-label="Orange"]');
    for(const [width,height] of [[1366,768],[1024,560],[1025,768],[1920,1080],[2560,1080],[1024,1366]]){
      await p.setViewportSize({width,height});
      await shot('customise-both-'+width+'x'+height);
      const problems=await p.evaluate(()=>{
        const bad=[];
        const picker=$('splitRivals'),box=picker.getBoundingClientRect();
        const icon=picker.previousElementSibling.querySelector('svg')?.getBoundingClientRect();
        if((richSelect?(!icon?.width||icon.right>box.left):!picker.previousElementSibling.hidden)||
           box.right>picker.parentElement.getBoundingClientRect().right+.5||
           !picker.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))
          bad.push('rivals control clipped or obscured');
        const modes=$('modeList').getBoundingClientRect();
        if(modes.bottom>$('bindP1').getBoundingClientRect().top)bad.push('navigation overlaps controls');
        for(const n of [1,2]){
          const panel=$('splitPaint'+n),buttons=panel.querySelectorAll('button');
          if(buttons.length!==12||panel.hidden||panel.querySelectorAll('[aria-pressed=true]').length!==1)bad.push('wrong palette');
          for(const b of buttons){
            const r=b.getBoundingClientRect();
            if(r.left<(n-1)*innerWidth/2||r.right>n*innerWidth/2||r.bottom>$('gridSetup').getBoundingClientRect().top||
              !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||b.scrollWidth>b.clientWidth+1)
              bad.push([n,b.title||b.textContent,r.toJSON()]);
          }
        }
        return bad;
      });
      assert.deepEqual(problems,[],width+'x'+height+' '+JSON.stringify(problems));
    }
    await p.evaluate(()=>pick(CARS.findIndex(c=>!ApexDriver.paintable.has(c.id))));
    assert(await p.isDisabled('#carLabel'));assert(await p.isHidden('#splitPaint1'));assert(await p.isVisible('#splitPaint2'));
    await p.setViewportSize({width:1023,height:560});
    await p.waitForFunction(()=>!splitMode);
    assert.equal(await p.locator('.splitPaint:visible').count(),0);
    await p.evaluate(()=>pick(1));
    await click('#carLabel');assert(await p.isVisible('#paintShop'));await click('#paintBack');
    assert(await p.isVisible('#carLabel'));assert.deepEqual(await colours(),[5,1]);
    await p.setViewportSize({width:1280,height:720});
    await click('#modeSplitBtn');
    await p.evaluate(()=>{
      pickMap(0);
      const tex=Garage.gpuRoots()[0].background;
      window.garageBefore={tex,pixels:tex.image.toDataURL(),disposed:false};
      tex.addEventListener('dispose',()=>{garageBefore.disposed=true});
    });
    await click('#carLabel');await click('#paintP2');await click('#goBtn');
    await p.waitForFunction(()=>S==='race'&&!Loading.active,null,{timeout:90000});
    assert(await p.evaluate(()=>splitRace&&cars.length===32&&pl.m.finish===ApexDriver.colours[5]&&
      pl2.m.finish===ApexDriver.colours[1]&&$('splitPaint1').hidden&&$('splitPaint2').hidden));
    assert(await p.evaluate(()=>!Garage.gpuRoots()[0].background&&garageBefore.disposed&&
      garageBefore.tex.image.width===1&&!renderer.properties.get(garageBefore.tex).__webglTexture));
    await p.evaluate(()=>quitToHome());
    await p.waitForFunction(()=>Garage.gpuRoots()[0].background?.image.width===1920);
    assert(await p.evaluate(()=>Garage.gpuRoots()[0].background.image.toDataURL()===garageBefore.pixels));
    assert(await p.isVisible('#carLabel'));assert(await p.isVisible('#paintP2'));
    await p.setViewportSize({width:1024,height:560});
    await choose('duel');
    assert.equal(await glyph(),duel);assert(await p.isHidden('#diffLabel'));
    await shot('rivals-minimum');
    await click('#goBtn');
    await p.waitForFunction(()=>S==='race'&&!Loading.active,null,{timeout:90000});
    assert(await p.evaluate(()=>splitRace&&splitNoAiRace&&cars.length===2&&cars.every(c=>c.isP)));
    await p.evaluate(()=>quitToHome());
    assert.deepEqual(errors,[]);
    console.log('Split garage passed. Illustrated rivals, AI and 1v1 grids, independent previews, rotation, car changes, both trays, keyboard, resize, solo and return.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
