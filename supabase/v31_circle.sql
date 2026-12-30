-- V3.1. No previous friend-specific consent is broadened.
begin;
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6'));
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6'));
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5','6') and
    (new.journal->>'version')::integer < (old.journal->>'version')::integer then
   raise exception 'HYBRIDE client outdated: refresh to V3.1' using errcode='22023';
 end if;
 new.revision=old.revision+1; new.updated_at=now(); return new;
end; $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;
alter table public.hybride_shared_progress add column visibility text not null default 'friends' check(visibility in ('friends','circle'));
grant insert(visibility),update(visibility) on public.hybride_shared_progress to authenticated;
drop policy shared_read on public.hybride_shared_progress;
create policy shared_read on public.hybride_shared_progress for select to authenticated using (
 user_id=(select auth.uid())
 or (visibility='circle' and exists(select from public.hybride_members m where m.user_id=(select auth.uid())))
 or (visibility='friends' and exists(select from public.hybride_friendships f where f.status='accepted' and
 ((f.requester=(select auth.uid()) and f.recipient=user_id) or (f.recipient=(select auth.uid()) and f.requester=user_id))))
);
drop policy shared_insert on public.hybride_shared_progress;
drop policy shared_update on public.hybride_shared_progress;
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid())
 and j.journal #>> '{profile,sharing}'='true'
 and (visibility='friends' or j.journal->>'version'='6'))
);
create policy shared_update on public.hybride_shared_progress for update to authenticated using (user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid())
 and j.journal #>> '{profile,sharing}'='true'
 and (visibility='friends' or j.journal->>'version'='6'))
);
commit;
