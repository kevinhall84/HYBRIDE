-- Before deploying the V3.8.5 worker. Private service-role-only state.
alter table public.hybride_garmin_connections add column if not exists retry_at timestamptz;
