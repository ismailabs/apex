alter table public.rooms
  add column lap_count int not null default 3
  constraint rooms_lap_count_range check (lap_count between 1 and 20);

create function public.set_race_laps(p_lap_count int)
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
  if p_lap_count is null or p_lap_count < 1 or p_lap_count > 20 then
    raise exception 'lap count must be between 1 and 20';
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
