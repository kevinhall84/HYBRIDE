-- V3.3: additive format upgrade. Keeps version 6 circle consent.
begin;
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8'));
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8'));
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5','6','7','8') and
    (new.journal->>'version')::integer < (old.journal->>'version')::integer then
   raise exception 'HYBRIDE client outdated: refresh to V3.3' using errcode='22023';
 end if;
 new.revision=old.revision+1; new.updated_at=now(); return new;
end; $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;

drop policy shared_insert on public.hybride_shared_progress;
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid())
 and j.journal #>> '{profile,sharing}'='true'
 and (visibility='friends' or j.journal->>'version' in ('6','7','8')))
);
drop policy shared_update on public.hybride_shared_progress;
create policy shared_update on public.hybride_shared_progress for update to authenticated using (user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid())
 and j.journal #>> '{profile,sharing}'='true'
 and (visibility='friends' or j.journal->>'version' in ('6','7','8')))
);


-- Only service-role can read or mutate connection state; no Garmin keys in tables.
create table public.hybride_garmin_connections(
 user_id uuid primary key references public.hybride_members(user_id) on delete cascade,
 since timestamptz not null default now(), enabled boolean not null default true,
 status text not null default 'enabled', last_check timestamptz, lease_until timestamptz
);
alter table public.hybride_garmin_connections enable row level security;
revoke all on public.hybride_garmin_connections from public,anon,authenticated;
grant select,insert,update,delete on public.hybride_garmin_connections to service_role;
-- A scheduler-only random credential, distinct from all Garmin and Supabase keys.
select vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'hybride_garmin_cron_v33');
create function public.hybride_garmin_verify_cron(candidate text) returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from vault.decrypted_secrets where name='hybride_garmin_cron_v33' and decrypted_secret=candidate)
$$;
revoke all on function public.hybride_garmin_verify_cron(text) from public,anon,authenticated;
grant execute on function public.hybride_garmin_verify_cron(text) to service_role;
-- Owner is the sole member now; other accounts opt in themselves after a key is provisioned.
insert into public.hybride_garmin_connections(user_id) select user_id from public.hybride_members where (select count(*) from public.hybride_members)=1;
commit;
