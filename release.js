'use strict';
// One release contract for the website, redirect function and packaged game.
const ApexRelease = (() => {
  const site = 'https://apex.ismailstudio.my';
  const version = '0.4.0';
  const names = {
    windows: 'ApexGP-Setup-$.exe',
    android: 'ApexGP-Android-$.apk',
    'macos-arm64': 'ApexGP-macOS-arm64-$.zip',
    'macos-x64': 'ApexGP-macOS-x64-$.zip'
  };
  const targets = Object.keys(names);
  const valid = v => typeof v === 'string' && /^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(v);
  function compare(a,b) {
    const x=a.split('.'), y=b.split('.');
    return x[0]-y[0] || x[1]-y[1] || x[2]-y[2];
  }
  function approved(m) {
    return m?.approved === true && valid(m.version) && valid(m.minimumSupportedVersion) &&
      compare(m.version,m.minimumSupportedVersion)>=0 && typeof m.mandatory==='boolean' &&
      typeof m.commit==='string' && /^[a-f0-9]{7,40}$/.test(m.commit) &&
      targets.every(t => {
        const a=m.assets?.[t];
        return Number.isSafeInteger(a?.size) && a.size>0 && a.size<=536870912 &&
          typeof a.sha512==='string' && /^[A-Za-z0-9+/]{85}[AQgw]==$/.test(a.sha512);
      });
  }
  function update(m,current=version) {
    if (!approved(m) || compare(m.version,current)<=0) return null;
    return {version:m.version, required:m.mandatory || compare(m.minimumSupportedVersion,current)>0};
  }
  function filename(target,v) {
    if (!targets.includes(target) || !valid(v)) throw Error('Unknown release');
    return names[target].replace('$',v);
  }
  function url(m,target) {
    if (!approved(m)) throw Error('Release unavailable');
    return 'https://github.com/ismailabs/apex/releases/download/v'+m.version+'/'+filename(target,m.version);
  }
  async function read(endpoint='/version.json') {
    const response=await fetch(endpoint,{cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw Error('Release check failed');
    const data=await response.json();
    if (!approved(data) && !(data?.approved===false && data.version===null)) throw Error('Invalid release');
    return data;
  }
  return {site,version,targets,approved,update,filename,url,read};
})();
if(typeof module!=='undefined') module.exports=ApexRelease;
