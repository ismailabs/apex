'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const worker=fs.readFileSync(require.resolve('../sw.js'),'utf8');
const origin='http://localhost:8000';
const unavailable=async()=>{throw Error('CacheStorage disabled')};
for(const [name,open] of [
 ['unavailable storage',unavailable],
 ['cache read and quota errors',async()=>({add:unavailable,match:unavailable,put:unavailable})]
]){
 test('worker preserves successful network responses with '+name,async()=>{
  const listeners={};
  let installed=false,activated=false;
  const self={location:{origin},addEventListener:(name,fn)=>listeners[name]=fn,
   clients:{claim:()=>{activated=true}},skipWaiting:()=>{installed=true}};
  vm.runInNewContext(worker,{self,caches:{open,keys:unavailable},URL,Response,fetch:async req=>new Response(req.url)});
  const waiting=[];
  const waitUntil=p=>waiting.push(p);
  listeners.install({waitUntil});await Promise.all(waiting);
  listeners.activate({waitUntil});await Promise.all(waiting);
  assert(installed&&activated);
  for(const [url,destination,mode] of [
   [origin+'/','document','navigate'],[origin+'/maps.js?v=48','script'],
   [origin+'/icons/icon-192.png?v=2','image'],['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','script']
  ]){
   let response;
   listeners.fetch({request:{url,destination,mode,method:'GET'},waitUntil,respondWith:p=>{response=p}});
   assert.equal(await (await response).text(),url);
  }
  await Promise.all(waiting);
 });
}
