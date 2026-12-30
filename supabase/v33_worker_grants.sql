-- Scheduler extension is not exposed to browser roles.
revoke all on schema net from public,anon,authenticated;
revoke all on all tables in schema net from public,anon,authenticated;
revoke execute on all functions in schema net from public,anon,authenticated;
grant select on public.hybride_journal to service_role;
grant update(journal) on public.hybride_journal to service_role;
grant select on public.hybride_members to service_role;
grant select,delete on public.hybride_shared_progress to service_role;
-- Original owner check remains mandatory for ordinary clients.
-- Only service_role with a live worker lease for the same owner can archive.
create or replace function hybride_private.archive_journal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is distinct from new.user_id and not (
  coalesce(current_setting('role',true),'')='service_role' and exists (
   select 1 from public.hybride_garmin_connections c where c.user_id=new.user_id and c.enabled and c.lease_until>now()
  )
 ) then raise exception 'Archive ownership check failed' using errcode='42501'; end if;
 insert into public.hybride_journal_history(user_id,revision,updated_at,journal)
 values (new.user_id,new.revision,new.updated_at,new.journal);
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
revoke all on function hybride_private.archive_journal() from public,anon,authenticated;
