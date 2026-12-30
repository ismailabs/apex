-- Preserve existing driver data and admit the four electric hypercars.
alter table apex_drivers.paints
  drop constraint paints_slot_car_check,
  add constraint paints_slot_car_check check
    (slot_car ~ '^[01]:(499p|laferrari|chiron|jesko|svj|valkyrie|m720s|rb17|solus|f80|z06gt3|terzo|bolide|huayra|evija|neverar|owl|fulminea)$');

alter table apex_drivers.records
  drop constraint records_car_check,
  add constraint records_car_check check
    (car in ('mp44','laferrari','chiron','jesko','gt3rs','svj','valkyrie','m720s','w11','rb20','w16','499p','m4gt3','rb17','solus','f80','z06gt3','terzo','bolide','huayra','evija','neverar','owl','fulminea'));
