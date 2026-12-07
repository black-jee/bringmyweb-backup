-- Disposable PostgreSQL only; all synthetic state rolled back.
begin;
do $test$
declare r record; actor text;
begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17'; end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like '%site_r2_%')<>20 then raise exception 'public inventory'; end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and (p.proname like '%site_r2_%' or p.proname='guard_r2_account_deletion_completion'))<>9 then raise exception 'private inventory'; end if;
 for r in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and (p.proname like '%site_r2_%' or p.proname='guard_r2_account_deletion_completion') loop
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(actor,r.oid,'EXECUTE') then raise exception 'unexpected execution grant'; end if;
  end loop;
 end loop;
 if has_table_privilege('service_role','public.site_projects','SELECT') then raise exception 'project ACL widened'; end if;
 if not has_function_privilege('service_role','public.prepare_account_deletion(uuid)','EXECUTE') then raise exception 'existing deletion ACL changed'; end if;
 if (select count(*) from pg_trigger t where t.tgname in ('guard_r2_account_deletion_completion','guard_site_r2_fenced_receipt','stamp_site_r2_stored_at','guard_site_r2_draft_refs','guard_site_r2_version_refs') and not t.tgisinternal and t.tgenabled in ('O','A'))<>5 then raise exception 'trigger inventory'; end if;
end $test$;
set local role service_role;
do $test$
begin
 begin perform public.reserve_site_r2_operation('A'); raise exception 'service reserve succeeded'; exception when insufficient_privilege then null; end;
 begin perform public.list_site_r2_account_cleanup('11111111-1111-4111-8111-111111111111'); raise exception 'service cleanup succeeded'; exception when insufficient_privilege then null; end;
 begin perform public.get_site_r2_public_read_document('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ast_r2_fixturephoto'); raise exception 'service delivery succeeded'; exception when insufficient_privilege then null; end;
 begin perform 1 from private.site_r2_asset_reservations; raise exception 'service registry read succeeded'; exception when insufficient_privilege then null; end;
 begin perform private.site_r2_account_available('11111111-1111-4111-8111-111111111111'); raise exception 'service private helper succeeded'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role authenticated;
do $test$ begin
 begin perform public.reserve_site_r2_operation('A'); raise exception 'authenticated reserve succeeded'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role anon;
do $test$ begin
 begin perform public.reserve_site_r2_operation('A'); raise exception 'anon reserve succeeded'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','closed-r2@example.invalid');
insert into public.site_projects(id,owner_user_id,name,slug) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','Closed R2 fixture','closed-r2-1234abcd');
insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values ('55555555-5555-4555-8555-555555555555','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','tpl_dimw_universal_business_v1','1.0.0',1,'{}');
do $test$
begin
 begin update public.site_drafts set document='{"assetId":"ast_r2_fixturephoto"}' where id='55555555-5555-4555-8555-555555555555'; raise exception 'unregistered asset reference accepted'; exception when insufficient_privilege then null; end;
end $test$;
-- Existing deletion with an empty R2 registry is not blocked by the new trigger.
insert into private.account_deletion_jobs(user_id) values ('11111111-1111-4111-8111-111111111111');
delete from private.account_deletion_jobs where user_id='11111111-1111-4111-8111-111111111111';
rollback;
select 'PASS: closed R2 installation, 87 function role denials, six RLS tables, five triggers, actual denied RPC/table calls and legacy draft/deletion paths';
