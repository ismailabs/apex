create table public.rooms (
  code char(4) primary key check (code ~ '^[0-9]{4}$'),
  leader_id uuid not null references auth.users(id) on delete cascade,
  map_id text not null default 'classic',
  status text not null default 'lobby' check (status in ('lobby','racing')),
  race_seed int,
  created_at timestamptz not null default now()
);

create table public.room_players (
  room_code char(4) not null references public.rooms(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  car_id text not null,
  peer_id text,
  joined_at timestamptz not null default now(),
  primary key (room_code, user_id),
  unique (user_id)
);
create index on public.room_players (room_code);

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;

create function public.is_member(c char(4)) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.room_players
                 where room_code = c and user_id = (select auth.uid()))
$$;

-- read-only for members; ALL writes go through the functions below
create policy "members read room" on public.rooms
  for select to authenticated using (public.is_member(code));
create policy "members read players" on public.room_players
  for select to authenticated using (public.is_member(room_code));

create function public.leave_room() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_code char(4); v_next uuid;
begin
  delete from public.room_players where user_id = v_uid returning room_code into v_code;
  if v_code is null then return; end if;
  select user_id into v_next from public.room_players
    where room_code = v_code order by joined_at limit 1;
  if v_next is null then
    delete from public.rooms where code = v_code;
  else
    update public.rooms set leader_id = v_next where code = v_code and leader_id = v_uid;
  end if;
end $$;

create function public.create_room(p_name text, p_car text, p_map text default 'classic')
returns char(4) language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_code char(4); i int := 0;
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
    values (v_code, v_uid, left(p_name, 20), p_car);
  return v_code;
end $$;

create function public.join_room(p_code char(4), p_name text, p_car text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_room public.rooms%rowtype; v_n int;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select * into v_room from public.rooms where code = p_code for update;
  if not found then raise exception 'room not found'; end if;
  if v_room.status <> 'lobby' then raise exception 'race already started'; end if;
  if exists (select 1 from public.room_players where room_code = p_code and user_id = v_uid) then
    return;
  end if;
  select count(*) into v_n from public.room_players where room_code = p_code;
  if v_n >= 8 then raise exception 'room full'; end if;
  perform public.leave_room();
  insert into public.room_players (room_code, user_id, display_name, car_id)
    values (p_code, v_uid, left(p_name, 20), p_car);
end $$;

create function public.update_me(p_car text default null, p_peer text default null)
returns void language sql security definer set search_path = '' as $$
  update public.room_players
     set car_id = coalesce(p_car, car_id), peer_id = coalesce(p_peer, peer_id)
   where user_id = (select auth.uid());
$$;

create function public.set_map(p_map text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rooms set map_id = p_map
   where leader_id = (select auth.uid()) and status = 'lobby';
  if not found then raise exception 'not leader or race running'; end if;
end $$;

create function public.start_race() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rooms set status = 'racing', race_seed = floor(random() * 2147483647)::int
   where leader_id = (select auth.uid()) and status = 'lobby';
  if not found then raise exception 'not leader or already racing'; end if;
end $$;

create function public.end_race() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rooms set status = 'lobby'
   where leader_id = (select auth.uid()) and status = 'racing';
end $$;

revoke execute on function
  public.is_member(char), public.leave_room(), public.create_room(text,text,text),
  public.join_room(char,text,text), public.update_me(text,text), public.set_map(text),
  public.start_race(), public.end_race()
from public, anon;
grant execute on function
  public.is_member(char), public.leave_room(), public.create_room(text,text,text),
  public.join_room(char,text,text), public.update_me(text,text), public.set_map(text),
  public.start_race(), public.end_race()
to authenticated;

alter table public.room_players replica identity full;
alter publication supabase_realtime add table public.rooms, public.room_players;
