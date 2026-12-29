-- Extend the existing per-driver record allowlist without rewriting any laps.
alter table apex_drivers.records
  drop constraint records_track_check,
  add constraint records_track_check check (track in (
    'classic','sepang','monaco','spa','silverstone','nurburgring24h','suzuka','singapore',
    'shanghai','bahrain','cota','interlagos'
  ));
