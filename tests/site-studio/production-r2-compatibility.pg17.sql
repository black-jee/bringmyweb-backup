-- Synthetic isolated full Production-baseline/payment/R2 replay only.
begin;
do $guard$
begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17'; end if;
 if has_table_privilege('service_role','public.site_projects','SELECT') then raise exception 'broad project grant'; end if;
 if to_regprocedure('private.site_project_has_preview_entitlement(uuid)') is not null or to_regprocedure('public.is_account_active_for_user(uuid)') is not null then raise exception 'Preview compatibility shim present'; end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname like 'site_r2_%' and c.relkind='r' and c.relrowsecurity)<>6 then raise exception 'registry/RLS inventory mismatch'; end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname like 'site_r2_%' and c.relkind='r' and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))) then raise exception 'client registry access'; end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like '%site_r2_%')<>20 then raise exception 'R2 RPC inventory mismatch'; end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname like '%site_r2_%' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE') or not coalesce('search_path=""'=any(p.proconfig),false))) then raise exception 'R2 ACL/search path unsafe'; end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like '%site_r2_%' and not has_function_privilege('service_role',p.oid,'EXECUTE')) then raise exception 'service RPC missing'; end if;
end $guard$;
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','r2-owner@example.invalid'),('99999999-9999-4999-8999-999999999999','r2-stranger@example.invalid');
insert into auth.sessions values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',null),('33333333-3333-4333-8333-333333333333','99999999-9999-4999-8999-999999999999',null),('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111',now()-interval '1 minute');
insert into public.site_projects(id,owner_user_id,name,slug) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','R2 fixture','r2-fixture-1234abcd');
set local role service_role;
do $test$
declare u constant uuid:='11111111-1111-4111-8111-111111111111'; stranger constant uuid:='99999999-9999-4999-8999-999999999999'; p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; s constant uuid:='22222222-2222-4222-8222-222222222222';
begin
 if public.reserve_site_r2_session_upload(u,'33333333-3333-4333-8333-333333333333',p,'ast_r2_wrongsession',100) is distinct from false then raise exception 'foreign session accepted'; end if;
 if public.reserve_site_r2_session_upload(u,'44444444-4444-4444-8444-444444444444',p,'ast_r2_expiredsession',100) is distinct from false then raise exception 'expired session accepted'; end if;
 if public.reserve_site_r2_session_upload(stranger,'33333333-3333-4333-8333-333333333333',p,'ast_r2_crossowner',100) is distinct from false then raise exception 'cross owner accepted'; end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_oversized',3145729) is distinct from false then raise exception 'oversized upload accepted'; end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_fixturephoto',100) is distinct from true then raise exception 'valid reservation failed'; end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_fixturephoto',100) is distinct from false then raise exception 'duplicate reservation accepted'; end if;
 if public.authorize_site_r2_owner_read(u,s,p,'ast_r2_fixturephoto') is distinct from false then raise exception 'unconfirmed asset readable'; end if;
 if public.record_site_r2_put_receipt(p,'ast_r2_fixturephoto') is distinct from 'stored' then raise exception 'receipt failed'; end if;
 if public.record_site_r2_put_receipt(p,'ast_r2_fixturephoto') is not null then raise exception 'duplicate receipt accepted'; end if;
 if not exists(select 1 from public.get_site_r2_asset_metadata(p,'ast_r2_fixturephoto') where state='stored' and bytes=100) then raise exception 'metadata missing'; end if;
 if public.authorize_site_r2_owner_read(u,s,p,'ast_r2_fixturephoto') is distinct from true then raise exception 'owner read denied'; end if;
 if public.authorize_site_r2_owner_read(stranger,'33333333-3333-4333-8333-333333333333',p,'ast_r2_fixturephoto') is distinct from false then raise exception 'cross owner read'; end if;
 if public.get_site_r2_public_read_document(p,'ast_r2_fixturephoto') is not null then raise exception 'draft public read'; end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_unusedphoto',100) is distinct from true or public.record_site_r2_put_receipt(p,'ast_r2_unusedphoto') is distinct from 'stored' then raise exception 'unused asset setup failed'; end if;
