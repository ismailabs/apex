// Standalone regression check. Requires @electric-sql/pglite, uses only in-memory data.
const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

async function main(){
  const db=new PGlite();
  try{
    await db.exec(`
      create schema auth;
      create schema apex_drivers;
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('test.uid',true),'')::uuid
      $$;
      create function apex_drivers.ensure_profile(uuid) returns void language sql as $$select$$;
      create table public.room_players(user_id uuid,display_name text);
      create table apex_drivers.profiles(driver uuid primary key, display_name text, icon int, colour int);
      create table apex_drivers.paints(driver uuid,slot_car text,paint int,primary key(driver,slot_car));
      create table apex_drivers.records(driver uuid,track text,car text,ms int check(ms>0),
        achieved_at timestamptz default now(),primary key(driver,track,ms));
      insert into apex_drivers.profiles select md5(i::text)::uuid,'Driver '||i,0,0 from generate_series(1,52) i;
      set test.uid='c4ca4238-a0b9-2382-0dcc-509a6f75849b';
      insert into apex_drivers.records(driver,track,car,ms)
        select auth.uid(),'classic','w16',33000+i from generate_series(1,8) i;
    `);
    await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20270101082205_leaderboard_personal_bests.sql'),'utf8'));
    const board=async()=> (await db.query('select apex_drivers.board() as rows')).rows[0].rows;
    const sync=patch=>db.query('select apex_drivers.sync_driver(auth.uid(),$1::jsonb)',[JSON.stringify(patch)]);
    assert.equal((await board()).length,1);
    await sync({runs:{classic:Array.from({length:1000},(_,i)=>({car:'w16',ms:35000+i}))}});
    assert.equal((await board())[0].ms,33001);
    assert.equal((await db.query('select count(*)::int as n from apex_drivers.records')).rows[0].n,1008);
    await sync({profile:{name:'Renamed',icon:1,colour:2},laps:{classic:{ms:32000,car:'jesko'},spa:{ms:90000,car:'w16'}}});
    await sync({laps:{classic:{ms:32000,car:'w16'}}});
    await assert.rejects(sync({laps:{classic:{ms:0,car:'w16'}}}),/check constraint/);
    const rows=await board();
    assert.deepEqual(rows.map(r=>[r.track,r.name,r.car,r.ms,r.rank]),[
      ['classic','Renamed','jesko',32000,1],['spa','Renamed','w16',90000,1]
    ]);
    await db.exec(`insert into apex_drivers.records
      select md5(i::text)::uuid,'classic','w16',31000,'2025-01-01'::date+i
      from generate_series(2,52) i`);
    const classic=(await board()).filter(r=>r.track==='classic');
    assert.equal(classic.length,51);
    assert.equal(classic[0].name,'Driver 2');
    assert.equal(classic[49].rank,50);
    assert.equal(classic[50].mine,true);
    assert.equal(classic[50].rank,52);
    await db.exec("set test.uid=''");
    assert.equal((await board()).filter(r=>r.track==='classic').length,50);
    console.log('Leaderboard regression checks passed');
  }finally{await db.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
