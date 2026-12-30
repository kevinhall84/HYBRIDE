-- Security regression, run as administrator in a single transaction. Synthetic accounts only; rollback at end.
-- Do not run individual statements outside the transaction.
begin;
insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at) values
('f3000000-0000-4000-8000-000000000001','v3-test-a@example.invalid','authenticated','authenticated',now(),now(),now()),
('f3000000-0000-4000-8000-000000000002','v3-test-b@example.invalid','authenticated','authenticated',now(),now(),now()),
('f3000000-0000-4000-8000-000000000003','v3-test-c@example.invalid','authenticated','authenticated',now(),now(),now());
insert into public.hybride_members values ('f3000000-0000-4000-8000-000000000001'),('f3000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000001',true);
do $$ begin
 insert into public.hybride_journal(user_id,journal) values ('f3000000-0000-4000-8000-000000000001','{"version":5,"profile":{"sharing":true}}');
 insert into public.hybride_shared_progress(user_id,display_name,rank,weeks) values ('f3000000-0000-4000-8000-000000000001','Test A','D','[]');
 insert into public.hybride_friendships(requester,recipient) values ('f3000000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000002');
 update public.hybride_friendships set status='accepted' where requester='f3000000-0000-4000-8000-000000000001';
 if found then raise exception 'requester accepted own request';end if;
 begin
  insert into public.hybride_journal(user_id,journal) values ('f3000000-0000-4000-8000-000000000002','{"version":5}');
  raise exception 'cross-account insert allowed';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000002',true);
do $$ begin
 if exists(select from public.hybride_journal where user_id='f3000000-0000-4000-8000-000000000001') then raise exception 'private journal visible';end if;
 if exists(select from public.hybride_journal_history where user_id='f3000000-0000-4000-8000-000000000001') then raise exception 'private revision visible';end if;
 if exists(select from public.hybride_shared_progress where user_id='f3000000-0000-4000-8000-000000000001') then raise exception 'pending friendship exposed summary';end if;
 insert into public.hybride_journal(user_id,journal) values ('f3000000-0000-4000-8000-000000000002','{"version":5,"profile":{"sharing":true}}');
 update public.hybride_friendships set status='accepted' where recipient='f3000000-0000-4000-8000-000000000002' and requester='f3000000-0000-4000-8000-000000000001';
 if not found then raise exception 'recipient cannot accept';end if;
 if not exists(select from public.hybride_shared_progress where user_id='f3000000-0000-4000-8000-000000000001') then raise exception 'accepted friend cannot read summary';end if;
 if exists(select from public.hybride_journal where user_id='f3000000-0000-4000-8000-000000000001') then raise exception 'friend private journal visible';end if;
 update public.hybride_journal set journal='{"version":5}' where user_id='f3000000-0000-4000-8000-000000000001';
 if found then raise exception 'cross-account update';end if;
 update public.hybride_shared_progress set display_name='Changed' where user_id='f3000000-0000-4000-8000-000000000001';
 if found then raise exception 'friend summary changed';end if;
 insert into public.hybride_shared_progress(user_id,display_name,rank,weeks) values ('f3000000-0000-4000-8000-000000000002','Test B','D','[{"week":"2026-12-28","progress":100,"valid":true,"paused":false,"strength":1,"run":0,"other":2,"targets":{"strength":1,"run":0,"other":2}}]');
 insert into public.hybride_shared_progress(user_id,display_name,rank,weeks) values ('f3000000-0000-4000-8000-000000000002','Test B','C','[]') on conflict(user_id) do update set user_id=excluded.user_id,display_name=excluded.display_name,rank=excluded.rank,weeks=excluded.weeks;
 begin
  update public.hybride_shared_progress set weeks='[{"private":"not allowed"}]' where user_id='f3000000-0000-4000-8000-000000000002';
  raise exception 'invalid summary accepted';
 exception when check_violation then null;end;
end $$;
select set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000001',true);
do $$ begin
 if not exists(select from public.hybride_shared_progress where user_id='f3000000-0000-4000-8000-000000000002') then raise exception 'peer summary not available';end if;
 begin
  update public.hybride_journal set journal='{"version":4}' where user_id='f3000000-0000-4000-8000-000000000001';
  raise exception 'format downgrade accepted';
 exception when invalid_parameter_value then null;end;
 update public.hybride_journal set journal='{"version":5,"profile":{"sharing":false}}' where user_id='f3000000-0000-4000-8000-000000000001';
 if exists(select from public.hybride_shared_progress where user_id='f3000000-0000-4000-8000-000000000001') then raise exception 'unshare failed';end if;
 delete from public.hybride_friendships where requester='f3000000-0000-4000-8000-000000000001';
 if exists(select from public.hybride_shared_progress where user_id='f3000000-0000-4000-8000-000000000002') then raise exception 'removed friend visible';end if;
end $$;
select set_config('request.jwt.claim.sub','f3000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin
  insert into public.hybride_journal(user_id,journal) values ('f3000000-0000-4000-8000-000000000003','{"version":5}');
  raise exception 'unapproved user wrote journal';
 exception when insufficient_privilege then null;end;
 if exists(select from public.hybride_journal) then raise exception 'unapproved user can read';end if;
 if exists(select from public.hybride_shared_progress) then raise exception 'unapproved user saw summaries';end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin
  perform 1 from public.hybride_shared_progress;
  raise exception 'anonymous select allowed';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
