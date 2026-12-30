-- V3.8: consent-gated cooperative aggregates and idempotent server rewards.
begin;
alter table public.hybride_journal drop constraint hybride_journal_journal_check;
alter table public.hybride_journal add constraint hybride_journal_journal_check check(jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8','9','10'));
alter table public.hybride_journal_history drop constraint hybride_journal_history_journal_check;
alter table public.hybride_journal_history add constraint hybride_journal_history_journal_check check(jsonb_typeof(journal)='object' and coalesce(journal->>'version','') in ('1','2','3','4','5','6','7','8','9','10'));
alter table public.hybride_shared_progress drop constraint hybride_shared_progress_rank_check;
alter table public.hybride_shared_progress add constraint hybride_shared_progress_rank_check check(rank in ('D','D+','C','C+','B','B+','A','A+','S','SS'));
create or replace function public.hybride_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.journal->>'version' in ('1','2','3','4','5','6','7','8','9','10') and (new.journal->>'version')::integer < (old.journal->>'version')::integer then
 raise exception 'HYBRIDE client outdated: refresh to V3.8' using errcode='22023';end if;
 new.revision=old.revision+1;new.updated_at=now();return new;
end $$;
drop policy shared_insert on public.hybride_shared_progress;
drop policy shared_update on public.hybride_shared_progress;
create policy shared_insert on public.hybride_shared_progress for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true' and (visibility='friends' or j.journal->>'version' in ('6','7','8','9','10')) and (feed='[]'::jsonb or (visibility='circle' and j.journal->>'version' in ('9','10') and j.journal #>> '{profile,feedSharing}'='true'))));
create policy shared_update on public.hybride_shared_progress for update to authenticated using(user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select from public.hybride_journal j where j.user_id=(select auth.uid()) and j.journal #>> '{profile,sharing}'='true' and (visibility='friends' or j.journal->>'version' in ('6','7','8','9','10')) and (feed='[]'::jsonb or (visibility='circle' and j.journal->>'version' in ('9','10') and j.journal #>> '{profile,feedSharing}'='true'))));

-- The only new retained records are consent date, earned rewards and reactions.
-- No copies of weight, loads, distances, notes, health, GPS, or raw journals.
create table hybride_private.circle_members(
 user_id uuid primary key references public.hybride_members(user_id) on delete cascade,
 since date not null
);
create table hybride_private.circle_awards(
 user_id uuid not null references public.hybride_members(user_id) on delete cascade,
 month date not null check(extract(day from month)=1),
 awarded date not null, xp integer not null check(xp in (100,200,300)),
 primary key(user_id,month),check(awarded>=month+interval '1 month')
);
create table hybride_private.circle_titles(
 user_id uuid not null references public.hybride_members(user_id) on delete cascade,
 id text not null check(id in ('pact','circle-union','circle-iron','circle-unstoppable','circle-invincible','circle-road','circle-brotherhood')),
 awarded date not null, primary key(user_id,id)
);
create table hybride_private.circle_reactions(
 sender uuid not null references hybride_private.circle_members(user_id) on delete cascade,
 recipient uuid not null references hybride_private.circle_members(user_id) on delete cascade,
 event text not null check(length(event)<=100),
 emoji text not null check(emoji in ('🔥','💪','👏','❤️')),
 created_at timestamptz not null default now(),primary key(sender,recipient,event),check(sender<>recipient)
);
create index circle_reactions_recipient on hybride_private.circle_reactions(recipient,created_at);
alter table hybride_private.circle_members enable row level security;
alter table hybride_private.circle_awards enable row level security;
alter table hybride_private.circle_titles enable row level security;
alter table hybride_private.circle_reactions enable row level security;
revoke all on hybride_private.circle_members,hybride_private.circle_awards,hybride_private.circle_titles,hybride_private.circle_reactions from public,anon,authenticated,service_role;

create function hybride_private.circle_today() returns date language sql stable set search_path='' as $$select (now() at time zone 'Europe/Paris')::date$$;
create function hybride_private.circle_array(v jsonb) returns jsonb language sql immutable set search_path='' as $$select case when jsonb_typeof(v)='array' then v else '[]'::jsonb end$$;
create function hybride_private.circle_date(v text) returns date language plpgsql immutable set search_path='' as $$
begin
 if v is null or v !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then return null;end if;
 return v::date;
exception when others then return null;end $$;
create function hybride_private.circle_n(v text, fallback integer) returns integer language sql immutable set search_path='' as $$select case when v ~ '^[0-7]$' then v::integer else fallback end$$;
create function hybride_private.circle_ledger(u uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('awards',coalesce((select jsonb_agg(jsonb_build_object('month',to_char(month,'YYYY-MM'),'date',awarded,'xp',xp) order by month) from hybride_private.circle_awards where user_id=u),'[]'::jsonb),
 'titles',coalesce((select jsonb_agg(jsonb_build_object('id',id,'date',awarded) order by id) from hybride_private.circle_titles where user_id=u),'[]'::jsonb))
$$;
-- Authoritative award fields cannot be forged via journal import/update.
create function hybride_private.circle_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare l jsonb;
begin
 if new.journal->>'version'='10' then
  l=hybride_private.circle_ledger(new.user_id);
  new.journal=new.journal||jsonb_build_object('circleAwards',l->'awards','circleTitles',l->'titles');
 end if;
 return new;
end $$;
create trigger hybride_v38_circle_guard before insert or update on public.hybride_journal for each row execute function hybride_private.circle_guard();
create function hybride_private.circle_consent() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.journal->>'version'='10' and new.journal#>>'{profile,sharing}'='true' and new.journal#>>'{profile,circleSharing}'='true' and exists(select 1 from public.hybride_members where user_id=new.user_id) then
  insert into hybride_private.circle_members values(new.user_id,hybride_private.circle_today()) on conflict do nothing;
 else
  delete from hybride_private.circle_members where user_id=new.user_id;
 end if;
 if new.journal#>>'{profile,feedSharing}' is distinct from 'true' then
  delete from hybride_private.circle_reactions where recipient=new.user_id;
 end if;
 return new;
end $$;
create trigger hybride_v38_circle_consent after insert or update on public.hybride_journal for each row execute function hybride_private.circle_consent();

-- Internal only: safe, minimal projection of opted-in journals.
create function hybride_private.circle_activity() returns table(uid uuid, day date,sport text) language sql stable set search_path='' as $$
 select m.user_id,d.day,a.sport
 from hybride_private.circle_members m join public.hybride_journal j using(user_id)
 cross join lateral (
  select x,'strength'::text as sport from jsonb_array_elements(hybride_private.circle_array(j.journal->'workouts')) x
  union all select x,'run' from jsonb_array_elements(hybride_private.circle_array(j.journal->'runs')) x
  union all select x,x->>'sport' from jsonb_array_elements(hybride_private.circle_array(j.journal->'activities')) x
 ) a cross join lateral (select hybride_private.circle_date(a.x->>'date') as day) d
 where d.day between m.since and hybride_private.circle_today()
 and a.sport in ('strength','run','cycling','swimming','ski','padel','tennis','hiking','walking','yoga','other')
$$;
create function hybride_private.circle_weeks() returns table(uid uuid,week date,paused boolean,valid boolean,sport_xp integer) language sql stable set search_path='' as $$
 with counts as (
 select a.uid,date_trunc('week',a.day)::date week,count(*) filter(where sport='strength') sn,count(*) filter(where sport='run') rn,count(*) filter(where sport not in ('strength','run')) onn
 from hybride_private.circle_activity() a group by 1,2
 ), rows as (
 select m.user_id uid,w::date week, (hybride_private.circle_array(j.journal->'pauses') ? to_char(w,'YYYY-MM-DD')) paused,
 coalesce(c.sn,0) sn,coalesce(c.rn,0) rn,coalesce(c.onn,0) onn,
 hybride_private.circle_n(g.x->>'strength',2) st,hybride_private.circle_n(g.x->>'run',2) rt,hybride_private.circle_n(g.x->>'other',0) ot
 from hybride_private.circle_members m join public.hybride_journal j using(user_id)
 cross join lateral generate_series(date_trunc('week',m.since)::date, (date_trunc('month',hybride_private.circle_today())+interval '1 month - 1 day')::date,interval '7 days') w
 left join counts c on c.uid=m.user_id and c.week=w::date
 left join lateral (select x from jsonb_array_elements(hybride_private.circle_array(j.journal->'goals')) x where hybride_private.circle_date(x->>'week')<=w::date order by x->>'week' desc limit 1) g on true
 where w::date>=m.since or w::date=date_trunc('week',m.since)::date
 ), checked as (select r.*, st+rt+ot>0 and sn>=st and rn>=rt and onn>=ot as ok from rows r)
 select uid,week,paused,ok,(100*(least(sn,3)+least(rn,3)+least(onn,3)+ok::int))::int from checked
$$;
-- Only FULL common weeks after each member opts in. A pause is neutral; >=2 active members required.
create function hybride_private.circle_group_weeks() returns table(week date,active bigint,valid boolean) language sql stable set search_path='' as $$
 select w.week,count(*) filter(where not w.paused),count(*) filter(where not w.paused)>=2 and bool_and(w.valid or w.paused)
 from hybride_private.circle_weeks() w join hybride_private.circle_members m on m.user_id=w.uid and m.since<=w.week
 group by w.week
$$;
create function hybride_private.circle_quest_xp(m date) returns integer language sql immutable set search_path='' as $$
 select 100*(1+((extract(year from m)::int*12+extract(month from m)::int-1)%3))
$$;
-- Finalize closed months, using eligible complete weeks (Sunday assigns the week to its month).
-- One award per person/month. Membership changes or repeated calls cannot duplicate a reward.
create function hybride_private.circle_finalize() returns void language plpgsql security definer set search_path='' as $$
declare d date:=hybride_private.circle_today();
begin
 with gw as materialized (select * from hybride_private.circle_group_weeks() where week+6<date_trunc('month',d)::date and active>=2),
 met as (
  select date_trunc('month',week+6)::date m,count(*) filter(where valid) successes,count(*) available
  from gw group by 1
 ), won as (select m from met where successes>=least(available,1+hybride_private.circle_quest_xp(m)/100) and successes>0),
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

-- Exploits are safe codes, never notification details; secret titles are intentionally excluded.
-- Interaction window 14 days. The durable reaction history stores only event key and emoji.
create function hybride_private.circle_events() returns table(owner uuid,event text,day date,kind text,code text,n bigint) language sql stable set search_path='' as $$
 with allowed as (
  select m.user_id,m.since,j.journal from hybride_private.circle_members m join public.hybride_journal j using(user_id)
  where j.journal#>>'{profile,feedSharing}'='true'
 ), activity as (
  select a.uid owner,'activity:'||a.day||':'||a.sport event,a.day,'activity'::text kind,a.sport code,count(*) n
  from hybride_private.circle_activity() a join allowed l on l.user_id=a.uid
  where a.day>=hybride_private.circle_today()-13 group by 1,2,3,4,5
 ), exploits as (
  select distinct l.user_id owner,x->>'id' event,hybride_private.circle_date(left(x->>'at',10)) as day,
  split_part(x->>'id',':',1) kind,split_part(x->>'id',':',2) code,1::bigint n
  from allowed l cross join lateral jsonb_array_elements(hybride_private.circle_array(l.journal->'notifications')) x
  where hybride_private.circle_date(left(x->>'at',10)) between greatest(l.since,hybride_private.circle_today()-13) and hybride_private.circle_today()
  and ((x->>'id') ~ '^rank:(D[+]?|C[+]?|B[+]?|A[+]?|S|SS)$'
  or (x->>'id') ~ '^title:(force|endurance|explorer|mountain|racket|consistent|balanced|pact|first|awake|iron|cap25|centurion|breaker|return|monarch|runner[012]|streak[012]|rare-route|rare-mobility|rare-variety|circle-union|circle-iron|circle-unstoppable|circle-invincible|circle-road|circle-brotherhood)$')
 ), quests as (
  select a.user_id owner,'quest:'||to_char(a.month,'YYYY-MM') event,a.awarded as day,'quest'::text kind,to_char(a.month,'YYYY-MM') code,1::bigint n
  from hybride_private.circle_awards a join allowed l on l.user_id=a.user_id where a.awarded between greatest(l.since,hybride_private.circle_today()-13) and hybride_private.circle_today()
 )
 select * from activity union all select * from exploits union all select * from quests
$$;
create function hybride_private.circle_react(recipient_id uuid,event_id text,reaction text) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or u=recipient_id or not exists(select 1 from hybride_private.circle_members where user_id=u)
 or not exists(select 1 from hybride_private.circle_events() e where e.owner=recipient_id and e.event=event_id) then
 raise exception 'Reaction unavailable' using errcode='42501';end if;
 if reaction is null then delete from hybride_private.circle_reactions r where r.sender=u and r.recipient=recipient_id and r.event=event_id;
 elsif reaction in ('🔥','💪','👏','❤️') then
 insert into hybride_private.circle_reactions(sender,recipient,event,emoji) values(u,recipient_id,event_id,reaction)
 on conflict(sender,recipient,event) do update set emoji=excluded.emoji;
 else raise exception 'Invalid reaction' using errcode='22023';end if;
end $$;

create function hybride_private.circle_snapshot() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=hybride_private.circle_today(); current_month date:=date_trunc('month',d)::date; l jsonb; out jsonb;
begin
 if u is null or not exists(select 1 from public.hybride_members where user_id=u) then raise exception 'Circle unavailable' using errcode='42501';end if;
 if exists(select 1 from hybride_private.circle_members where user_id=u) then
  perform hybride_private.circle_finalize();
 end if;
 l=hybride_private.circle_ledger(u);
 -- Sync the caller only, preserving optimistic revisions and the existing archive ownership check.
 update public.hybride_journal set journal=journal||jsonb_build_object('circleAwards',l->'awards','circleTitles',l->'titles')
 where user_id=u and journal->>'version'='10' and (journal->'circleAwards' is distinct from l->'awards' or journal->'circleTitles' is distinct from l->'titles');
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
 'quest',jsonb_build_object('month',to_char(current_month,'YYYY-MM'),'xp',hybride_private.circle_quest_xp(current_month),'done',quest.done,'target',case when quest.available=0 then 1+hybride_private.circle_quest_xp(current_month)/100 else least(quest.available,1+hybride_private.circle_quest_xp(current_month)/100) end,'available',quest.available),
 'total',jsonb_build_object('weeks',(select count(*) from gw where valid and week+6<d),'activities',(select count(*) from acts),'quests',(select count(distinct month) from hybride_private.circle_awards a join hybride_private.circle_members cm using(user_id))),
 'months',coalesce((select jsonb_agg(to_jsonb(z)||jsonb_build_object('key',to_char(z.m,'YYYY-MM')) order by z.m desc) from monthly z),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(z) order by z.day desc,z.event) from (select e.*,coalesce((select jsonb_agg(jsonb_build_object('emoji',r.emoji,'count',r.n,'mine',r.mine)) from (select emoji,count(*) n,bool_or(sender=u) mine from hybride_private.circle_reactions where recipient=e.owner and event=e.event group by emoji) r),'[]'::jsonb) reactions from events e order by day desc,event limit 80) z),'[]'::jsonb),
 'received',coalesce((select jsonb_agg(to_jsonb(z)) from (select r.sender,r.event,r.emoji,r.created_at from hybride_private.circle_reactions r join events e on e.owner=r.recipient and e.event=r.event where r.recipient=u order by r.created_at desc limit 100) z),'[]'::jsonb))
 into out from quest;
 return l||out;
