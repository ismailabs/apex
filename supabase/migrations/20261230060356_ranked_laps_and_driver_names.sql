-- Preserve every existing best and its original tie-break timestamp. A
-- retransmission of the same millisecond for the same driver is idempotent.
alter table apex_drivers.records
  drop constraint records_pkey, add primary key(driver,track,ms);

-- Reserve the same key across case, spacing and compatibility characters.
create function apex_drivers.name_key(label text) returns text
language sql immutable strict set search_path = '' as $$
  select lower(btrim(regexp_replace(translate(normalize(label, NFKC),
    U&'\200B\200C\200D\2060\FEFF',''), '[[:space:]]+',' ','g')))
$$;
revoke all on function apex_drivers.name_key(text) from public, anon, authenticated;

-- Before building the index keep the earliest account in each duplicate
-- group. Assign other accounts and old placeholder profiles unused numbers.
alter table apex_drivers.profiles alter column display_name drop default;
create function apex_drivers.free_name() returns text
language plpgsql volatile set search_path = '' as $$
declare
  candidate text;
  start_at int := floor(random()*9000);
begin
  for i in 0..8999 loop
    candidate := 'Racer ' || (1000 + (start_at+i)%9000);
    if not exists(select from apex_drivers.profiles
        where apex_drivers.name_key(display_name)=apex_drivers.name_key(candidate)) then
      return candidate;
    end if;
  end loop;
  -- Keep sign-in working even after all four-digit numbers are occupied.
  loop
    candidate := 'Racer ' || (10000+floor(random()*999990000)::int);
    if not exists(select from apex_drivers.profiles
        where apex_drivers.name_key(display_name)=apex_drivers.name_key(candidate)) then
      return candidate;
    end if;
  end loop;
end $$;
revoke all on function apex_drivers.free_name() from public, anon, authenticated;
do $$
declare item record;
begin
  for item in
    select * from (
      select driver,display_name,row_number() over (
        partition by apex_drivers.name_key(display_name) order by u.created_at,driver
      ) as seq from apex_drivers.profiles p join auth.users u on u.id=p.driver
    ) ranked where seq>1 or display_name='Racer' or apex_drivers.name_key(display_name)=''
  loop
    update apex_drivers.profiles set display_name=apex_drivers.free_name() where driver=item.driver;
  end loop;
end $$;
alter table apex_drivers.profiles add constraint profiles_visible_name
  check (apex_drivers.name_key(display_name)<>'');
create unique index profiles_unique_name on apex_drivers.profiles(apex_drivers.name_key(display_name));

-- The unique index arbitrates simultaneous allocations and edits.
create function apex_drivers.ensure_profile(uid uuid) returns void
language plpgsql set search_path = '' as $$
begin
  loop
    if exists(select from apex_drivers.profiles where driver=uid) then return; end if;
    insert into apex_drivers.profiles(driver,display_name)
      values(uid,apex_drivers.free_name()) on conflict do nothing;
    if found then return; end if;
  end loop;
end $$;
revoke all on function apex_drivers.ensure_profile(uuid) from public, anon, authenticated;

-- Room RPCs used to accept a separate, truncated caller-supplied name.
create function apex_drivers.room_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform apex_drivers.ensure_profile(new.user_id);
  select display_name into new.display_name from apex_drivers.profiles where driver=new.user_id;
  return new;
end $$;
revoke all on function apex_drivers.room_name() from public, anon, authenticated;
create trigger driver_room_name before insert or update of display_name on public.room_players
  for each row execute function apex_drivers.room_name();
-- Refresh rooms that were already open before names became authoritative.
update public.room_players r set display_name=r.display_name
  where not exists(select from apex_drivers.profiles p
    where p.driver=r.user_id and p.display_name=r.display_name);

