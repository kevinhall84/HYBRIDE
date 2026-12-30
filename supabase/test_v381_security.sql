-- Synthetic fixtures only, rolled back after testing.
begin;
insert into auth.users(id,email) values ('f3810000-0000-4000-8000-000000000001','v381-test@example.invalid');
insert into public.hybride_members(user_id) values ('f3810000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','f3810000-0000-4000-8000-000000000001',true);
insert into public.hybride_journal(user_id,journal) values ('f3810000-0000-4000-8000-000000000001','{"version":11,"profile":{"sharing":true,"feedSharing":false}}');
insert into public.hybride_garmin_connections(user_id,lease_until) values ('f3810000-0000-4000-8000-000000000001',now()+interval '4 minutes');
set local role service_role;
do $$
declare u uuid:='f3810000-0000-4000-8000-000000000001'; rev bigint; payload jsonb:='{"display_name":"Fixture","rank":"D","title":"","weeks":[],"feed":[{"date":"2026-12-30","sport":"run","count":1}]}';
begin
 select revision into rev from public.hybride_journal where user_id=u;
 if not public.hybride_garmin_publish_summary(u,rev,payload) then raise exception 'cannot publish';end if;
 if (select feed from public.hybride_shared_progress where user_id=u)<>'[]'::jsonb then raise exception 'feed consent ignored';end if;
 if public.hybride_garmin_publish_summary(u,rev+1,payload) then raise exception 'stale revision accepted';end if;
 update public.hybride_garmin_connections set lease_until=null where user_id=u;
 begin perform public.hybride_garmin_publish_summary(u,rev,payload);raise exception 'missing lease accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin update public.hybride_journal set journal=jsonb_set(journal,'{version}','10') where user_id=auth.uid();raise exception 'downgrade accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
do $$ begin if has_function_privilege('authenticated','public.hybride_garmin_publish_summary(uuid,bigint,jsonb)','execute') or has_function_privilege('anon','public.hybride_garmin_publish_summary(uuid,bigint,jsonb)','execute') then raise exception 'Unexpected public grant'; end if;end $$;
select 'V3.8.1 SQL fixture passed' result;
rollback;