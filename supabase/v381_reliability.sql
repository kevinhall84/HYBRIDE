-- V3.8.1: version guard, fixed quest target, bounded Garmin scanning and summary.
begin;
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check(jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8','9','10','11'));
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check(jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8','9','10','11'));
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5','6','7','8','9','10','11') and (new.journal->>'version')::integer < (old.journal->>'version')::integer then
 raise exception 'HYBRIDE client outdated: refresh to V3.8.1' using errcode='22023';end if;
 new.revision=old.revision+1;new.updated_at=now();return new;
end $$;
drop policy shared_insert on public.hybride_shared_progress;
drop policy shared_update on public.hybride_shared_progress;
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true' and (visibility='friends' or j.journal->>'version' in ('6','7','8','9','10','11')) and (feed='[]'::jsonb or (visibility='circle' and j.journal->>'version' in ('9','10','11') and j.journal #>> '{profile,feedSharing}'='true'))));
create policy shared_update on public.hybride_shared_progress for update to authenticated using(user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true' and (visibility='friends' or j.journal->>'version' in ('6','7','8','9','10','11')) and (feed='[]'::jsonb or (visibility='circle' and j.journal->>'version' in ('9','10','11') and j.journal #>> '{profile,feedSharing}'='true'))));


create or replace function hybride_private.circle_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare l jsonb;
begin
 if new.journal->>'version' in ('10','11') then
  l=hybride_private.circle_ledger(new.user_id);
  new.journal=new.journal||jsonb_build_object('circleAwards',l->'awards','circleTitles',l->'titles');
 end if;
 return new;
end $$;

create or replace function hybride_private.circle_consent() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.journal->>'version' in ('10','11') and new.journal#>>'{profile,sharing}'='true' and new.journal#>>'{profile,circleSharing}'='true' and exists(select 1 from public.hybride_members where user_id=new.user_id) then
  insert into hybride_private.circle_members values(new.user_id,hybride_private.circle_today()) on conflict do nothing;
 else
  delete from hybride_private.circle_members where user_id=new.user_id;
 end if;
 if new.journal#>>'{profile,feedSharing}' is distinct from 'true' then
  delete from hybride_private.circle_reactions where recipient=new.user_id;
 end if;
 return new;
end $$;

create or replace function hybride_private.circle_finalize() returns void language plpgsql security definer set search_path='' as $$
declare d date:=hybride_private.circle_today();
begin
 with gw as materialized (select * from hybride_private.circle_group_weeks() where week+6<date_trunc('month',d)::date and active>=2),
 met as (
  select date_trunc('month',week+6)::date m,count(*) filter(where valid) successes,count(*) available
  from gw group by 1
 ), won as (select m from met where successes>=1+hybride_private.circle_quest_xp(m)/100 and successes>0),
 eligible as (
  select distinct w.uid,won.m from won join gw on date_trunc('month',gw.week+6)::date=won.m and gw.valid
  join hybride_private.circle_weeks() w on w.week=gw.week and w.valid and not w.paused
  join hybride_private.circle_members cm on cm.user_id=w.uid and cm.since<=w.week
 )
 insert into hybride_private.circle_awards(user_id,month,awarded,xp)
 select uid,m,d,hybride_private.circle_quest_xp(m) from eligible on conflict do nothing;

 with gw as materialized (select * from hybride_private.circle_group_weeks() where week+6<d and valid),
 own_weeks as (
  select w.uid,count(*) n from gw join hybride_private.circle_weeks() w on w.week=gw.week and w.valid and not w.paused
  join hybride_private.circle_members cm on cm.user_id=w.uid and cm.since<=w.week group by 1
 ), own_awards as (select user_id,count(*) n from hybride_private.circle_awards group by 1),
 act as materialized (select * from hybride_private.circle_activity()),
 counts as (select m.user_id,count(a.day) n from hybride_private.circle_members m left join act a on a.day>=m.since
 where (select count(*) from hybride_private.circle_members)>=2 and exists(select 1 from act x where x.uid=m.user_id) group by 1),
 eligible as (
  select m.user_id,v.id from hybride_private.circle_members m left join own_weeks w on w.uid=m.user_id left join own_awards a on a.user_id=m.user_id left join counts c on c.user_id=m.user_id
  cross join lateral (values('pact',coalesce(w.n,0)>=4),('circle-union',coalesce(a.n,0)>=1),('circle-iron',coalesce(c.n,0)>=100),('circle-unstoppable',coalesce(w.n,0)>=12),('circle-invincible',coalesce(w.n,0)>=24),('circle-road',coalesce(a.n,0)>=10),('circle-brotherhood',coalesce(w.n,0)>=52)) v(id,ok)
  where v.ok
 )
 insert into hybride_private.circle_titles(user_id,id,awarded) select user_id,id,d from eligible on conflict do nothing;
end $$;

create or replace function hybride_private.circle_snapshot() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=hybride_private.circle_today(); current_month date:=date_trunc('month',d)::date; l jsonb; out jsonb;
begin
 if u is null or not exists(select 1 from public.hybride_members where user_id=u) then raise exception 'Circle unavailable' using errcode='42501';end if;
 if exists(select 1 from hybride_private.circle_members where user_id=u) then
  perform hybride_private.circle_finalize();
 end if;
 l=hybride_private.circle_ledger(u);
 -- Sync the caller only, preserving optimistic revisions and the existing archive ownership check.
 update public.hybride_journal set journal=journal||jsonb_build_object('circleAwards',l->'awards','circleTitles',l->'titles')
 where user_id=u and journal->>'version' in ('10','11') and (journal->'circleAwards' is distinct from l->'awards' or journal->'circleTitles' is distinct from l->'titles');
 if not exists(select 1 from hybride_private.circle_members where user_id=u) then return l||jsonb_build_object('enabled',false);end if;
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
 'total',jsonb_build_object('weeks',(select count(*) from gw where valid and week+6<d),'activities',(select count(*) from acts),'quests',(select count(distinct month) from hybride_private.circle_awards a join hybride_private.circle_members cm using(user_id))),
 'months',coalesce((select jsonb_agg(to_jsonb(z)||jsonb_build_object('key',to_char(z.m,'YYYY-MM')) order by z.m desc) from monthly z),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(z) order by z.day desc,z.event) from (select e.*,coalesce((select jsonb_agg(jsonb_build_object('emoji',r.emoji,'count',r.n,'mine',r.mine)) from (select emoji,count(*) n,bool_or(sender=u) mine from hybride_private.circle_reactions where recipient=e.owner and event=e.event group by emoji) r),'[]'::jsonb) reactions from events e order by day desc,event limit 80) z),'[]'::jsonb),
 'received',coalesce((select jsonb_agg(to_jsonb(z)) from (select r.sender,r.event,r.emoji,r.created_at from hybride_private.circle_reactions r join events e on e.owner=r.recipient and e.event=r.event where r.recipient=u order by r.created_at desc limit 100) z),'[]'::jsonb))
 into out from quest;
 return l||out;
