-- V4.0: same format 12, snapshot reports caller revision; aggregate scope matches monthly cohort.
begin;
create or replace function hybride_private.circle_snapshot() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=hybride_private.circle_today(); current_month date:=date_trunc('month',d)::date; l jsonb; out jsonb; own_revision bigint;
begin
 if u is null or not exists(select 1 from public.hybride_members where user_id=u) then raise exception 'Circle unavailable' using errcode='42501';end if;
 if exists(select 1 from hybride_private.circle_members where user_id=u) then
  perform hybride_private.circle_finalize();
 end if;
 l=hybride_private.circle_ledger(u);
 -- Sync the caller only, preserving optimistic revisions and the existing archive ownership check.
 update public.hybride_journal set journal=journal||jsonb_build_object('circleAwards',l->'awards','circleTitles',l->'titles')
 where user_id=u and journal->>'version' in ('10','11','12') and (journal->'circleAwards' is distinct from l->'awards' or journal->'circleTitles' is distinct from l->'titles');
 select revision into own_revision from public.hybride_journal where user_id=u;
 if not exists(select 1 from hybride_private.circle_members where user_id=u) then return l||jsonb_build_object('enabled',false,'journal_revision',own_revision);end if;
 with gw as materialized (select * from hybride_private.circle_group_weeks()),
 weeks as materialized (select * from hybride_private.circle_weeks()),
 acts as materialized (select * from hybride_private.circle_activity()),
 members as (select count(*) n,min(since) since from hybride_private.circle_members),
 month_keys as (select k::date m from members cross join lateral generate_series(date_trunc('month',since)::date,current_month-1,interval '1 month') k),
 monthly as (
  select k.m, (select count(*) from acts a where a.day>=k.m and a.day<k.m+interval '1 month') activities,
  (select count(distinct uid) from acts a where a.day>=k.m and a.day<k.m+interval '1 month') athletes,
  (select count(*) from gw where valid and week+6>=k.m and week+6<k.m+interval '1 month') shared_weeks,
  (select coalesce(sum(sport_xp),0) from weeks where week+6>=k.m and week+6<k.m+interval '1 month') sport_xp,
  (select count(distinct month) from hybride_private.circle_awards a join hybride_private.circle_members cm using(user_id) where a.month=k.m and a.month>=date_trunc('month',cm.since)::date) quests,
  (select coalesce(sum(xp),0) from hybride_private.circle_awards a join hybride_private.circle_members cm using(user_id) where a.month=k.m and a.month>=date_trunc('month',cm.since)::date) bonus_xp,
  (select count(*) from hybride_private.circle_titles t join hybride_private.circle_members cm using(user_id) where t.awarded>=greatest(k.m,cm.since) and t.awarded<k.m+interval '1 month') titles,
  (select count(*) from hybride_private.circle_reactions r where r.created_at>=k.m::timestamp at time zone 'Europe/Paris' and r.created_at<(k.m+interval '1 month') at time zone 'Europe/Paris') reactions,
  (select coalesce(jsonb_object_agg(sport,n),'{}'::jsonb) from (select sport,count(*) n from acts a where a.day>=k.m and a.day<k.m+interval '1 month' group by sport) z) sports
  from month_keys k
 ), quest as (
  select count(*) filter(where active>=2 and valid and week+6<d) done,
  count(*) filter(where active>=2) available from gw where week+6>=current_month and week+6<current_month+interval '1 month'
 ), events as (select * from hybride_private.circle_events())
 select jsonb_build_object('enabled',true,'since',(select since from members),'members',(select n from members),
 'quest',jsonb_build_object('month',to_char(current_month,'YYYY-MM'),'xp',hybride_private.circle_quest_xp(current_month),'done',quest.done,'target',1+hybride_private.circle_quest_xp(current_month)/100,'available',quest.available),
 'total',jsonb_build_object('weeks',(select count(*) from gw where valid and week+6<d),'activities',(select count(*) from acts),'quests',(select coalesce(sum(quests),0) from monthly)),
 'months',coalesce((select jsonb_agg(to_jsonb(z)||jsonb_build_object('key',to_char(z.m,'YYYY-MM')) order by z.m desc) from monthly z),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(z) order by z.day desc,z.event) from (select e.*,coalesce((select jsonb_agg(jsonb_build_object('emoji',r.emoji,'count',r.n,'mine',r.mine)) from (select emoji,count(*) n,bool_or(sender=u) mine from hybride_private.circle_reactions where recipient=e.owner and event=e.event group by emoji) r),'[]'::jsonb) reactions from events e order by day desc,event limit 80) z),'[]'::jsonb),
 'received',coalesce((select jsonb_agg(to_jsonb(z)) from (select r.sender,r.event,r.emoji,r.created_at from hybride_private.circle_reactions r join events e on e.owner=r.recipient and e.event=r.event where r.recipient=u order by r.created_at desc limit 100) z),'[]'::jsonb))
 into out from quest;
 return l||out||jsonb_build_object('journal_revision',own_revision);
end $$;

commit;
