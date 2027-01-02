// Run via playwright-cli run-code --filename=tools/circuit-laps.js
// with the game served on port 8000. Feed controls into the real player
// slots. The game owns positions, lap validation, standings and results.
async page => {
  const errors = [], results = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width:1366, height:768});
  await page.addInitScript(() => {
    if (location.protocol === 'http:') {
      localStorage.setItem('apexCircuitGraphics1',JSON.stringify({mode:'Adaptive'}));
    }
  });
  await page.goto('http://127.0.0.1:8000/', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => typeof S !== 'undefined' && !Loading.active);

  for (const id of await page.evaluate(()=>APEX_MAPS.LIST.map(m=>m.id))) {
    for (const mode of ['solo','grid','split']) {
      const run = await page.evaluate(async ([id,mode]) => {
        const frame = () => new Promise(requestAnimationFrame);
        if (S !== 'menu') quitToHome();
        setMode(mode === 'split');
        pickMap(APEX_MAPS.LIST.findIndex(m => m.id === id));
        $('opponents').value = mode === 'solo' ? 'solo' : 'ai';
        $('splitRivals').value='ai';$('splitRivals').onchange();
        $('lapCount').value = '1';
        startRace();
        while (S === 'menu' || Loading.active) await frame();
        if(S==='count')cd=.01;
        if(!CircuitFX.active||!CircuitFX.prefs.mode||!CircuitLight[id])throw Error('Circuit not active '+id);
        while (S !== 'race') await frame();
        const controls = playerInput, reset = respawn;
        let resets = 0;
        const visits = cars.map(() => new Set());
        playerInput = n => ai(n ? pl2 : pl, STEP);
        respawn = c => { resets++; reset(c); };
        try {
          for (let k=0; k<N*30 && cars.some(c => !c.done); k++) {
            step(STEP);
            if (!(k%20)) cars.forEach((c,i) => visits[i].add(Math.floor(c.idx*64/N)));
            if (!(k%1200)){
              setCam((k/1200)%2?CAM_COCKPIT:CAM_CHASE);
              await frame();
            }
          }
          return {
            id:activeMap.id, mode, resets, state:S, lost:renderer.getContext().isContextLost(),
            sectors:Math.min(...visits.map(v => v.size)),
            finishers:cars.filter(c => c.done && c.best > 0 && isFinite(c.best)).length,
            playerTimes:cars.filter(c => c.isP).map(c => c.best)
          };
        } finally {
          playerInput = controls;
          respawn = reset;
          quitToHome();
        }
      }, [id,mode]);
      if (run.lost || run.id !== id || run.state !== 'end' || run.sectors !== 64 || run.resets ||
          run.finishers !== (mode === 'solo' ? 1 : 32) ||
          run.playerTimes.length !== (mode === 'split' ? 2 : 1)) {
        throw Error(JSON.stringify(run));
      }
      console.log(JSON.stringify(run));results.push(run);
    }
  }
  if (errors.length) throw Error(errors.join('\n'));
  return results;
}
