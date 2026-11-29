alter table public.rooms
  add column if not exists start_at timestamptz;

drop function if exists public.start_race();
create function public.start_race()
returns table(server_now timestamptz, start_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
  v_now timestamptz;
  v_start_at timestamptz;
begin
  select code into v_code from public.rooms
   where leader_id = v_uid and status = 'lobby'
   for update;
  if not found then raise exception 'not leader or already racing'; end if;

  v_now := clock_timestamp();
  v_start_at := v_now + interval '6 seconds';
  update public.rooms
     set status = 'racing',
         race_seed = floor(random() * 2147483647)::int,
         start_at = v_start_at
   where code = v_code;
  return query select v_now, v_start_at;
end $$;

create or replace function public.get_race_clock()
returns table(server_now timestamptz, start_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_start_at timestamptz;
begin
  select r.start_at into v_start_at
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'racing';
  if not found or v_start_at is null then raise exception 'race clock unavailable'; end if;
  return query select clock_timestamp(), v_start_at;
end $$;

create or replace function public.end_race() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rooms set status = 'lobby', start_at = null
   where leader_id = (select auth.uid()) and status = 'racing';
end $$;

revoke execute on function public.start_race(), public.get_race_clock() from public, anon;
grant execute on function public.start_race(), public.get_race_clock() to authenticated;
revoke execute on function public.end_race() from public, anon;
grant execute on function public.end_race() to authenticated;