end $test$;
reset role;
insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values ('55555555-5555-4555-8555-555555555555','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','tpl_dimw_universal_business_v1','1.0.0',1,'{"imageAssetId":"ast_r2_fixturephoto"}');
update private.site_r2_asset_reservations set stored_at=statement_timestamp()-interval '8 days';
set local role service_role;
do $test$
declare p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; c uuid;
begin
 perform * from public.list_site_r2_stored_orphans();
 if public.claim_site_r2_stored_orphan(p,'ast_r2_fixturephoto') is not null then raise exception 'referenced draft quarantined'; end if;
 c:=public.claim_site_r2_stored_orphan(p,'ast_r2_unusedphoto');
 if c is null then raise exception 'unused asset not quarantined'; end if;
 if public.finalize_site_r2_stored_orphan(p,'ast_r2_unusedphoto',gen_random_uuid()) then raise exception 'wrong cleanup claim accepted'; end if;
end $test$;
reset role;
do $test$
begin
 begin update public.site_drafts set document='{"assetId":"ast_r2_unusedphoto"}' where id='55555555-5555-4555-8555-555555555555'; raise exception 'quarantined reference accepted'; exception when insufficient_privilege then null; end;
end $test$;
-- Only in this disposable fixture: turn on strict trial/public gates to test
-- the real production entitlement predicate; no hosted flags or RPC grants.
update private.site_asset_release_settings set public_enforcement_enabled=true,private_asset_delivery_enabled=true where singleton;
update private.site_production_trial_release_settings set enabled=true where singleton;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select * from public.start_site_free_trial('55555555-5555-4555-8555-555555555555',1);
set local role service_role;
do $test$
declare p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
begin
 if public.get_site_r2_public_read_document(p,'ast_r2_fixturephoto') is distinct from '{"imageAssetId":"ast_r2_fixturephoto"}'::jsonb then raise exception 'verified active trial read denied'; end if;
 if public.get_site_r2_public_read_document(p,'ast_r2_unusedphoto') is not null then raise exception 'quarantined asset readable'; end if;
end $test$;
reset role;
update private.site_asset_release_settings set private_asset_delivery_enabled=false where singleton;
set local role service_role;
do $test$ begin
 if public.get_site_r2_public_read_document('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ast_r2_fixturephoto') is not null then raise exception 'closed delivery flag bypassed'; end if;
end $test$;
reset role;
update private.site_asset_release_settings set private_asset_delivery_enabled=true where singleton;
update public.site_billing_accounts set billing_status='paused' where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role service_role;
do $test$ begin
 if public.get_site_r2_public_read_document('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ast_r2_fixturephoto') is not null then raise exception 'paused entitlement bypassed'; end if;
end $test$;
reset role;
delete from auth.sessions where id='22222222-2222-4222-8222-222222222222';
set local role service_role;
do $test$
begin
 if public.authorize_site_r2_owner_read('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ast_r2_fixturephoto') is distinct from false then raise exception 'revoked session read accepted'; end if;
end $test$;
reset role;
insert into private.account_deletion_jobs(user_id) values ('11111111-1111-4111-8111-111111111111');
do $test$
begin
 begin delete from private.account_deletion_jobs where user_id='11111111-1111-4111-8111-111111111111'; raise exception 'deletion barrier bypassed'; exception when sqlstate '55000' then if sqlerrm<>'R2 storage cleanup remains pending' then raise; end if; end;
end $test$;
set local role service_role;
do $test$ begin
 if public.reserve_site_r2_upload('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ast_r2_deletionblocked',100) is distinct from false then raise exception 'upload during deletion accepted'; end if;
 if not exists(select 1 from jsonb_array_elements(public.list_site_r2_account_cleanup('11111111-1111-4111-8111-111111111111'))) then raise exception 'cleanup manifest empty'; end if;
end $test$;
reset role;
rollback;
select 'PASS: Production R2 registry, permissions, session boundaries, reservation, receipt, reference quarantine, trial gate, delivery closure and deletion barrier';
