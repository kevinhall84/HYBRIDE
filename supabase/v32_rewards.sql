-- V3.2: additive format upgrade. Keeps version 6 circle consent.
begin;
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7'));
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7'));
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5','6','7') and
    (new.journal->>'version')::integer < (old.journal->>'version')::integer then
   raise exception 'HYBRIDE client outdated: refresh to V3.2' using errcode='22023';
 end if;
 new.revision=old.revision+1; new.updated_at=now(); return new;
end; $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;

drop policy shared_insert on public.hybride_shared_progress;
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid())
 and j.journal #>> '{profile,sharing}'='true'
 and (visibility='friends' or j.journal->>'version' in ('6','7')))
);
drop policy shared_update on public.hybride_shared_progress;
create policy shared_update on public.hybride_shared_progress for update to authenticated using (user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid())
 and j.journal #>> '{profile,sharing}'='true'
 and (visibility='friends' or j.journal->>'version' in ('6','7')))
);
commit;
