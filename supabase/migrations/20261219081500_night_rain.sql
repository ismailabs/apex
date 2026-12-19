alter table public.rooms
  drop constraint rooms_condition_check,
  add constraint rooms_condition_check
    check (condition in ('sunny','sunrise','sunset','rain','night','nightRain'));
