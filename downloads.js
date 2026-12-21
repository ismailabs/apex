'use strict';
(() => {
  const nav=$('downloadsBtn');
  const hosted=/^https?:$/.test(location.protocol);
  const installed=window.apexUpdates || navigator.standalone ||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;
  if(!hosted || installed) nav.hidden=true;

  if(hosted && window.isSecureContext && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
  if(nav.hidden) return;

  const invite=document.createElement('dialog');
  invite.className='apexPanel';
  invite.id='installNotice';
  invite.setAttribute('aria-labelledby','installTitle');
  invite.innerHTML=`<img src="./favicon.svg" width="56" height="56" alt="">
    <h2 id="installTitle">Install Apex GP</h2>
    <p>Race offline in Solo or join friends Online.<br>Free for Android, Windows and macOS.</p>
    <button id="installAction" class="primary">Install Apex GP</button>
    <button id="installDismiss">Continue in browser</button>`;
  const page=document.createElement('dialog');
  page.className='apexPanel';
  page.id='downloads';
  page.setAttribute('aria-labelledby','downloadsTitle');
  page.innerHTML=`<header><div class="wordmark"><img src="./favicon.svg" alt="">APEX <em>GP</em></div>
    <button id="downloadsBack">‹ &nbsp; Back to garage</button></header>
    <section><div id="gridPhoto" aria-hidden="true"></div>
    <div class="downloadIntro"><span>Take the grid with you</span>
    <h2 id="downloadsTitle">Download Apex GP</h2>
    <b>12 cars &nbsp; · &nbsp; 8 circuits &nbsp; · &nbsp; One game</b></div>
    <div id="platforms" role="group" aria-label="Platform">
      <button data-os="android">Android <small>APK</small></button>
      <button data-os="windows">Windows <small>EXE</small></button>
      <button data-os="macos">macOS <small>ZIP</small></button>
    </div>
    <div id="macChoice" hidden role="group" aria-label="Mac processor">
      <button data-chip="arm64">Apple silicon</button><button data-chip="x64">Intel</button>
    </div>
    <div id="downloadRow"><div><strong id="platformTitle"></strong>
      <div id="platformDetail"></div></div>
      <a class="primary" id="downloadLink"></a></div>
    <p id="downloadMessage" role="status"></p></section>`;
  document.body.append(invite,page);
  const platforms={
    android:['Android','Android 8 or later'],
    windows:['Windows','64-bit Windows installer'],
    macos:['macOS','Mac application archive']
  };
  let selected=/Android/i.test(navigator.userAgent)?'android':/Mac/i.test(navigator.platform)?'macos':'windows';
  let chip='arm64', manifest=null;
  function render() {
    const mac=selected==='macos';
    const target=mac?'macos-'+chip:selected;
    const [name,detail]=platforms[selected];
    for(const b of page.querySelectorAll('[data-os]')) b.setAttribute('aria-pressed',b.dataset.os===selected);
    for(const b of page.querySelectorAll('[data-chip]')) b.setAttribute('aria-pressed',b.dataset.chip===chip);
    $('macChoice').hidden=!mac;
    $('platformTitle').textContent='Apex GP for '+name;
    $('platformDetail').textContent='Free to play · '+detail;
    const link=$('downloadLink');
    link.textContent='Download for '+(mac?(chip==='arm64'?'Apple silicon':'Intel'):name);
    if(ApexRelease.approved(manifest)){
      link.href='/download/'+target;
      link.removeAttribute('aria-disabled');
      $('downloadMessage').textContent=(manifest.preview && location.hostname==='127.0.0.1'?'Private test build ':'Version ')+manifest.version+' · '+(manifest.assets[target].size/1048576).toFixed(1)+' MB · Open the download to install.';
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled','true');
      $('downloadMessage').textContent=manifest===null?'Checking availability…':manifest===false?
        'Unable to check downloads. Reopen this page when connected.':'The first release is coming soon. You can race in your browser now.';
    }
  }
  for(const b of page.querySelectorAll('[data-os]')) b.onclick=()=>{selected=b.dataset.os;render()};
  for(const b of page.querySelectorAll('[data-chip]')) b.onclick=()=>{chip=b.dataset.chip;render()};
  async function show() {
    invite.close();
    manifest=null;
    render();
    page.showModal();
    try {manifest=await ApexRelease.read()} catch {manifest=false}
    render();
  }
  nav.onclick=$('installAction').onclick=show;
  $('installDismiss').onclick=()=>invite.close();
  $('downloadsBack').onclick=()=>page.close();
  page.onclose=()=>nav.focus();
  function syncGarage(){
    if($('start').hidden || Loading.active) {invite.close();page.close()}
    else if(first) {
      first=false;
      if(!location.hash.includes('access_token=') && !new URLSearchParams(location.search).has('code')) invite.showModal();
    }
  }
  let first=true;
  const watch=new MutationObserver(syncGarage);
  for(const id of ['loading','start']) watch.observe($(id),{attributes:true,attributeFilter:['hidden']});
  syncGarage();
})();
