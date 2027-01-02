// Profile and timing screens share the existing lobby's Google session.
window.Paddock=(()=>{
  'use strict';
  const {names,colours}=ApexDriver;
  const circuits=APEX_MAPS.LIST;
  const local=location.protocol==='file:';
  const page=document.createElement('main');
  page.className='driverPage';page.id='driverPage';page.hidden=true;
  page.setAttribute('aria-labelledby','driverTitle');
  $('start').after(page);
  const tracks=circuits.map(c=>c.name.split(',')[0]);
  const carName=id=>CARS.find(c=>c.id===id)?.name||'';
  const clockText=ms=>ms==null?'—':Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
  let api,ready=local,dismissed=false,tab,chosen,rankings=[],request=0,waiting=false,unavailable=false;
  let draft,dirty=false,previousId=null;
  // Original 24-unit badges. Use the same icon set at every scale.
  const symbols=[
    ['Helmet','M3 15a9 9 0 1 1 18 0v4H5l-2-4Zm0-1h10l3-4H4m4 9 2-5'],
    ['Wheel','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 10h18M12 21v-8l-8-3m8 3 8-3'],
    ['Bolt','M14 2 4 14h7l-1 8 10-12h-7Z'],
    ['Flag','M5 21V3l14 2v10L5 13M12 4v10M5 8l14 2'],
    ['Crown','M3 6l5 4 4-7 4 7 5-4-3 11H6ZM7 20h10'],
    ['Speed','M3 18a10 10 0 1 1 18 0H3Zm9-3 6-7M6 12l-2-1m8-4V4'],
    ['Rocket','M8 16C9 9 14 4 21 3c-1 8-6 12-13 13Zm1-6H5l-2 4h5m6 1v4l-4 2v-5M4 20l2-2M15 9h.01'],
    ['Star','m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z'],
    ['Flame','M12 22C2 21 3 11 8 7c-1 5 2 5 3 3 2-3 0-6 0-8 13 9 9 19 1 20Zm0 0q-4-2 0-7 4 5 0 7'],
    ['Cat','M4 12 3 4l6 4h6l6-4-1 8q2 9-8 9t-8-9Zm4 1h.1m7.9 0h.1m-5 3 1 1 1-1'],
    ['Peak','M2 19 10 4l5 9 3-5 4 11ZM7 10l3 2 3-2'],
    ['Wing','M11 20 2 5h13l7 4-7 2H6m2 4h7l-4 5'],
    ['Turbo','M21 12a9 9 0 1 1-9-9h9v5h-9a4 4 0 1 0 4 4h-5m1 0v4'],
    ['Robot','M4 8h16v12H4ZM12 8V3m-2 0h4M8 12v2m8-2v2m-6 3h4M2 11v5m20 0v-5'],
    ['Diamond','m2 9 5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z'],
    ['Apex','M2 20 12 3l10 17h-6l-4-7-4 7Zm8 0h4'],
    ['Piston','m4 9 5-6 10 8-5 6ZM6 6l10 8m-7-1-3 4m3 3a3 3 0 1 1-6-2 3 3 0 0 1 6 2'],
    ['Owl','M4 11 2 4l8 4h4l8-4-2 7q0 8-8 10-8-2-8-10Zm4 1h1m6 0h1m-5 3 1 1 1-1'],
    ['Trophy','M7 3h10v7a5 5 0 0 1-10 0ZM7 5H3q0 6 4 6m10-6h4q0 6-4 6m-5 4v5m-5 1h10'],
    ['Racing stripes','M3 5h5l6 7-6 7H3l6-7Zm10 0h3l6 7-6 7h-3']
  ];
  function glyph(i){
    const path=(symbols[i]||symbols[0])[1];
    return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
  }
  function badge(p={}){
    const el=document.createElement('span');el.className='badge';
    el.setAttribute('aria-hidden','true');
    el.style.setProperty('--paint',colours[p.colour]||colours[0]);
    el.classList.toggle('darkInk',[2,7].includes(p.colour));el.innerHTML=glyph(p.icon);
    return el;
  }
  const add=(parent,tag,value,style)=>{
    const el=document.createElement(tag);el.className=style||'';el.textContent=value;parent.append(el);return el;
  };
  function prompt(){
    $('loginPrompt').hidden=selectedMap===WORLD_INDEX||local||!ready||dismissed||!!Driver.id||!page.hidden;
    if(!$('loginPrompt').hidden)hideInstallNotice();
  }
  $('promptDismiss').onclick=()=>{dismissed=true;prompt();scheduleInstallNotice()};
  $('promptLogin').onclick=()=>api?login():open('profile');
  async function login(){
    try{
      try{sessionStorage.setItem('apexDriverReturn',!page.hidden?tab:'garage')}catch{}
      await api.signInGoogle();
    }catch{
      if(page.hidden)open('profile');
      $('driverStatus').textContent='Sign-in failed. Check your connection and try again.';
    }
  }
  function session(user){
    ready=true;
    Driver.session(user);
    prompt();
    if(user){
      let destination;
      try{destination=sessionStorage.getItem('apexDriverReturn');sessionStorage.removeItem('apexDriverReturn')}catch{}
      if(destination==='profile'||destination==='board')open(destination);
      else if(!page.hidden&&previousId!==user.id)open(tab);
    }else if(!page.hidden&&previousId)open(tab);
    previousId=user?.id||null;
  }
  function status(){
    if(page.hidden)return;
    const label=$('driverStatus');
    const message=Driver.nameTaken?'Name already taken. Choose another in Profile.':
      Driver.temporary?'Browser storage is unavailable. Keep this tab open.':
      Driver.id?({syncing:'Syncing…',offline:'Saved on this device. Sync pending.',saved:'Synced with your account'})[Driver.status]:
      local?'Open the web game to sign in and sync.':!ready?'Checking sign-in…':
      !api?'Offline. Reload when connected.':'Guest progress stays on this device until you sign in.';
    label.textContent=message;
    $('retryDriver').hidden=Driver.status!=='offline';
  }
  function open(view,track=selectedMap){
    request++;tab=view;dirty=false;hideInstallNotice();
    page.dataset.view=view;
    page.innerHTML='<header><button id="backDriver">‹ &nbsp; Back</button><h2 id="driverTitle"></h2><span id="driverStatus" role="status"></span><button id="retryDriver" hidden>Retry</button></header><div id="driverContent"></div>';
    $('driverTitle').textContent=view==='board'?'Leaderboard':'Driver profile';
    $('backDriver').onclick=close;$('retryDriver').onclick=()=>Driver.sync();
    page.hidden=false;
    $('start').classList.add('showDriver');
    selectTab();
    const fragment=view==='board'?'#leaderboard':'#profile';
    if(location.hash!==fragment){
      try{history[route()?'replaceState':'pushState'](null,'',fragment)}catch{}
    }
    prompt();status();
    if(view==='board'){chosen=track;rankings=[];loadBoard()}
    else profile();
  }
  function selectTab(){
    for(const [id,active] of [['modeSingleBtn',!tab&&!splitMode],['modeSplitBtn',!tab&&splitMode],
      ['profileBtn',tab==='profile'],['boardBtn',tab==='board']]){
      $(id).classList.toggle('on',active);
      $(id).setAttribute('aria-pressed',active);
    }
  }
  function close(){
    if(page.hidden)return;
    request++;tab=null;dirty=false;page.hidden=true;
    page.replaceChildren();
    $('start').classList.remove('showDriver');
    if(route())try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    selectTab();prompt();Garage.invalidate();
    $(splitMode?'modeSplitBtn':'modeSingleBtn').focus({preventScroll:true});
  }
  function route(){return location.hash==='#leaderboard'?'board':location.hash==='#profile'?'profile':null}
  function navigate(){
    if(S!=='menu'||!$('online').hidden||$('start').hidden||!$('paintShop').hidden||!$('picker').hidden)return;
    const view=route();
    if(!view)close();else if(view!==tab)open(view);
  }
  window.addEventListener('hashchange',navigate);
  document.addEventListener('keydown',e=>{
    if(page.hidden||!$('settingsPanel').hidden||e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();
    if($('editProfile')&&!$('editDriver').hidden)$('cancelDriver').click();
    else close();
  });
  for(const id of ['modeSingleBtn','modeSplitBtn','onlineBtn'])$(id).addEventListener('click',close,true);
  $('profileBtn').onclick=()=>{if(tab!=='profile')open('profile')};
  $('boardBtn').onclick=()=>{if(tab!=='board')open('board')};
  function trackName(parent,tag,i){
    const name=add(parent,tag,'');
    name.innerHTML=circuitFlag(circuits[i].id);
    name.append(tracks[i]);name.title=circuits[i].fullName||circuits[i].name;
    return name;
  }
  function personalBests(){
    const list=$('personalBests');list.replaceChildren();
    add(list,'h3','Personal bests');
    for(const i of circuitMenu){
      const c=circuits[i];
      const best=Driver.data.laps[c.id];
      const row=add(list,'button','','bestRow');
      row.title='Open '+tracks[i]+' leaderboard';
      const img=add(row,'img','');img.src='assets/'+c.id+'.svg';img.alt='';
      const detail=add(row,'span','');trackName(detail,'strong',i);
      if(best)add(detail,'small',carName(best.car));
      add(row,'b',clockText(best?.ms));
      row.onclick=()=>open('board',i);
    }
  }
  function profile(){
    const box=$('driverContent');
    box.innerHTML='<div id="driverDetails"><section id="licence"><small>APEX GP &nbsp; / &nbsp; DRIVER</small><div id="bigBadge"></div><strong id="licenceName"></strong><span id="licenceStats"></span></section><div id="editDriver"></div></div><section id="personalBests" aria-label="Personal bests"></section>';
    personalBests();
    const editor=$('editDriver');
    draft={...Driver.profile};dirty=false;
    if(!Driver.id){
      add(editor,'h3','Save your progress');
      add(editor,'p','Sign in to choose a driver name and avatar. Your best laps and car colours will follow you across devices.');
      if(api){
        const button=add(editor,'button','Sign in with Google','saveDriver');
        button.innerHTML='<img src="google-logo.svg" alt="">Sign in with Google';button.onclick=login;
      }
      add(editor,'button','View leaderboard').onclick=()=>open('board');
    }else{
      const edit=add($('licence'),'button','');
      edit.id='editProfile';edit.title='Edit profile';edit.setAttribute('aria-label',edit.title);
      edit.setAttribute('aria-controls','editDriver');
      edit.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg>';
      const actions=add($('driverDetails'),'div','','profileActions');
      const out=add(actions,'button','Sign out');out.id='driverOut';
      const message=add(actions,'span','');message.setAttribute('role','status');
      function editing(active,focus=true){
        editor.hidden=!active;actions.hidden=active;
        edit.setAttribute('aria-expanded',active);
        draft={...Driver.profile};dirty=false;
        $('driverName').value=draft.name;$('saveNote').textContent=message.textContent='';
        preview();
        if(focus)(active?$('driverName'):edit).focus();
      }
      edit.onclick=()=>editing(editor.hidden);
      editor.innerHTML='<label for="driverName">Public driver name</label><input id="driverName" maxlength="24" autocomplete="off" spellcheck="false" required><label>Icon</label><div id="badgeIcons" role="group" aria-label="Icon"></div><label>Colour</label><div id="badgeColours" role="group" aria-label="Colour"></div><div class="saveRow"><button class="saveDriver" id="saveDriver">Save profile</button><button id="cancelDriver">Cancel</button><span role="status" id="saveNote"></span></div>';
      if(Driver.nameTaken)message.textContent='That name is taken.';
      $('cancelDriver').onclick=()=>{Driver.dismissNameError();editing(false)};
      editing(false,false);
      function change(){dirty=true;$('saveNote').textContent='';preview()}
      $('driverName').oninput=e=>{draft.name=e.target.value;change()};
      for(const [key,labels,group] of [['icon',symbols.map(x=>x[0]),'badgeIcons'],['colour',names,'badgeColours']]){
        labels.forEach((label,i)=>{
          const b=add($(group),'button','');
          b.title=label;b.setAttribute('aria-label',label);
          if(key==='icon')b.innerHTML=glyph(i);else b.style.setProperty('--colour',colours[i]);
          b.onclick=()=>{draft[key]=i;change()};
        });
      }
      $('saveDriver').onclick=()=>{
        if(!Driver.setProfile(draft.name,draft.icon,draft.colour)){
          $('saveNote').textContent='Enter a driver name.';$('driverName').focus();return;
        }
        editing(false);
      };
      $('driverName').onkeydown=e=>{if(e.key==='Enter')$('saveDriver').click()};
      $('driverOut').onclick=async()=>{
        try{await api.signOut()}catch{message.textContent='Sign-out failed. Try again.'}
      };
    }
    preview();
  }
  function preview(){
    $('bigBadge').replaceChildren(badge(draft));
    $('licenceName').textContent=Driver.id?draft.name.trim()||'Racer':'Guest';
    $('licenceStats').textContent=circuits.filter(c=>Driver.data.laps[c.id]).length+' / '+circuits.length+' circuits timed';
    if(Driver.id&&$('badgeIcons')){
      for(const [group,n] of [['badgeIcons',draft.icon],['badgeColours',draft.colour]])
        [...$(group).children].forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
    }
  }
  async function loadBoard(){
    const ticket=++request;waiting=!!api;unavailable=!api;drawBoard();
    if(!api)return;
    try{
      const result=await api.driverRpc('apex_leaderboard');
      if(ticket!==request)return;
      if(!Array.isArray(result))throw Error('No timing data');
      rankings=result;
    }catch{if(ticket!==request)return;unavailable=true}
    waiting=false;drawBoard();
  }
  function drawBoard(){
    const box=$('driverContent');
    const scroll=$('trackRail')?.scrollTop||0;
    box.innerHTML='<nav id="trackRail" aria-label="Circuits"></nav><section id="standings" aria-live="polite"></section>';
    const rail=$('trackRail');
    for(const i of circuitMenu){
      const c=circuits[i];
      const best=rankings.find(r=>r.track===c.id);
      const b=add(rail,'button','');b.setAttribute('aria-pressed',chosen===i);
      const img=add(b,'img','');img.src='assets/'+c.id+'.svg';img.alt='';
      const group=add(b,'span','');trackName(group,'strong',i);
      if(best)add(b,'b',clockText(best.ms));
      else if(Driver.data.laps[c.id])add(group,'small',clockText(Driver.data.laps[c.id].ms));
      b.onclick=()=>{chosen=i;drawBoard();railFocus()};
    }
    rail.scrollTop=scroll;
    const c=circuits[chosen],rows=rankings.filter(r=>r.track===c.id);
    const mine=rows.find(r=>r.mine),localBest=Driver.data.laps[c.id];
    const bestMs=Math.min(localBest?.ms??Infinity,mine?.ms??Infinity);
    const panel=$('standings');
    const top=add(panel,'div','','trackHero');
    top.style.setProperty('--track','url("assets/'+c.id+'.svg")');
    add(top,'small',circuitDistances[chosen]+'   /   Fastest lap');
    trackName(top,'h3',chosen);
    add(top,'span','Personal best   '+clockText(Number.isFinite(bestMs)?bestMs:null)+(mine&&mine.ms===bestMs?'   ·   #'+mine.rank:''));
    const list=add(panel,'div','','lapRows');
    if(waiting||unavailable||!rows.length){
      const info=add(list,'div','','timingNote');
      add(info,'strong',waiting?'Loading times…':unavailable?'Global times unavailable':'Set the first lap');
      add(info,'p',waiting?'Checking the timing board.':unavailable?'Personal bests on this device are still available.':'Complete a lap without resetting your car. Sign in to post your best time.');
      if(unavailable&&api)add(info,'button','Try again').onclick=loadBoard;
      if(!waiting&&!Driver.id&&api)add(info,'button','Sign in with Google').onclick=login;
    }else{
      const h=add(list,'div','','lapLabels');for(const title of ['Rank','Driver','Car','Lap time'])add(h,'span',title);
      for(const player of rows){
        const row=add(list,'div','','lapRow'+(player.mine?' mine':''));
        const rank=add(row,'b',player.rank);
        if(player.rank<=3){rank.className='medal place'+player.rank;rank.innerHTML=glyph(4)+' '+player.rank}
        const driver=add(row,'span','');driver.append(badge(player));add(driver,'strong',player.name);
        add(row,'small',carName(player.car));add(row,'b',clockText(player.ms));
      }
    }
    rail.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function railFocus(){$('trackRail').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
  window.addEventListener('apex-driver',()=>{
    const btn=$('profileBtn');
    if(!btn.original)btn.original=btn.innerHTML;
    if(Driver.id)btn.replaceChildren(badge(Driver.profile),'Profile');else btn.innerHTML=btn.original;
    if(page.hidden)return;
    status();
    if(tab==='profile'){
      if(!!Driver.id!==!!$('driverName'))profile();
      else if(Driver.nameTaken&&!dirty&&$('editDriver')?.hidden){
        $('editProfile').click();
        $('driverName').value=Driver.nameTaken;
        $('driverName').dispatchEvent(new Event('input'));
        $('saveNote').textContent='Name taken. Try another.';
        $('driverName').select();
      }
      else{
        personalBests();
        if(!dirty){draft={...Driver.profile};if($('driverName'))$('driverName').value=draft.name;preview()}
      }
    }else if(Driver.status==='saved')loadBoard();
  });
  if(!local)setTimeout(()=>{if(!ready){ready=true;prompt();if(!page.hidden)status()}},5000);
  navigate();
  return {close,badge,refreshPrompt:prompt,get active(){return !page.hidden},connect(service){
    api=service;Driver.connect(api.driverRpc);
    if(!page.hidden&&!Driver.id)open(tab);
  },session};
})();