-- The caller's expected account must still match the session when a queued save arrives.
create or replace function apex_drivers.sync_driver(p_driver uuid,p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  taken boolean := false;
  p jsonb := p_patch->'profile';
begin
  if uid is null or p_driver is distinct from uid then
    raise exception 'Account changed' using errcode='42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch)<>'object' or octet_length(p_patch::text)>65536 then
    raise exception 'Invalid driver data';
  end if;
  perform apex_drivers.ensure_profile(uid);
  -- Serialize simultaneous imports for this account only.
  perform 1 from apex_drivers.profiles where driver=uid for update;
  if p is not null then
    begin
      update apex_drivers.profiles
        set display_name=btrim(p->>'name'),icon=(p->>'icon')::smallint,colour=(p->>'colour')::smallint
        where driver=uid;
      update public.room_players set display_name=p->>'name' where user_id=uid;
    exception when unique_violation then
      -- Reject the profile edit without losing laps or blocking later syncs.
      taken := true;
    end;
  end if;
  -- An explicit null restores the factory finish. Missing keys remain untouched.
  delete from apex_drivers.paints as stored using jsonb_each_text(p_patch->'paints') as patch
    where stored.driver=uid and stored.slot_car=patch.key and patch.value is null;
  insert into apex_drivers.paints(driver,slot_car,paint)
    select uid,key,value::smallint from jsonb_each_text(p_patch->'paints') where value is not null order by key
    on conflict(driver,slot_car) do update set paint=excluded.paint;
  -- Include old clients and pre-upgrade guest saves in the same ranking.
  insert into apex_drivers.records(driver,track,car,ms)
    select uid,track,lap->>'car',(lap->>'ms')::integer from (
      select key as track,value as lap from jsonb_each(p_patch->'laps')
      union all
      select key,lap from jsonb_each(p_patch->'runs') cross join lateral jsonb_array_elements(value) as lap
    ) attempts
    on conflict(driver,track,ms) do nothing;
  -- A driver's 51st time cannot be in the global top 50. Bound storage
  -- while retaining their best even when it falls outside that board.
  if p_patch ? 'runs' or p_patch->'laps'<>'{}'::jsonb then
    delete from apex_drivers.records r using (
      select track,ms,row_number() over(partition by track order by ms) as seq
        from apex_drivers.records where driver=uid
    ) excess where r.driver=uid and r.track=excess.track and r.ms=excess.ms and excess.seq>50;
  end if;
  return (case when taken then '{"nameTaken":true}'::jsonb else '{}'::jsonb end) || jsonb_build_object(
    'profile',(select jsonb_build_object('name',display_name,'icon',icon,'colour',colour)
               from apex_drivers.profiles where driver=uid),
    'paints',coalesce((select jsonb_object_agg(slot_car,paint) from apex_drivers.paints where driver=uid),'{}'),
    'laps',coalesce((select jsonb_object_agg(track,jsonb_build_object('ms',ms,'car',car))
                     from (select distinct on (track) track,ms,car from apex_drivers.records
                           where driver=uid order by track,ms) best),'{}'));
end $$;

create or replace function apex_drivers.board() returns jsonb language sql stable security definer set search_path = '' as $$
  with ranked as (
    select track,car,ms,driver, row_number() over(partition by track order by ms,achieved_at,driver) as pos,
      row_number() over(partition by track,driver order by ms) as personal
    from apex_drivers.records
  )
  select coalesce(jsonb_agg(jsonb_build_object('track',track,'car',car,'ms',ms,'rank',pos,
    'name',display_name,'icon',icon,'colour',colour,'mine',driver=(select auth.uid()))
    order by track,pos),'[]')
  from ranked join apex_drivers.profiles using(driver)
  where pos<=50 or (personal=1 and driver=(select auth.uid()))
$$;

alter table public.rooms drop constraint rooms_lap_count_range,
  add constraint rooms_lap_count_range check (lap_count between 1 and 50);

create or replace function public.set_race_laps(p_lap_count int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_lap_count is null or p_lap_count < 1 or p_lap_count > 50 then
    raise exception 'lap count must be between 1 and 50';
  end if;

  select code into v_code
    from public.rooms
   where leader_id = v_uid and status = 'lobby'
   for update;
  if not found then raise exception 'not leader or race running'; end if;

  update public.rooms set lap_count = p_lap_count where code = v_code;
end
$$;

revoke execute on function public.set_race_laps(int) from public, anon;
grant execute on function public.set_race_laps(int) to authenticated;
