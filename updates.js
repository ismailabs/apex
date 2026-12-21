'use strict';
(() => {
  if (location.protocol==='file:') return;
  const native=window.apexUpdates;
  const panel=document.createElement('dialog');
  panel.className='apexPanel';
  panel.id='updatePanel';
  panel.setAttribute('aria-labelledby','updateTitle');
  panel.innerHTML='<h2 id="updateTitle"></h2><dl><dt>Installed version</dt><dd id="currentVersion"></dd>'+
    '<dt>Latest version</dt><dd id="latestVersion"></dd></dl><p role="status" id="updateStatus"></p>'+
    '<button class="primary" id="updateNow">Update now</button><button id="updateRetry">Check again</button>'+
    '<button id="updateSkip">Later</button>';
  document.body.append(panel);
  let busy=false, checking=false, skipped, offer;
  const menu=()=>S==='menu' && !Loading.active && !$('start').hidden && $('online').hidden &&
    $('end').hidden && $('settingsPanel').hidden && $('picker').hidden && !document.hidden;
  const close=()=>{if(panel.open) panel.close()};
  const status=text=>$('updateStatus').textContent=text;
  function display() {
    if(!menu() || !offer || offer.version===skipped) return close();
    if(!native) {
      // Reload once per approved deployment, even if the CDN is still catching up.
      try {
        if(sessionStorage.apexReload===offer.version) return;
        sessionStorage.apexReload=offer.version;
        location.reload();
      } catch {}
      return;
    }
    $('updateTitle').textContent=offer.required?'Update required':'Update available';
    $('currentVersion').textContent=ApexRelease.version;
    $('latestVersion').textContent=offer.version;
    $('updateSkip').hidden=offer.required;
    status(offer.required?'Install the latest version to keep racing. Your settings will be preserved.':'A new version of Apex GP is ready.');
    if(!panel.open) panel.showModal();
  }
  async function check() {
    if(checking || busy || !menu()) return;
    checking=true;
    try {
      const manifest=await (native?native.check():ApexRelease.read());
      offer=ApexRelease.update(manifest);
    } catch { offer=null; }
    finally { checking=false; }
    // Re-test the game state after I/O. A race may already have started.
    display();
  }
  panel.oncancel=e=>{e.preventDefault(); if(!busy&&!offer?.required) $('updateSkip').click()};
  $('updateSkip').onclick=()=>{if(!busy&&!offer?.required){skipped=offer.version;close()}};
  $('updateRetry').onclick=check;
  $('updateNow').onclick=async()=>{
    if(!menu() || !offer || busy || checking) return;
    busy=true;
    for(const b of panel.querySelectorAll('button')) b.disabled=true;
    status('Preparing the update…');
    try {
      if(!await native.install(offer.version)) throw Error();
      status('Follow the system installation instructions.');
    } catch {
      status('Could not install this update. Check your connection and try again.');
    } finally {
      busy=false;
      for(const b of panel.querySelectorAll('button')) b.disabled=false;
    }
  };
  // Native dialogs keep the garage inert. Also stop global driving shortcuts.
  document.addEventListener('keydown',event=>{
    if(document.querySelector('dialog[open]')) event.stopImmediatePropagation();
  },true);
  let wasMenu=false;
  function transition() {
    const here=menu();
    if(!here && !busy) close();
    if(here && !wasMenu) void check();
    wasMenu=here;
  }
  const watch=new MutationObserver(transition);
  for(const id of ['loading','start','end','online','settingsPanel','picker'])
    watch.observe($(id),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',transition);
  for(const event of ['focus','online','apexresume']) addEventListener(event,check);
  transition();
})();
