-- Keep the account link and paint history outside the exposed API schema.
create schema if not exists apex_drivers;
revoke all on schema apex_drivers from public, anon, authenticated;
grant usage on schema apex_drivers to anon, authenticated;

create table apex_drivers.profiles (
  driver uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Racer'
    check (char_length(btrim(display_name)) between 1 and 24 and display_name !~ '[[:cntrl:]]'),
  icon smallint not null default 0 check (icon between 0 and 19),
  colour smallint not null default 0 check (colour between 0 and 9)
);
create table apex_drivers.paints (
  driver uuid references apex_drivers.profiles on delete cascade,
  slot_car text check (slot_car ~ '^[01]:(499p|laferrari|chiron|jesko|svj|valkyrie|m720s|rb17|solus|f80|z06gt3)$'),
  paint smallint not null check (paint between 0 and 9),
  primary key(driver,slot_car)
);
create table apex_drivers.records (
  driver uuid references apex_drivers.profiles on delete cascade,
  track text check (track in ('classic','sepang','monaco','spa','silverstone','nurburgring24h','suzuka','singapore')),
  car text not null check (car in ('mp44','laferrari','chiron','jesko','gt3rs','svj','valkyrie','m720s','w11','rb20','w16','499p','m4gt3','rb17','solus','f80','z06gt3')),
  ms integer not null check (ms > 0),
  achieved_at timestamptz not null default now(),
  primary key(driver,track)
);
create index apex_records_fastest on apex_drivers.records(track,ms,achieved_at,driver);
alter table apex_drivers.profiles enable row level security;
alter table apex_drivers.paints enable row level security;
alter table apex_drivers.records enable row level security;
revoke all on all tables in schema apex_drivers from public, anon, authenticated;

-- The caller's expected account must still match the session when a queued save arrives.
create function apex_drivers.sync_driver(p_driver uuid,p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  p jsonb := p_patch->'profile';
begin
  if uid is null or p_driver is distinct from uid then
    raise exception 'Account changed' using errcode='42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch)<>'object' or octet_length(p_patch::text)>8192 then
    raise exception 'Invalid driver data';
  end if;
  if p is null then
    insert into apex_drivers.profiles(driver) values(uid) on conflict do nothing;
  else
    insert into apex_drivers.profiles(driver,display_name,icon,colour)
    values(uid,btrim(p->>'name'),(p->>'icon')::smallint,(p->>'colour')::smallint)
    on conflict(driver) do update set display_name=excluded.display_name,icon=excluded.icon,colour=excluded.colour;
  end if;
  -- An explicit null restores the factory finish. Missing keys remain untouched.
  delete from apex_drivers.paints as stored using jsonb_each_text(p_patch->'paints') as patch
    where stored.driver=uid and stored.slot_car=patch.key and patch.value is null;
  insert into apex_drivers.paints(driver,slot_car,paint)
    select uid,key,value::smallint from jsonb_each_text(p_patch->'paints') where value is not null order by key
    on conflict(driver,slot_car) do update set paint=excluded.paint;
  insert into apex_drivers.records as old(driver,track,car,ms)
    select uid,key,value->>'car',(value->>'ms')::integer from jsonb_each(p_patch->'laps') order by key
    on conflict(driver,track) do update set ms=excluded.ms,car=excluded.car,achieved_at=now()
    where excluded.ms < old.ms;
  return jsonb_build_object(
    'profile',(select jsonb_build_object('name',display_name,'icon',icon,'colour',colour)
               from apex_drivers.profiles where driver=uid),
    'paints',coalesce((select jsonb_object_agg(slot_car,paint) from apex_drivers.paints where driver=uid),'{}'),
    'laps',coalesce((select jsonb_object_agg(track,jsonb_build_object('ms',ms,'car',car))
                     from apex_drivers.records where driver=uid),'{}'));
end $$;

-- One query for the eight maps. Never return email or account identifiers.
create function apex_drivers.board() returns jsonb language sql stable security definer set search_path = '' as $$
  with ranked as (
    select track,car,ms,driver, row_number() over(partition by track order by ms,achieved_at,driver) as pos
    from apex_drivers.records
  )
  select coalesce(jsonb_agg(jsonb_build_object('track',track,'car',car,'ms',ms,'rank',pos,
    'name',display_name,'icon',icon,'colour',colour,'mine',driver=(select auth.uid()))
    order by track,pos),'[]')
  from ranked join apex_drivers.profiles using(driver)
  where pos<=50 or driver=(select auth.uid())
$$;

create function public.apex_sync_driver(p_driver uuid,p_patch jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select apex_drivers.sync_driver(p_driver,p_patch)
$$;
create function public.apex_leaderboard()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select apex_drivers.board()
$$;
revoke execute on function apex_drivers.sync_driver(uuid,jsonb), public.apex_sync_driver(uuid,jsonb),
  apex_drivers.board(), public.apex_leaderboard() from public, anon, authenticated;
grant execute on function apex_drivers.sync_driver(uuid,jsonb), public.apex_sync_driver(uuid,jsonb) to authenticated;
grant execute on function apex_drivers.board(), public.apex_leaderboard() to anon, authenticated;
