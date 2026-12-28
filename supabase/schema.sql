create table public.hybride_journal (
 user_id uuid primary key references auth.users(id) on delete cascade,
 journal jsonb not null check (jsonb_typeof(journal)='object' AND journal->>'version'='1'),
 revision bigint not null default 1 check (revision>0),
 updated_at timestamptz not null default now()
);
alter table public.hybride_journal enable row level security;
alter table public.hybride_journal force row level security;
revoke all on public.hybride_journal from public, anon, authenticated;
grant select on public.hybride_journal to authenticated;
grant insert (user_id,journal), update (journal) on public.hybride_journal to authenticated;
do $$
declare owner_id uuid;
begin
 if (select count(*) from auth.users) <> 1 then raise exception 'Expected exactly one personal account'; end if;
 select id into owner_id from auth.users where email_confirmed_at is not null and not is_anonymous;
 if owner_id is null then raise exception 'Expected confirmed non-anonymous account'; end if;
 execute format('create policy journal_read on public.hybride_journal for select to authenticated using ((select auth.uid())=user_id and user_id=%L::uuid)',owner_id);
 execute format('create policy journal_create on public.hybride_journal for insert to authenticated with check ((select auth.uid())=user_id and user_id=%L::uuid)',owner_id);
 execute format('create policy journal_update on public.hybride_journal for update to authenticated using ((select auth.uid())=user_id and user_id=%L::uuid) with check ((select auth.uid())=user_id and user_id=%L::uuid)',owner_id,owner_id);
end $$;
create function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.revision=old.revision+1;
 new.updated_at=now();
 return new;
end $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;
create trigger hybride_revision before update on public.hybride_journal for each row execute function public.hybride_revision();
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