end $$;

-- Cursor only moves after a complete, saved scan; NULL starts from original activation.
alter table public.hybride_garmin_connections add column scan_from date;
-- Service-only, revision-checked shared summary. Never publish another person's journal.
grant insert(user_id,display_name,rank,title,weeks,visibility,feed,updated_at),update(display_name,rank,title,weeks,visibility,feed,updated_at) on public.hybride_shared_progress to service_role;
grant execute on function public.hybride_valid_weeks(jsonb) to service_role;
create function public.hybride_garmin_publish_summary(owner_id uuid,expected_revision bigint,payload jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
declare j jsonb;
begin
 if current_setting('role',true)<>'service_role' or not exists(select 1 from public.hybride_garmin_connections c where c.user_id=owner_id and c.enabled and c.lease_until>now()) then raise exception 'Worker lease required' using errcode='42501';end if;
 select journal into j from public.hybride_journal where user_id=owner_id and revision=expected_revision for share;
 if not found then return false;end if;
 if j#>>'{profile,sharing}' is distinct from 'true' then
  delete from public.hybride_shared_progress where user_id=owner_id;return true;
 end if;
 if payload is null or jsonb_typeof(payload)<>'object' then return false;end if;
 insert into public.hybride_shared_progress(user_id,display_name,rank,title,weeks,visibility,feed,updated_at)
 values(owner_id,payload->>'display_name',payload->>'rank',payload->>'title',payload->'weeks','circle',case when j#>>'{profile,feedSharing}'='true' then payload->'feed' else '[]'::jsonb end,now())
 on conflict(user_id) do update set display_name=excluded.display_name,rank=excluded.rank,title=excluded.title,weeks=excluded.weeks,visibility=excluded.visibility,feed=excluded.feed,updated_at=excluded.updated_at;
 return true;
end $$;
revoke all on function public.hybride_garmin_publish_summary(uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.hybride_garmin_publish_summary(uuid,bigint,jsonb) to service_role;
commit;
