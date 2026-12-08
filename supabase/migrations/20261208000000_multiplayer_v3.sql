-- Multiplayer v3: authoritative ready return, leader lobby kick, reconnect disconnect-clear,
-- deadline auto-DNF on return_to_lobby, display_name fallback, and rooms.leader_id index

create index if not exists rooms_leader_id_idx on public.rooms (leader_id);

create or replace function public.create_room(p_name text, p_car text, p_map text default 'classic')
returns char(4) language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
  v_name text := coalesce(nullif(trim(left(coalesce(p_name, ''), 20)), ''), 'Racer');
  i int := 0;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  delete from public.rooms where created_at < now() - interval '6 hours';
  perform public.leave_room();
  loop
    v_code := lpad((floor(random() * 10000))::int::text, 4, '0');
    begin
      insert into public.rooms (code, leader_id, map_id) values (v_code, v_uid, p_map);
      exit;
    exception when unique_violation then
      i := i + 1;
      if i > 30 then raise exception 'no free codes'; end if;
    end;
  end loop;
  insert into public.room_players (room_code, user_id, display_name, car_id)
    values (v_code, v_uid, v_name, p_car);
  return v_code;
end $$;

create or replace function public.join_room(p_code char(4), p_name text, p_car text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.rooms%rowtype;
  v_existing public.room_players%rowtype;
  v_name text := coalesce(nullif(trim(left(coalesce(p_name, ''), 20)), ''), 'Racer');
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
         set display_name = v_name,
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
    values (p_code, v_uid, v_name, p_car, false);
end $$;

drop function if exists public.set_ready(boolean);
create function public.set_ready(p_ready boolean)
returns table(user_id uuid, ready boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select r.code into v_code
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'lobby'
   for update of rp;
  if not found then raise exception 'not in an active lobby'; end if;

  return query
  update public.room_players rp
     set ready = coalesce(p_ready, false)
   where rp.room_code = v_code and rp.user_id = v_uid
   returning rp.user_id, rp.ready;
end $$;

create or replace function public.clear_player_disconnected(p_target_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_target_user_id is null then return; end if;
  select r.code into v_code
    from public.rooms r
    join public.room_players rp on rp.room_code = r.code
   where rp.user_id = v_uid and r.status = 'racing';
  if not found then return; end if;

  update public.room_players
     set disconnected_at = null
   where room_code = v_code
     and user_id = p_target_user_id
     and finish_time_ms is null
     and not dnf;
end $$;

create or replace function public.kick_lobby_player(p_target_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_code char(4);
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_target_user_id is null or p_target_user_id = v_uid then
    raise exception 'cannot kick yourself';
  end if;

  select code into v_code
    from public.rooms
   where leader_id = v_uid and status = 'lobby'
   for update;
  if not found then raise exception 'not leader or race running'; end if;

  delete from public.room_players
   where room_code = v_code and user_id = p_target_user_id;
end $$;

create or replace function public.return_to_lobby()
returns void language plpgsql security definer set search_path = '' as $$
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
   where rp.user_id = v_uid
   for update of r;
  if not found then return; end if;

  if v_room.status <> 'racing' then return; end if;

  update public.room_players
     set dnf = true, disconnected_at = null
   where room_code = v_room.code
     and finish_time_ms is null
     and not dnf
     and (
       (v_room.finish_deadline is not null and v_now >= v_room.finish_deadline)
       or (disconnected_at is not null and v_now - disconnected_at >= interval '30 seconds')
     );

  select not exists (
    select 1 from public.room_players
     where room_code = v_room.code
       and finish_time_ms is null
       and not dnf
  ) into v_all_done;

  if not v_all_done and v_room.leader_id <> v_uid then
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

revoke execute on function
  public.create_room(text, text, text),
  public.join_room(char, text, text),
  public.set_ready(boolean),
  public.clear_player_disconnected(uuid),
  public.kick_lobby_player(uuid),
  public.return_to_lobby()
from public, anon;

grant execute on function
  public.create_room(text, text, text),
  public.join_room(char, text, text),
  public.set_ready(boolean),
  public.clear_player_disconnected(uuid),
  public.kick_lobby_player(uuid),
  public.return_to_lobby()
to authenticated;
