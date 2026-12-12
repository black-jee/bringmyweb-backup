-- Additional review-only regression against real repository support RPCs.
-- Run only after tests/support-postgres/run.sh, in its disposable CI service.
begin;
do $$ begin
 if current_database() <> 'postgres' or to_regclass('private.site_customer_support_tickets') is null
 or to_regclass('private.support_ai_mock_account_usage') is null
 or current_setting('server_version_num')::int not between 170000 and 179999 then
  raise exception 'Disposable support fixture required';
 end if;
end $$;
-- Recreate observed legacy helper semantics inside the disposable fixture only.
create or replace function private.is_platform_owner_aal2() returns boolean language sql stable as $$
 select auth.uid()='10000000-0000-4000-8000-000000000003'::uuid and private.is_active_account()
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select jsonb_build_object('aal',nullif(current_setting('request.jwt.claim.aal',true),''))
$$;
-- Three representative tables permit the exact review-only SQL to run unchanged.
create table public.organizer_event_access(id int primary key);
create table public.platform_finance_entries(id int primary key);
create table public.platform_storage_settings(id int primary key);
grant all on public.organizer_event_access,public.platform_finance_entries,public.platform_storage_settings to authenticated,service_role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.create_my_support_ticket(null,'technical_issue','Paired fixture ticket','Synthetic private message') as ticket \gset
select set_config('bmw.fixture.ticket',:'ticket',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$ begin
 if not exists(select 1 from public.list_site_customer_support_tickets(null,50,null) where ticket_id=current_setting('bmw.fixture.ticket')::uuid) then
  raise exception 'Expected pre-change AAL1 reproduction';
 end if;
end $$;
reset role;
\ir perfection-09-security-candidate.sql
set local role authenticated;
do $deny$ declare stmt text; actor text; assurance text; t uuid:=current_setting('bmw.fixture.ticket')::uuid; begin
 for actor,assurance in select * from (values
 ('10000000-0000-4000-8000-000000000003','aal1'),
 ('10000000-0000-4000-8000-000000000003',''),
 ('10000000-0000-4000-8000-000000000001','aal2'),
 ('','aal2')) fixture(actor,assurance)
 loop
 perform set_config('request.jwt.claim.sub',actor,true);
 perform set_config('request.jwt.claim.aal',assurance,true);
 foreach stmt in array array[
  'select * from public.list_site_customer_support_tickets(null,50,null)',
  format('select * from public.get_site_customer_support_ticket(%L)',t),
  format('select * from public.list_site_customer_support_internal_notes(%L)',t),
  format('select public.add_site_customer_support_internal_note(%L,%L)',t,'Denied note'),
  format('select * from public.update_site_customer_support_ticket_status(%L,%L)',t,'resolved')
 ] loop
  begin execute stmt;raise exception 'Unauthorized RPC accepted: % % %',actor,assurance,stmt;exception when insufficient_privilege then null;end;
 end loop;
 end loop;
end $deny$;
reset role;
do $effects$ declare t uuid:=current_setting('bmw.fixture.ticket')::uuid; begin
 if exists(select 1 from private.site_customer_support_internal_notes where ticket_id=t)
 or exists(select 1 from private.site_customer_support_ticket_events where ticket_id=t)
 or not exists(select 1 from private.site_customer_support_tickets where id=t and status='new') then
  raise exception 'Denied AAL1 request changed private state';
 end if;
end $effects$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claim.aal','aal2',true);
do $allow$ declare t uuid:=current_setting('bmw.fixture.ticket')::uuid; begin
 if not exists(select 1 from public.list_site_customer_support_tickets(null,50,null) where ticket_id=t) then raise exception 'AAL2 list failed';end if;
 if not exists(select 1 from public.get_site_customer_support_ticket(t) where message='Synthetic private message') then raise exception 'AAL2 detail failed';end if;
 perform public.add_site_customer_support_internal_note(t,'Authorized synthetic note');
 if not exists(select 1 from public.list_site_customer_support_internal_notes(t) where note='Authorized synthetic note') then raise exception 'AAL2 note failed';end if;
 if not exists(select 1 from public.update_site_customer_support_ticket_status(t,'in_progress') where status='in_progress') then raise exception 'AAL2 status failed';end if;
end $allow$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.get_site_customer_support_ticket(current_setting('bmw.fixture.ticket')::uuid);raise exception 'Non-owner accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $verified$ declare t uuid:=current_setting('bmw.fixture.ticket')::uuid; begin
 if (select count(*) from private.site_customer_support_internal_notes where ticket_id=t)<>1 or (select count(*) from private.site_customer_support_ticket_events where ticket_id=t)<>1 then raise exception 'Unexpected mutation count';end if;
 if has_function_privilege('anon','public.list_site_customer_support_tickets(text,integer,timestamptz)','EXECUTE') or has_function_privilege('anon','public.get_site_customer_support_ticket(uuid)','EXECUTE') or has_function_privilege('anon','public.list_site_customer_support_internal_notes(uuid)','EXECUTE') or has_function_privilege('anon','public.add_site_customer_support_internal_note(uuid,text)','EXECUTE') or has_function_privilege('anon','public.update_site_customer_support_ticket_status(uuid,text)','EXECUTE') then raise exception 'Anonymous execute grant';end if;
end $verified$;
insert into private.account_deletion_jobs(user_id) values('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.list_site_customer_support_tickets(null,50,null);raise exception 'Inactive owner accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
delete from private.account_deletion_jobs where user_id='10000000-0000-4000-8000-000000000003';
update private.site_customer_support_settings set enabled=false;
set local role authenticated;
do $$ begin
 begin perform public.list_site_customer_support_tickets(null,50,null);raise exception 'Disabled support accepted';exception when sqlstate '55000' then null;end;
end $$;
reset role;
\echo PAIRED_SUPPORT_RPC_ASSURANCE_PASSED
rollback;
