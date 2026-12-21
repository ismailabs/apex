'use strict';
// Loopback-only fixture. The production manifest and redirect handler stay untouched.
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const crypto=require('node:crypto');
const release=require('../release.js');
const root=path.resolve(__dirname,'..');
async function digest(stream) {
  const hash=crypto.createHash('sha512');
  for await(const chunk of stream) hash.update(chunk);
  return hash.digest('base64');
}
async function preview() {
  const files=new Map();
  const assets={};
  const version=release.version;
  for(const target of release.targets) {
    const name=release.filename(target,version);
    const file=path.join(root,target.split('-')[0],'dist',name);
    files.set('/download/'+target,file);
    assets[target]={size:fs.statSync(file).size,sha512:await digest(fs.createReadStream(file))};
  }
  const manifest={approved:true,version,minimumSupportedVersion:version,mandatory:true,commit:'0000000',assets,preview:true};
  const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2',
    '.png':'image/png','.md':'text/plain','.webmanifest':'application/manifest+json'};
  const server=http.createServer((req,res)=>{
    if(req.headers.host!=='127.0.0.1:'+server.address().port || !['GET','HEAD'].includes(req.method))
      return res.writeHead(403).end();
    let route=new URL(req.url,'http://127.0.0.1').pathname;
    res.setHeader('Cache-Control','no-store');
    if(route==='/version.json') return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(manifest));
    let file=files.get(route);
    if(file) {
      res.setHeader('Content-Disposition','attachment; filename="'+path.basename(file)+'"');
      res.setHeader('Content-Type','application/octet-stream');
    } else {
      if(route==='/') route='/index.html';
      const type=types[path.extname(route)];
      if(!type || !/^\/(?:(assets|icons)\/)?[\w.-]+$/.test(route)) return res.writeHead(404).end();
      file=path.join(root,route);
      if(!fs.existsSync(file)) return res.writeHead(404).end();
      res.setHeader('Content-Type',type);
    }
    res.setHeader('Content-Length',fs.statSync(file).size);
    if(req.method==='HEAD') return res.end();
    const stream=fs.createReadStream(file);
    res.on('close',()=>stream.destroy());
    stream.pipe(res);
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  return {server,manifest,base:'http://127.0.0.1:'+server.address().port};
}
if(require.main===module) preview().then(({base})=>console.log('Private test builds only. Open',base));
module.exports={preview,digest};
