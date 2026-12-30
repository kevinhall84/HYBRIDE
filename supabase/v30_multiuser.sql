-- HYBRIDE V3. Additive migration: preserve every journal and revision.
-- Public signup stays disabled; manually grant membership after creating a confirmed Auth user.
begin;
create table public.hybride_members (
 user_id uuid primary key references auth.users(id) on delete cascade
);
insert into public.hybride_members(user_id) select user_id from public.hybride_journal;
alter table public.hybride_members enable row level security;
alter table public.hybride_members force row level security;
revoke all on public.hybride_members from public, anon, authenticated;
grant select on public.hybride_members to authenticated;
create policy members_self on public.hybride_members for select to authenticated using (user_id=(select auth.uid()));

-- Authorised accounts only; journals are NEVER readable by friends.
drop policy journal_read on public.hybride_journal;
drop policy journal_create on public.hybride_journal;
drop policy journal_update on public.hybride_journal;
create policy journal_read on public.hybride_journal for select to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.hybride_members m where m.user_id=(select auth.uid())));
create policy journal_create on public.hybride_journal for insert to authenticated
 with check (user_id=(select auth.uid()) and exists(select 1 from public.hybride_members m where m.user_id=(select auth.uid())));
create policy journal_update on public.hybride_journal for update to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.hybride_members m where m.user_id=(select auth.uid())))
 with check (user_id=(select auth.uid()) and exists(select 1 from public.hybride_members m where m.user_id=(select auth.uid())));
drop policy journal_history_read on public.hybride_journal_history;
create policy journal_history_read on public.hybride_journal_history for select to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.hybride_members m where m.user_id=(select auth.uid())));

alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5')
);
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check (
 jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5')
);
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5') and
    (new.journal->>'version')::integer < (old.journal->>'version')::integer then
   raise exception 'HYBRIDE client outdated: refresh to V3' using errcode='22023';
 end if;
 new.revision=old.revision+1; new.updated_at=now(); return new;
end; $$;
revoke all on function public.hybride_revision() from public, anon, authenticated;

create table public.hybride_friendships (
 id uuid primary key default gen_random_uuid(),
 requester uuid not null references public.hybride_members(user_id) on delete cascade,
 recipient uuid not null references public.hybride_members(user_id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted')),
 created_at timestamptz not null default now(),
 check(requester<>recipient)
);
create unique index hybride_friend_pair on public.hybride_friendships(least(requester,recipient),greatest(requester,recipient));
create index hybride_friend_requester on public.hybride_friendships(requester);
create index hybride_friend_recipient on public.hybride_friendships(recipient);
alter table public.hybride_friendships enable row level security;
alter table public.hybride_friendships force row level security;
revoke all on public.hybride_friendships from public, anon, authenticated;
grant select, delete on public.hybride_friendships to authenticated;
grant insert(requester,recipient), update(status) on public.hybride_friendships to authenticated;
create policy friendship_read on public.hybride_friendships for select to authenticated
 using ((select auth.uid()) in (requester,recipient));
create policy friendship_request on public.hybride_friendships for insert to authenticated
 with check (requester=(select auth.uid()) and status='pending');
create policy friendship_accept on public.hybride_friendships for update to authenticated
 using (recipient=(select auth.uid()) and status='pending') with check (recipient=(select auth.uid()) and status='accepted');
create policy friendship_remove on public.hybride_friendships for delete to authenticated
 using ((select auth.uid()) in (requester,recipient));

-- Only the nickname, cosmetic title, rank, and capped weekly counts/targets are published.
-- The validation rejects extra keys, notes, raw activity details or health data.
create function public.hybride_valid_weeks(v jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare w jsonb; k text; n numeric;
begin
 if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)>9 or pg_column_size(v)>12000 then return false; end if;
 for w in select value from jsonb_array_elements(v) loop
   if jsonb_typeof(w) is distinct from 'object' or not (w ?& array['week','progress','valid','paused','strength','run','other','targets'])
      or (w - array['week','progress','valid','paused','strength','run','other','targets']) <> '{}'::jsonb then return false; end if;
   if jsonb_typeof(w->'week') is distinct from 'string' or (w->>'week') !~ '^\d{4}-\d{2}-\d{2}$' or extract(isodow from (w->>'week')::date)<>1 then return false; end if;
   if jsonb_typeof(w->'valid') is distinct from 'boolean' or jsonb_typeof(w->'paused') is distinct from 'boolean' then return false; end if;
   if w->'progress'<>'null'::jsonb then
     if jsonb_typeof(w->'progress') is distinct from 'number' then return false; end if;
     n=(w->>'progress')::numeric;if n<>trunc(n) or n<0 or n>100 then return false; end if;
   end if;
   if jsonb_typeof(w->'targets') is distinct from 'object' or not (w->'targets' ?& array['strength','run','other'])
     or (w->'targets' - array['strength','run','other']) <> '{}'::jsonb then return false; end if;
   foreach k in array array['strength','run','other'] loop
     if jsonb_typeof(w->k) is distinct from 'number' or jsonb_typeof(w->'targets'->k) is distinct from 'number' then return false; end if;
     n=(w->>k)::numeric;if n<>trunc(n) or n<0 or n>7 then return false; end if;
     n=(w->'targets'->>k)::numeric;if n<>trunc(n) or n<0 or n>7 then return false; end if;
   end loop;
 end loop;
 return true;
exception when others then return false;
end; $$;
revoke all on function public.hybride_valid_weeks(jsonb) from public, anon;
grant execute on function public.hybride_valid_weeks(jsonb) to authenticated;
create table public.hybride_shared_progress (
 user_id uuid primary key references public.hybride_members(user_id) on delete cascade,
 display_name text not null check(length(btrim(display_name)) between 1 and 40),
 rank text not null check(rank in ('D','C','B','A','S')),
 title text not null default '' check(length(title)<=60),
 weeks jsonb not null check(public.hybride_valid_weeks(weeks)),
 updated_at timestamptz not null default now()
);
alter table public.hybride_shared_progress enable row level security;
alter table public.hybride_shared_progress force row level security;
revoke all on public.hybride_shared_progress from public, anon, authenticated;
grant select, delete on public.hybride_shared_progress to authenticated;
grant insert(user_id,display_name,rank,title,weeks,updated_at), update(user_id,display_name,rank,title,weeks,updated_at) on public.hybride_shared_progress to authenticated;
create policy shared_read on public.hybride_shared_progress for select to authenticated using (
 user_id=(select auth.uid()) or exists(select 1 from public.hybride_friendships f where f.status='accepted' and
 ((f.requester=(select auth.uid()) and f.recipient=user_id) or (f.recipient=(select auth.uid()) and f.requester=user_id)))
);
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true')
);
create policy shared_update on public.hybride_shared_progress for update to authenticated using (user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select 1 from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true')
);
create policy shared_delete on public.hybride_shared_progress for delete to authenticated using (user_id=(select auth.uid()));
-- Disabling sharing in the journal atomically removes the existing public summary.
create function public.hybride_unshare() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal #>> '{profile,sharing}' is distinct from 'true' then
   delete from public.hybride_shared_progress where user_id=new.user_id;
 end if;
 return new;
end; $$;
revoke all on function public.hybride_unshare() from public, anon, authenticated;
create trigger hybride_unshare after insert or update on public.hybride_journal for each row execute function public.hybride_unshare();
commit;

-- After manually creating a confirmed friend account in Authentication > Users:
-- insert into public.hybride_members(user_id)
-- select id from auth.users where email='<FRIEND_EMAIL>' and email_confirmed_at is not null and not is_anonymous;
