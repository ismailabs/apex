// Run with @electric-sql/pglite on NODE_PATH. Only an ephemeral Postgres instance is used.
'use strict';
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),assert=require('node:assert/strict');
const sql=['20261227072242_driver_records.sql','20261227144241_hypercar_roster.sql','20261229060523_gp_circuits.sql','20261229120000_electric_hypercars.sql']
 .map(file=>fs.readFileSync('supabase/migrations/'+file,'utf8')).join('\n');
const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
async function database(){
 const db=new PGlite();
 await db.exec(`create role anon; create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as
 $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
 await db.exec(sql);
 const call=async(user,name,args={})=>{
   const result=await db.transaction(async tx=>{
     if(user)await tx.query('insert into auth.users values ($1) on conflict do nothing',[user]);
     await tx.exec('set local role '+(user?'authenticated':'anon'));
     await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user||'']);
     const q=name==='apex_leaderboard'?await tx.query('select public.apex_leaderboard() as data'):
       await tx.query('select public.apex_sync_driver($1,$2) as data',[args.p_driver,JSON.stringify(args.p_patch)]);
     return q.rows[0].data;
   });
   return result;
 };
 return {db,call};
}
module.exports={id,database};
if(require.main===module)(async()=>{
 const {db,call}=await database();
 const lap=ms=>({laps:{sepang:{ms,car:'jesko'}}});
 const save=(i,patch,user=i)=>call(user?id(user):null,'apex_sync_driver',{p_driver:id(i),p_patch:patch});
 const board=()=>call(null,'apex_leaderboard');
 try{
  assert.deepEqual(await board(),[]);
  await assert.rejects(save(1,lap(90000),0),/permission denied/);
  await assert.rejects(save(1,lap(90000),2),/Account changed/);
  for(const p of [{paints:{'0:w11':1}},{paints:{'2:jesko':1}},{paints:{'0:jesko':10}},
     lap(-1),{laps:{x:{ms:89000,car:'svj'}}},{laps:{spa:{ms:40000,car:'bad'}}},
     {profile:{name:'',icon:1,colour:1}},{profile:{name:'Testing',icon:20,colour:1}}]){
    await assert.rejects(save(1,p),/check constraint/);
  }
  const body={profile:{name:'Blue',icon:19,colour:9},paints:{'0:jesko':3,'1:jesko':4},...lap(107500)};
  assert.deepEqual(await save(1,body),body);
  assert.deepEqual(await save(1,lap(108000)),body);
  assert.deepEqual((await save(1,{paints:{'1:jesko':null}})).paints,{'0:jesko':3});
  await save(1,lap(99000));await save(2,lap(98500));await save(3,lap(100000));
  const publicBoard=await board();
  assert.deepEqual(publicBoard.map(x=>[x.rank,x.ms]),[[1,98500],[2,99000],[3,100000]]);
  assert(!JSON.stringify(publicBoard).includes(id(1)));
  assert.equal((await call(id(1),'apex_leaderboard'))[1].mine,true);
  assert.deepEqual((await save(2,{})).paints,{});
  await assert.rejects(db.transaction(async tx=>tx.exec('set local role authenticated;select * from apex_drivers.paints')),/permission denied/);
  for(const [i,car] of ['terzo','bolide','huayra','evija','neverar','owl','fulminea'].entries()){
    const paints={['0:'+car]:7,['1:'+car]:3};
    const result=await save(4,{paints,laps:{spa:{car,ms:90000-i}}});
    assert.equal(result.laps.spa.car,car);
    for(const key in paints)assert.equal(result.paints[key],paints[key]);
  }
  const circuits=require('../maps').LIST.map(({id})=>id);
  const laps=Object.fromEntries(circuits.map((track,i)=>[track,{car:'rb20',ms:80000+i}]));
  assert.deepEqual((await save(5,{laps})).laps,laps);
  const mine=(await call(id(5),'apex_leaderboard')).filter(row=>row.mine);
  assert.deepEqual(mine.map(row=>row.track).sort(),circuits.sort());
  console.log('Ephemeral PostgreSQL passed: grants, account isolation, validation, both paint slots, minimum times, rankings and public fields');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
