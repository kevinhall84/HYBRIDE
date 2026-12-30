-- Run ONLY against a database with v38 installed; fixtures and clock override rolled back.
begin;
create or replace function hybride_private.circle_today() returns date language sql stable set search_path='' as $$select '2027-02-01'::date$$;
insert into auth.users(id,email) values
 ('f3800000-0000-4000-8000-000000000001','v38-test-a@example.invalid'),
 ('f3800000-0000-4000-8000-000000000002','v38-test-b@example.invalid'),
 ('f3800000-0000-4000-8000-000000000003','v38-test-c@example.invalid');
insert into public.hybride_members(user_id) values ('f3800000-0000-4000-8000-000000000001'),('f3800000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','f3800000-0000-4000-8000-000000000001',true);
insert into public.hybride_journal(user_id,journal)
select 'f3800000-0000-4000-8000-000000000001',
 jsonb_build_object('version',10,'rank','D','profile',jsonb_build_object('sharing',true,'circleSharing',true,'feedSharing',true),
 'workouts',(select jsonb_agg(jsonb_build_object('date',d,'id','w'||d||n,'private','SENSITIVE')) from (values('2027-01-04'),('2027-01-11'),('2027-02-01')) x(d) cross join generate_series(1,2) n),
 'runs',(select jsonb_agg(jsonb_build_object('date',d,'id','r'||d||n,'distance',5)) from (values('2027-01-04'),('2027-01-11')) x(d) cross join generate_series(1,2) n),
 'weights',jsonb_build_array(jsonb_build_object('kg',60)),'activities','[]'::jsonb,'goals','[]'::jsonb,'pauses','[]'::jsonb,'circleAwards',jsonb_build_array(jsonb_build_object('xp',300)));
select set_config('request.jwt.claim.sub','f3800000-0000-4000-8000-000000000002',true);
insert into public.hybride_journal(user_id,journal)
select 'f3800000-0000-4000-8000-000000000002',journal from public.hybride_journal where user_id='f3800000-0000-4000-8000-000000000001';
update hybride_private.circle_members set since='2027-01-01' where user_id in ('f3800000-0000-4000-8000-000000000001','f3800000-0000-4000-8000-000000000002');
-- Test isolation: fixtures only for this simulated future time.
set local role authenticated;
do $$
declare s jsonb;
begin
 s=public.hybride_circle_snapshot();
 if not (s->>'enabled')::boolean or jsonb_array_length(s->'awards')<>1 or s#>>'{awards,0,xp}'<>'100' then raise exception 'Missing reward: %',s;end if;
 if s::text like '%SENSITIVE%' or s::text like '%"kg"%' or s::text like '%"distance"%' then raise exception 'Private data exposed';end if;
 if jsonb_array_length(public.hybride_circle_snapshot()->'awards')<>1 then raise exception 'Duplicate reward';end if;
 perform public.hybride_circle_react('f3800000-0000-4000-8000-000000000001','activity:2027-02-01:strength','🔥');
 perform public.hybride_circle_react('f3800000-0000-4000-8000-000000000001','activity:2027-02-01:strength','👏');
 begin perform public.hybride_circle_react('f3800000-0000-4000-8000-000000000002','activity:2027-02-01:strength','🔥');raise exception 'Self reaction accepted';exception when insufficient_privilege then null;end;
 begin perform public.hybride_circle_react('f3800000-0000-4000-8000-000000000001','invented','🔥');raise exception 'Invented event accepted';exception when insufficient_privilege then null;end;
 begin perform 1 from hybride_private.circle_awards;raise exception 'Direct ledger access';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','f3800000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare s jsonb;
begin
 s=public.hybride_circle_snapshot();
 if jsonb_array_length(s->'received')<>1 or s#>>'{received,0,emoji}'<>'👏' then raise exception 'Reaction not replaced';end if;
 if jsonb_array_length(s->'awards')<>1 then raise exception 'Reward missing';end if;
 update public.hybride_journal set journal=jsonb_set(journal,'{circleAwards}','[{"month":"2027-01","date":"2027-02-01","xp":300}]') where user_id=auth.uid();
 if (select journal#>>'{circleAwards,0,xp}' from public.hybride_journal where user_id=auth.uid())<>'100' then raise exception 'Forged reward persisted';end if;
 update public.hybride_journal set journal=jsonb_set(journal,'{profile,circleSharing}','false') where user_id=auth.uid();
 s=public.hybride_circle_snapshot();
 if (s->>'enabled')::boolean or s ? 'events' or jsonb_array_length(s->'awards')<>1 then raise exception 'Opt-out failed';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','f3800000-0000-4000-8000-000000000003',true);
set local role authenticated;
do $$begin
 begin perform public.hybride_circle_snapshot();raise exception 'Uninvited access';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$begin if has_function_privilege('anon','public.hybride_circle_snapshot()','execute') then raise exception 'Anonymous execute';end if;end $$;
select 'V3.8 SQL security and reward tests PASS' result;
rollback;
