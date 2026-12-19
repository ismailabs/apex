alter table public.rooms
  add column condition text not null default 'sunny'
  constraint rooms_condition_check check (condition in ('sunny','sunrise','sunset','rain','night'));

create function public.set_race_condition(p_condition text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.rooms set condition = p_condition
    where leader_id = (select auth.uid()) and status = 'lobby';
  if not found then raise exception 'not leader or race running'; end if;
end
$$;

revoke execute on function public.set_race_condition(text) from public, anon;
grant execute on function public.set_race_condition(text) to authenticated;
