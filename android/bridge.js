'use strict';
// Only the bundled page receives the Android message port. No Java objects
// are exposed to scripts. Keep the same login contract as Electron.
(() => {
  let port, complete, pendingUpdate;
  window.addEventListener('message', event => {
    if (event.data !== 'apexgp-login' || event.ports.length !== 1 || port) return;
    port = event.ports[0];
    port.onmessage = ({data}) => {
      if (data.startsWith('update:')) {
        const done=pendingUpdate;
        pendingUpdate=null;
        if(done) done(JSON.parse(data.slice(7)));
        return;
      }
      const resolve = complete;
      complete = null;
      if (resolve) resolve(JSON.parse(data));
    };
    window.dispatchEvent(new Event('apexresume'));
  });
  function request(command) {
    if(!port || pendingUpdate) return null;
    return new Promise(resolve=>{
      pendingUpdate=resolve;
      port.postMessage(command);
    });
  }
  window.apexUpdates=Object.freeze({
    check:()=>request('check'),
    install:version=>request('install:'+version)
  });
  window.apexLogin = Object.freeze({
    google(challenge) {
      if (!port || complete) return {error: 'Sign-in is not ready. Please try again.'};
      return new Promise(resolve => {
        complete = resolve;
        port.postMessage(challenge);
      });
    },
    cancel() {
      if (port && complete) port.postMessage('cancel');
    }
  });
  window.androidBack = () => {
    if(document.querySelector('dialog[open]')) return false;
    const visible = id => document.getElementById(id)?.getClientRects().length;
    for (const id of ['settingsClose','closePicker','onlineBack','lobbyBack','homeBtn']) {
      if (visible(id)) { document.getElementById(id).click(); return true; }
    }
    if (visible('hud')) {
      document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));
      return true;
    }
    return false;
  };
})();
