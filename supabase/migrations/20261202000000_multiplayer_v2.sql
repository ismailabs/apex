-- Multiplayer v2: ready states, 30s finish timer, durable results, DNF, 30s reconnect reclaim, universal return to lobby

alter table public.rooms
  add column if not exists finish_deadline timestamptz,
  add column if not exists race_epoch int not null default 0;

alter table public.room_players
  add column if not exists ready boolean not null default false,
  add column if not exists finish_time_ms int,
  add column if not exists dnf boolean not null default false,
  add column if not exists disconnected_at timestamptz;

create or replace function public.join_room(p_code char(4), p_name text, p_car text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_existing public.room_players%rowtype;
  v_n int;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select * into v_room from public.rooms where code = p_code for update;
  if not found then raise exception 'room not found'; end if;

  select * into v_existing from public.room_players
   where room_code = p_code and user_id = v_uid
   for update;
  if found then
    if v_room.status = 'racing' then
      if v_existing.dnf
         or (v_existing.disconnected_at is not null
             and clock_timestamp() - v_existing.disconnected_at > interval '30 seconds') then
        update public.room_players
           set dnf = true, disconnected_at = null
         where room_code = p_code and user_id = v_uid;
      else
        update public.room_players
           set disconnected_at = null
         where room_code = p_code and user_id = v_uid;
      end if;
    else
      update public.room_players
         set display_name = left(p_name, 20),
             disconnected_at = null
       where room_code = p_code and user_id = v_uid;
    end if;
    return;
  end if;

  if v_room.status <> 'lobby' then raise exception 'race already started'; end if;
  select count(*) into v_n from public.room_players where room_code = p_code;
  if v_n >= 8 then raise exception 'room full'; end if;
  perform public.leave_room();
  insert into public.room_players (room_code, user_id, display_name, car_id, ready)
    values (p_code, v_uid, left(p_name, 20), p_car, false);
end $$;

create or replace function public.update_me(p_car text default null, p_peer text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select r.status into v_status
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid;
  if not found then return; end if;

  update public.room_players
     set car_id = case when v_status = 'lobby' then coalesce(p_car, car_id) else car_id end,
         peer_id = coalesce(p_peer, peer_id),
         disconnected_at = null
   where user_id = v_uid;
end $$;

create or replace function public.set_ready(p_ready boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select r.code into v_code
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'lobby';
  if not found then raise exception 'not in an active lobby'; end if;

  update public.room_players
     set ready = coalesce(p_ready, false)
   where room_code = v_code and user_id = v_uid;
end $$;

drop function if exists public.start_race();
create function public.start_race()
returns table(server_now timestamptz, start_at timestamptz, race_epoch int)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
  v_now timestamptz;
  v_start_at timestamptz;
  v_epoch int;
  v_count int;
  v_all_ready boolean;
  v_all_peers boolean;
begin
  select code into v_code from public.rooms
   where leader_id = v_uid and status = 'lobby'
   for update;
  if not found then raise exception 'not leader or already racing'; end if;

  select count(*),
         coalesce(bool_and(ready), false),
         coalesce(bool_and(peer_id is not null and length(peer_id) > 0), false)
    into v_count, v_all_ready, v_all_peers
    from public.room_players
   where room_code = v_code;

  if v_count < 2 then raise exception 'at least 2 players required'; end if;
  if not v_all_peers then raise exception 'all players must be connected'; end if;
  if not v_all_ready then raise exception 'all players must be ready'; end if;

  v_now := clock_timestamp();
  v_start_at := v_now + interval '6 seconds';

  update public.rooms
     set status = 'racing',
         race_seed = floor(random() * 2147483647)::int,
         start_at = v_start_at,
         finish_deadline = null,
         race_epoch = rooms.race_epoch + 1
   where code = v_code
   returning rooms.race_epoch into v_epoch;

  update public.room_players
     set finish_time_ms = null,
         dnf = false,
         disconnected_at = null
   where room_code = v_code;

  return query select v_now, v_start_at, v_epoch;
end $$;

drop function if exists public.get_race_clock();
create function public.get_race_clock()
returns table(server_now timestamptz, start_at timestamptz, finish_deadline timestamptz, race_epoch int)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_start_at timestamptz;
  v_deadline timestamptz;
  v_epoch int;
begin
  select r.start_at, r.finish_deadline, r.race_epoch
    into v_start_at, v_deadline, v_epoch
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'racing';
  if not found or v_start_at is null then raise exception 'race clock unavailable'; end if;
  return query select clock_timestamp(), v_start_at, v_deadline, v_epoch;
end $$;

create or replace function public.record_finish(p_finish_ms int)
returns table(finish_deadline timestamptz, server_now timestamptz, all_done boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_now timestamptz;
  v_deadline timestamptz;
  v_all_done boolean;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_finish_ms is null or p_finish_ms < 0 then raise exception 'invalid finish time'; end if;

  select r.* into v_room
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'racing'
   for update of r;
  if not found then raise exception 'race not active'; end if;

  update public.room_players
     set finish_time_ms = coalesce(finish_time_ms, p_finish_ms),
         dnf = false,
         disconnected_at = null
   where room_code = v_room.code and user_id = v_uid;

  v_now := clock_timestamp();
  v_deadline := coalesce(v_room.finish_deadline, v_now + interval '30 seconds');
  if v_room.finish_deadline is null then
    update public.rooms set finish_deadline = v_deadline where code = v_room.code;
  end if;

  select not exists (
    select 1 from public.room_players
     where room_code = v_room.code
       and finish_time_ms is null
       and not dnf
  ) into v_all_done;

  return query select v_deadline, v_now, v_all_done;
end $$;

create or replace function public.report_player_disconnected(p_target_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select r.code into v_code
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'racing';
  if not found then return; end if;

  update public.room_players
     set disconnected_at = coalesce(disconnected_at, clock_timestamp())
   where room_code = v_code
     and user_id = p_target_user_id
     and finish_time_ms is null
     and not dnf;
end $$;

create or replace function public.finalize_dnf(p_target_user_id uuid default null)
returns table(all_done boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_now timestamptz := clock_timestamp();
  v_all_done boolean;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select r.* into v_room
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'racing'
   for update of r;
  if not found then
    return query select true;
    return;
  end if;

  if p_target_user_id is not null then
    update public.room_players
       set dnf = true, disconnected_at = null
     where room_code = v_room.code
       and user_id = p_target_user_id
       and finish_time_ms is null
       and not dnf
       and disconnected_at is not null
       and v_now - disconnected_at >= interval '30 seconds';
  end if;

  if v_room.finish_deadline is not null and v_now >= v_room.finish_deadline then
    update public.room_players
       set dnf = true, disconnected_at = null
     where room_code = v_room.code
       and finish_time_ms is null
       and not dnf;
  end if;

  select not exists (
    select 1 from public.room_players
     where room_code = v_room.code
       and finish_time_ms is null
       and not dnf
  ) into v_all_done;

  return query select v_all_done;
end $$;

create or replace function public.return_to_lobby()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_all_done boolean;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select r.* into v_room
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid
   for update of r;
  if not found then return; end if;

  if v_room.status <> 'racing' then return; end if;

  select not exists (
    select 1 from public.room_players
     where room_code = v_room.code
       and finish_time_ms is null
       and not dnf
  ) into v_all_done;

  if not v_all_done
     and (v_room.finish_deadline is null or clock_timestamp() < v_room.finish_deadline)
     and v_room.leader_id <> v_uid then
    raise exception 'race still in progress';
  end if;

  update public.rooms
     set status = 'lobby',
         start_at = null,
         finish_deadline = null
   where code = v_room.code;

  update public.room_players
     set ready = false,
         finish_time_ms = null,
         dnf = false,
         disconnected_at = null
   where room_code = v_room.code;
end $$;

create or replace function public.end_race() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.return_to_lobby();
end $$;

revoke execute on function
  public.set_ready(boolean),
  public.start_race(),
  public.get_race_clock(),
  public.record_finish(int),
  public.report_player_disconnected(uuid),
  public.finalize_dnf(uuid),
  public.return_to_lobby(),
  public.end_race()
from public, anon;

grant execute on function
  public.set_ready(boolean),
  public.start_race(),
  public.get_race_clock(),
  public.record_finish(int),
  public.report_player_disconnected(uuid),
  public.finalize_dnf(uuid),
  public.return_to_lobby(),
  public.end_race()
to authenticated;
