-- Keep distinct attempts in records without the old top-50 pruning step.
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
  -- Include old clients and pre-upgrade guest saves in the private lap history.
  insert into apex_drivers.records(driver,track,car,ms)
    select uid,track,lap->>'car',(lap->>'ms')::integer from (
      select key as track,value as lap from jsonb_each(p_patch->'laps')
      union all
      select key,lap from jsonb_each(p_patch->'runs') cross join lateral jsonb_array_elements(value) as lap
    ) attempts
    on conflict(driver,track,ms) do nothing;
  return (case when taken then '{"nameTaken":true}'::jsonb else '{}'::jsonb end) || jsonb_build_object(
    'profile',(select jsonb_build_object('name',display_name,'icon',icon,'colour',colour)
               from apex_drivers.profiles where driver=uid),
    'paints',coalesce((select jsonb_object_agg(slot_car,paint) from apex_drivers.paints where driver=uid),'{}'),
    'laps',coalesce((select jsonb_object_agg(track,jsonb_build_object('ms',ms,'car',car))
                     from (select distinct on (track) track,ms,car from apex_drivers.records
                           where driver=uid order by track,ms) best),'{}'));
end $$;

create or replace function apex_drivers.board() returns jsonb language sql stable security definer set search_path = '' as $$
  -- Select the winning lap before assigning positions or applying the cutoff.
  with best as (
    select distinct on (driver,track) driver,track,car,ms,achieved_at
    from apex_drivers.records
    order by driver,track,ms
  ), ranked as (
    select *, row_number() over(partition by track order by ms,achieved_at,driver) as pos
    from best
  )
  select coalesce(jsonb_agg(jsonb_build_object('track',track,'car',car,'ms',ms,'rank',pos,
    'name',display_name,'icon',icon,'colour',colour,'mine',driver=(select auth.uid()))
    order by track,pos),'[]')
  from ranked join apex_drivers.profiles using(driver)
  where pos<=50 or driver=(select auth.uid())
$$;
