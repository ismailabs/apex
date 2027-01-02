// Shared by the file launch, website and numerical tests. No network work in the physics tick.
(function(root){
  'use strict';
  const names=['Red','Orange','Yellow','Green','Blue','Purple','Pink','White','Grey','Black'];
  const colours=['#ea1226','#ff6909','#ffcf08','#00ad62','#1764ed','#8936db','#ff519b','#f0f4fa','#818993','#12141a'];
  const paintable=new Set('499p laferrari chiron jesko svj valkyrie m720s rb17 solus f80 z06gt3 terzo bolide huayra evija neverar owl fulminea'.split(' '));
  const validPaint=n=>Number.isInteger(n)&&n>=0&&n<10;
  const paintKey=(slot,car)=>slot+':'+car;
  const empty=()=>({paints:{},laps:{}});
  const profileDefault=()=>({name:'Racer',icon:0,colour:0});
  function merge(base,patch){
    const result={paints:{...base.paints,...patch.paints},laps:{...base.laps}};
    for(const [id,time] of Object.entries(patch.laps||{})){
      if(time.ms>0&&(!result.laps[id]||time.ms<result.laps[id].ms))result.laps[id]=time;
    }
    if(base.profile||patch.profile)result.profile=patch.profile||base.profile;
    return result;
  }
  // Personal bests still drive the profile. Keep all distinct lap times
  // separately until acknowledged, including guest laps and offline finishes.
  function queue(base,patch){
    const result=merge(base,patch);
    const runs={...base.runs},incoming={...patch.runs};
    // A pending save from the previous version contains only the best.
    // Keep it in the queue if the driver improves before first sync.
    for(const [track,lap] of Object.entries(patch.laps||{}))incoming[track]??=[lap];
    for(const [track,laps] of Object.entries(incoming)){
      const byTime=new Map();
      for(const lap of [...(runs[track]||[]),...laps])byTime.set(lap.ms,lap);
      runs[track]=[...byTime.values()].sort((a,b)=>a.ms-b.ms);
    }
    if(Object.keys(runs).length)result.runs=runs;
    return result;
  }
  function create(storage,notify=()=>{}){
    const prefix='apexDriver1.';
    let account=null,cloud,delay=2000,retry,work,version=0,temporary=false;
    function read(id){
      try{return JSON.parse(storage.getItem(prefix+id))||{}}catch{return {}}
    }
    function write(id,obj){
      try{storage.setItem(prefix+id,JSON.stringify(obj));return true}
      catch{temporary=true;return false}
    }
    function load(id){
      const local=read(id||'guest');
      return {data:merge(empty(),local.data||{}),pending:queue(empty(),local.pending||{}),status:id?'syncing':'guest'};
    }
    let state=load(null);
    function persist(){
      return write(account||'guest',{data:state.data,pending:state.pending});
    }
    function update(patch){
      state.pending=queue(state.pending,patch);
      state.data=merge(state.data,patch);
      persist();
      if(account)queueMicrotask(sync);
      notify();
    }
    function session(user){
      const id=user?.id||null;
      if(id===account)return;
      clearTimeout(retry);delay=2000;work=null;version++;
      const guest=account?null:state.pending;
      account=id;state=load(id);
      if(id&&guest){
        // Once claimed, retries belong to this account, even if the player signs out.
        const stored=read('guest');
        const edits=temporary?guest:stored.pending;
        if(edits&&(!stored.owner||stored.owner===id)){
          write('guest',{owner:id,pending:edits});
          state.data=merge(state.data,edits);
          state.pending=queue(state.pending,edits);
          if(persist())write('guest',{});
        }
      }
      notify();
      if(id)queueMicrotask(sync);
    }
    async function sync(){
      if(!account||!cloud||work)return;
      const token=version, queued=state.pending;
      // Keep offline imports under the RPC's 64 KiB limit, even across circuits.
      let budget=500;
      const runs={};
      for(const [track,laps] of Object.entries(queued.runs||{})){
        if(!budget)break;
        runs[track]=laps.slice(0,budget);
        budget-=runs[track].length;
      }
      const sent=queued.runs?{...queued,runs}:queued;
      work=sent;clearTimeout(retry);state.status='syncing';notify();
      try{
        const data=await cloud('apex_sync_driver',{p_driver:account,p_patch:sent});
        if(token!==version)return;
        if(!data?.profile||!data.laps||!data.paints)throw Error('Incomplete driver response');
        const pending=state.pending;
        for(const group of ['laps','paints'])for(const [key,value] of Object.entries(sent[group])){
          if(pending[group][key]===value)delete pending[group][key];
        }
        for(const [track,laps] of Object.entries(sent.runs||{})){
          const remaining=pending.runs[track].filter(lap=>!laps.includes(lap));
          if(remaining.length)pending.runs[track]=remaining;
          else delete pending.runs[track];
        }
        if(sent.profile&&pending.profile===sent.profile){
          state.nameTaken=data.nameTaken?sent.profile.name:null;
          delete pending.profile;
        }
        state.data=merge(data,pending);
        state.status='saved';delay=2000;persist();work=null;
        if(queued!==pending||Object.keys(pending.runs||{}).length)queueMicrotask(sync);
      }catch{
        if(token!==version)return;
        work=null;state.status='offline';
        retry=setTimeout(sync,delay);delay=Math.min(60000,delay*2);
      }
      notify();
    }
    return {session,sync,connect(fn){cloud=fn;if(account)queueMicrotask(sync)},
      get id(){return account},get data(){return state.data},get status(){return state.status},
      get nameTaken(){return state.nameTaken},
      dismissNameError(){state.nameTaken=null;notify()},
      get temporary(){return temporary},
      get profile(){return state.data.profile||profileDefault()},
      paint(slot,id){
        const n=state.data.paints[paintKey(slot,id)];
        return paintable.has(id)&&validPaint(n)?n:null;
      },
      setPaint(slot,id,n){
        if(!paintable.has(id)||(n!==null&&!validPaint(n))||![0,1].includes(slot))return false;
        update({paints:{[paintKey(slot,id)]:n}});return true;
      },
      setProfile(name,icon,colour){
        name=name.replace(/[\u200b-\u200d\u2060\ufeff]/g,'').trim().replace(/ +/g,' ');
        if(!account||!name||name.length>24||/[\u0000-\u001f\u007f]/.test(name)||
          !Number.isInteger(icon)||icon<0||icon>=20||!validPaint(colour))return false;
        state.nameTaken=null;
        update({profile:{name,icon,colour}});return true;
      },
      lap(track,car,ms){
        if(!Number.isSafeInteger(ms)||ms<=0||ms>2147483647)return false;
        if(state.data.laps[track]?.ms===ms||state.pending.runs?.[track]?.some(lap=>lap.ms===ms))return false;
        const lap={car,ms};
        update({laps:{[track]:lap},runs:{[track]:[lap]}});
        return true;
      }
    };
  }
  const api={create,merge,paintable,validPaint,names,colours};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else{
    root.ApexDriver=api;
    let queued=false;
    root.Driver=create({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},()=>{
      if(!queued)queueMicrotask(()=>{queued=false;root.dispatchEvent(new Event('apex-driver'))});
      queued=true;
    });
    root.addEventListener('online',()=>root.Driver.sync());
  }
})(globalThis);
