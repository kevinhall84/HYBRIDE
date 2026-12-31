-- Run after V4 migration. Entire fixture is rolled back.
begin;
insert into auth.users(id,email,created_at,updated_at) values ('b4000000-0000-4000-8000-000000000001','hybride-v40-test@example.invalid',now(),now()),('b4000000-0000-4000-8000-000000000002','hybride-v40-test2@example.invalid',now(),now());
insert into public.hybride_members values ('b4000000-0000-4000-8000-000000000001'),('b4000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','b4000000-0000-4000-8000-000000000001',true);
set local role authenticated;
insert into public.hybride_journal(user_id,journal) values ('b4000000-0000-4000-8000-000000000001','{"version":12,"profile":{"sharing":true,"feedSharing":true,"circleSharing":true},"notifications":[],"workouts":[],"runs":[],"activities":[],"goals":[],"pauses":[]}');
do $$ declare j jsonb; rev bigint; begin j:=public.hybride_circle_snapshot();select revision into rev from public.hybride_journal where user_id=auth.uid();if (j->>'journal_revision')::bigint is distinct from rev then raise exception 'revision mismatch';end if;if (j#>>'{total,quests}')::int is distinct from (select coalesce(sum((x->>'quests')::int),0) from jsonb_array_elements(j->'months') x) then raise exception 'quest total mismatch';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub','b4000000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$ begin if exists(select from public.hybride_journal where user_id='b4000000-0000-4000-8000-000000000001') then raise exception 'privacy failure';end if;end $$;
reset role;
select 'circle snapshot revision, aggregate scope and RLS PASS' as verification;
rollback;
