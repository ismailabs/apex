// Run with @electric-sql/pglite on NODE_PATH. Only an ephemeral Postgres instance is used.
'use strict';
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),assert=require('node:assert/strict');
const sql=['20261227072242_driver_records.sql','20261227144241_hypercar_roster.sql','20261229060523_gp_circuits.sql','20261229120000_electric_hypercars.sql']
 .map(file=>fs.readFileSync('supabase/migrations/'+file,'utf8')).join('\n');
const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
async function database(seed=false){
 const db=new PGlite();
 await db.exec(`create role anon; create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,created_at timestamptz default now());
 create table public.room_players(user_id uuid primary key,display_name text not null);
 create table public.rooms(code char(4) primary key,leader_id uuid,status text,lap_count int
   constraint rooms_lap_count_range check (lap_count between 1 and 20));
 create function auth.uid() returns uuid language sql stable as
 $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
 await db.exec(sql);
 if(seed)await db.exec(`
   insert into auth.users(id,created_at) values ('${id(80)}','2025-01-01'),('${id(81)}','2026-01-01'),('${id(82)}','2026-01-02');
   insert into apex_drivers.profiles(driver,display_name) values ('${id(80)}','Existing'),('${id(81)}','EXISTING'),('${id(82)}','Racer');
   insert into public.room_players values ('${id(81)}','Existing');
   insert into apex_drivers.records(driver,track,ms,car) values ('${id(80)}','classic',45000,'w11');`);
 await db.exec(fs.readFileSync('supabase/migrations/20261230060356_ranked_laps_and_driver_names.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/migrations/20270101082205_leaderboard_personal_bests.sql','utf8'));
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
 const {db,call}=await database(true);
 const lap=ms=>({laps:{sepang:{ms,car:'jesko'}}});
 const save=(i,patch,user=i)=>call(user?id(user):null,'apex_sync_driver',{p_driver:id(i),p_patch:patch});
 const board=()=>call(null,'apex_leaderboard');
 try{
  const old=await board();
  assert.equal(old[0].name,'Existing');assert.equal(old[0].ms,45000);
  assert.match((await save(81,{})).profile.name,/^Racer \d{4}$/);
  assert.match((await save(82,{})).profile.name,/^Racer \d{4}$/);
  assert.equal((await db.query('select display_name from public.room_players')).rows[0].display_name,(await save(81,{})).profile.name);
  await db.exec('delete from public.room_players;delete from auth.users');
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
  assert.equal((await db.query('select count(*)::int as n from apex_drivers.records where driver=$1',[id(1)])).rows[0].n,3);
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
  const driver=await save(6,{});
  assert.match(driver.profile.name,/^Racer \d{4}$/);
  assert.equal((await save(6,{})).profile.name,driver.profile.name);
  const profile={name:'Ismail Studio',icon:4,colour:3};
  const runs=Object.fromEntries(circuits.map(track=>[track,[33442,33600].map(ms=>({car:'laferrari',ms}))]));
  await save(7,{profile,runs});await save(7,{runs});
  const conflict=await save(6,{profile:{...profile,name:'  ISMAIL    studio '},laps:{classic:{car:'svj',ms:35292}}});
  assert.equal(conflict.nameTaken,true);assert.equal(conflict.profile.name,driver.profile.name);
  assert.equal(conflict.laps.classic.ms,35292);
  for(const name of ['Ismail Studio','Ismail\u00a0Studio','Isma\u200bil Studio','Ｉsmail Studio']){
    assert.equal((await save(6,{profile:{...profile,name}})).nameTaken,true,name);
  }
  assert.equal((await save(7,{profile:{...profile,name:'ISMAIL STUDIO'}})).nameTaken,undefined);
  await save(7,{profile});
  const results=await call(id(7),'apex_leaderboard');
  const personal=(await save(7,{})).laps;
  for(const track of circuits){
    const ranked=results.filter(r=>r.track===track&&r.mine);
    assert.deepEqual(ranked.map(r=>[r.rank,r.ms,r.name]),[[1,33442,profile.name]]);
    assert.equal(personal[track].ms,33442);
  }
  await db.query("insert into public.room_players values($1,'Ismail Studio')",[id(6)]);
  assert.equal((await db.query('select display_name from public.room_players')).rows[0].display_name,driver.profile.name);
  await save(6,{profile:{...profile,name:'A long driver name 12345'}});
  assert.equal((await db.query('select display_name from public.room_players')).rows[0].display_name,'A long driver name 12345');
  await db.query("insert into public.rooms values('1234',$1,'lobby',3)",[id(6)]);
  const setLaps=(user,n)=>db.transaction(async tx=>{
    await tx.exec('set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id(user)]);
    return tx.query('select public.set_race_laps($1)',[n]);
  });
  await setLaps(6,50);
  assert.equal((await db.query('select lap_count from public.rooms')).rows[0].lap_count,50);
  await assert.rejects(setLaps(7,3),/not leader/);
  await assert.rejects(setLaps(6,51),/between 1 and 50/);
  await db.exec("update public.rooms set status='racing'");
  await assert.rejects(setLaps(6,1),/race running/);
  await save(7,{runs:{classic:Array.from({length:60},(_,n)=>({car:'svj',ms:34000+n}))}});
  assert.equal((await board()).filter(r=>r.track==='classic').length,3);
  assert.equal((await db.query("select count(*)::int as n from apex_drivers.records where driver=$1 and track='classic'",[id(7)])).rows[0].n,62);
  // The cutoff applies to different accounts. Give 49 more drivers faster times than driver 6.
  for(let n=0;n<49;n++)await save(100+n,{laps:{classic:{car:'svj',ms:34000+n}}});
  assert.equal((await board()).filter(r=>r.track==='classic').length,50);
  const outside=(await call(id(6),'apex_leaderboard')).filter(r=>r.track==='classic'&&r.mine);
  assert.equal(outside.length,1);assert.equal(outside[0].rank,51);
  console.log('Ephemeral PostgreSQL passed for grants, account isolation, validation, both paint slots, 12 personal-best boards, lap history, unique names, room identities, lap bounds and public fields');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
