alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2')
);
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.journal->>'version'='2' and new.journal->>'version'='1' then
   raise exception 'HYBRIDE client outdated: refresh to version 2.1' using errcode='22023';
 end if;
 new.revision=old.revision+1; new.updated_at=now(); return new;
end $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;
create table public.hybride_journal_history (
 user_id uuid not null references auth.users(id) on delete cascade,
 revision bigint not null check (revision>0),
 updated_at timestamptz not null,
 journal jsonb not null check (jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2')),
 primary key (user_id,revision)
);
alter table public.hybride_journal_history enable row level security;
alter table public.hybride_journal_history force row level security;
revoke all on public.hybride_journal_history from public, anon, authenticated;
grant select on public.hybride_journal_history to authenticated;
create policy journal_history_read on public.hybride_journal_history for select to authenticated using ((select auth.uid())=user_id);
insert into public.hybride_journal_history(user_id,revision,updated_at,journal)
 select user_id,revision,updated_at,journal from public.hybride_journal;
create schema hybride_private;
revoke all on schema hybride_private from public, anon, authenticated;
create function hybride_private.archive_journal() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is distinct from new.user_id then raise exception 'Archive ownership check failed' using errcode='42501'; end if;
 insert into public.hybride_journal_history(user_id,revision,updated_at,journal)
 values (new.user_id,new.revision,new.updated_at,new.journal);
 -- Last 20 revisions plus newest per UTC day for 30 days, up to 40 MB measured journal payload.
 with ranked as (
 select revision,updated_at,pg_column_size(journal) as bytes,
 row_number() over(order by revision desc) as recent,
 row_number() over(partition by (updated_at at time zone 'UTC')::date order by revision desc) as daily
 from public.hybride_journal_history where user_id=new.user_id
 ), budget as (
 select revision,recent,sum(bytes) over(order by revision desc) as total_bytes
 from ranked where recent<=20 or (daily=1 and updated_at>=new.updated_at-interval '30 days')
 )
 delete from public.hybride_journal_history h where h.user_id=new.user_id
 and not exists(select 1 from budget b where b.revision=h.revision and (b.recent=1 or b.total_bytes<=41943040));
 return new;
end $$;
revoke all on function hybride_private.archive_journal() from public, anon, authenticated;
create trigger hybride_archive after insert or update on public.hybride_journal for each row execute function hybride_private.archive_journal();