end $$;

-- Narrow invoker wrappers; private privileged functions have explicit authorization and no raw data output.
revoke all on function hybride_private.circle_today(),hybride_private.circle_array(jsonb),hybride_private.circle_date(text),hybride_private.circle_n(text,integer),hybride_private.circle_ledger(uuid),hybride_private.circle_guard(),hybride_private.circle_consent(),hybride_private.circle_activity(),hybride_private.circle_weeks(),hybride_private.circle_group_weeks(),hybride_private.circle_quest_xp(date),hybride_private.circle_finalize(),hybride_private.circle_events(),hybride_private.circle_snapshot(),hybride_private.circle_react(uuid,text,text) from public,anon,authenticated,service_role;
grant usage on schema hybride_private to authenticated;
grant execute on function hybride_private.circle_snapshot(),hybride_private.circle_react(uuid,text,text) to authenticated;
create function public.hybride_circle_snapshot() returns jsonb language sql security invoker set search_path='' as $$select hybride_private.circle_snapshot()$$;
create function public.hybride_circle_react(recipient_id uuid,event_id text,reaction text) returns void language sql security invoker set search_path='' as $$select hybride_private.circle_react(recipient_id,event_id,reaction)$$;
revoke all on function public.hybride_circle_snapshot(),public.hybride_circle_react(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.hybride_circle_snapshot(),public.hybride_circle_react(uuid,text,text) to authenticated;
commit;
