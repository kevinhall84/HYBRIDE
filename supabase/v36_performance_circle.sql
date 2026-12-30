-- Additive journal format, independent optional feed consent, bounded weekly encouragements.
begin;
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8','9'));
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check (jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8','9'));
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5','6','7','8','9') and (new.journal->>'version')::integer < (old.journal->>'version')::integer then
 raise exception 'HYBRIDE client outdated: refresh to V3.6' using errcode='22023';end if;
 new.revision=old.revision+1;new.updated_at=now();return new;
end $$;
revoke all on function public.hybride_revision() from public,anon,authenticated;
create function public.hybride_valid_feed(v jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare a jsonb; n numeric;
begin
 if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)>40 or pg_column_size(v)>6000 then return false;end if;
 for a in select value from jsonb_array_elements(v) loop
 if jsonb_typeof(a) is distinct from 'object' or not (a ?& array['date','sport','count']) or (a-array['date','sport','count'])<>'{}'::jsonb then return false;end if;
 if jsonb_typeof(a->'date') is distinct from 'string' or (a->>'date') !~ '^\d{4}-\d{2}-\d{2}$' or (a->>'date')::date is null then return false;end if;
 if jsonb_typeof(a->'sport') is distinct from 'string' or (a->>'sport') not in ('strength','run','cycling','swimming','ski','padel','tennis','hiking','walking','yoga','other') then return false;end if;
 if jsonb_typeof(a->'count') is distinct from 'number' then return false;end if;n=(a->>'count')::numeric;if n<>trunc(n) or n<1 or n>7 then return false;end if;
 end loop;return true;
exception when others then return false;
end $$;
revoke all on function public.hybride_valid_feed(jsonb) from public,anon;
grant execute on function public.hybride_valid_feed(jsonb) to authenticated,service_role;
alter table public.hybride_shared_progress add column feed jsonb not null default '[]'::jsonb check(public.hybride_valid_feed(feed));
grant select(feed),insert(feed),update(feed) on public.hybride_shared_progress to authenticated;
drop policy shared_insert on public.hybride_shared_progress;
drop policy shared_update on public.hybride_shared_progress;
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true' and (visibility='friends' or j.journal->>'version' in ('6','7','8','9')) and (feed='[]'::jsonb or (visibility='circle' and j.journal->>'version'='9' and j.journal #>> '{profile,feedSharing}'='true'))));
create policy shared_update on public.hybride_shared_progress for update to authenticated using(user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true' and (visibility='friends' or j.journal->>'version' in ('6','7','8','9')) and (feed='[]'::jsonb or (visibility='circle' and j.journal->>'version'='9' and j.journal #>> '{profile,feedSharing}'='true'))));
-- Immediate feed revocation in the same journal transaction, also for stale devices.
create function hybride_private.clear_feed_on_revoke() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.journal #>> '{profile,sharing}' is distinct from 'true' or new.journal #>> '{profile,feedSharing}' is distinct from 'true' then
 update public.hybride_shared_progress set feed='[]'::jsonb where user_id=new.user_id and feed<>'[]'::jsonb;
 end if;return new;
end $$;
revoke all on function hybride_private.clear_feed_on_revoke() from public,anon,authenticated;
create trigger hybride_v36_feed_revoke after update on public.hybride_journal for each row execute function hybride_private.clear_feed_on_revoke();
create table public.hybride_cheers(
 sender uuid not null references public.hybride_shared_progress(user_id) on delete cascade,
 recipient uuid not null references public.hybride_shared_progress(user_id) on delete cascade,
 week date not null check(extract(isodow from week)=1),
 primary key(sender,recipient,week),check(sender<>recipient)
);
create index hybride_cheers_recipient_week on public.hybride_cheers(recipient,week);
alter table public.hybride_cheers enable row level security;
revoke all on public.hybride_cheers from public,anon,authenticated;
grant select,insert on public.hybride_cheers to authenticated;
create policy cheers_read on public.hybride_cheers for select to authenticated using(
 ((select auth.uid())=sender or (select auth.uid())=recipient) and exists(select from public.hybride_members where user_id=(select auth.uid()))
 and exists(select from public.hybride_shared_progress p where p.user_id=sender and p.visibility='circle')
 and exists(select from public.hybride_shared_progress p where p.user_id=recipient and p.visibility='circle'));
create policy cheers_insert on public.hybride_cheers for insert to authenticated with check(
 sender=(select auth.uid()) and week=date_trunc('week',now() at time zone 'Europe/Paris')::date
 and exists(select from public.hybride_members where user_id=(select auth.uid()))
 and exists(select from public.hybride_shared_progress p where p.user_id=sender and p.visibility='circle')
 and exists(select from public.hybride_shared_progress p where p.user_id=recipient and p.visibility='circle'));
alter table public.hybride_garmin_connections add column last_imported integer not null default 0 check(last_imported>=0),add column diagnostic text not null default '' check(length(diagnostic)<=100);
commit;
