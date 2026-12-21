'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createStorm,waterAt,presets}=require('../environment');
test('Ambient storms follow the race seed across frame rates and late joins',()=>{
 const host=createStorm(),guest=createStorm(),reduced=createStorm(true);
 for(const storm of [host,guest,reduced])storm.reset(123);
 const first=host.next;
 assert(first>=8&&first<=14);
 host.step(5.01);assert.equal(host.flash,0);
 host.step(first);reduced.step(first);
 assert(host.flash>0&&reduced.flash<host.flash);
 assert(host.bolt>0&&reduced.bolt===0);
 host.step(first+.09);const trough=host.bolt;
 host.step(first+.156);assert(host.bolt>trough,'return stroke');
 assert.equal(host.clap,0);
 for(let i=19;i<360;i++)host.step(first+i/120);
 assert.equal(host.clap,1);
 host.step(first+3);assert.equal(host.clap,1);
 assert(host.next-first>=15);
 host.step(97);guest.step(97);
 for(const key of ['at','next','flash','wind','rumble','bolt','power','bearing'])assert.equal(host[key],guest[key]);
 host.step(first-.1);
 assert.equal(host.flash,0);assert.equal(host.bolt,0);
 assert.equal(host.receive,undefined);
});
test('Puddles wrap continuously through negative coordinates and lighting reverses',()=>{
 const {sunrise,sunset}=presets;
 assert(sunrise.dir[0]*sunset.dir[0]<0&&sunrise.dir[2]*sunset.dir[2]<0);
 let dry=false,deep=false;
 for(let i=-100;i<100;i++){
  const x=i*1.4,z=i*2.3,level=waterAt(x,z);
  assert(level>=0&&level<=1);
  dry||=level===0;deep||=level>.95;
  assert(Math.abs(waterAt(x+96,z-96)-level)<1e-9);
 }
 assert(dry&&deep);
});
