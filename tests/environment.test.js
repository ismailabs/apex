'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {leadTimer,raceLeader,waterAt,presets}=require('../environment');
test('Only a continuous first place longer than five seconds triggers a strike',()=>{
 const first={slot:0,rank:40},second={slot:1,rank:35},grid=[second,first];
 const timer=leadTimer(),tick=t=>timer(raceLeader(grid,c=>c.rank),t);
 assert(!tick(0));assert(!tick(4.99));
 second.rank=44;
 assert(!tick(5));assert(!tick(10));assert(tick(10.01));assert(!tick(18));
 first.rank=45;
 assert(!tick(19));assert(tick(24.1));
 first.done=true;
 assert(!tick(32));
 assert.equal(raceLeader(grid,c=>c.rank),null);
 first.dnf=true;
 assert.equal(raceLeader(grid,c=>c.rank),second);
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
