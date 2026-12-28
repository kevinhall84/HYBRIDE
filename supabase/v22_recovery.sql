-- Format 4 protects recovery entries against older clients.
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4')
);
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4')
);
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.journal->>'version' in ('2','3','4') and
  (case new.journal->>'version' when '1' then 1 when '2' then 2 when '3' then 3 when '4' then 4 else 0 end) <
  (case old.journal->>'version' when '2' then 2 when '3' then 3 when '4' then 4 else 0 end) then
    raise exception 'HYBRIDE client outdated: refresh to version 2.2.0' using errcode='22023';
 end if;
 new.revision=old.revision+1; new.updated_at=now(); return new;
end; $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;
