-- Disposable PG17 fixture only; after upload-session-fixture.sql.
\set ON_ERROR_STOP on
\ir ../r2-put-receipt.sql
set role service_role;
do $check$
begin
 if not public.reserve_site_r2_upload('66666666-6666-4666-8666-666666666666','77777777-7777-4777-8777-777777777777','ast_r2_receipt_active',100) then raise exception 'reserve active failed'; end if;
 if public.record_site_r2_put_receipt('77777777-7777-4777-8777-777777777777','ast_r2_receipt_active') is distinct from 'stored' then raise exception 'active receipt failed'; end if;
 if not public.reserve_site_r2_upload('66666666-6666-4666-8666-666666666666','77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown',100) then raise exception 'reserve uncertain failed'; end if;
end
$check$;
reset role;
insert into private.account_deletion_jobs(user_id) values ('66666666-6666-4666-8666-666666666666');
set role service_role;
do $check$
declare claim uuid;
begin
 if public.record_site_r2_put_receipt('77777777-7777-4777-8777-777777777777','ast_r2_fixture_valid') is distinct from 'cleanup_pending' then raise exception 'deletion race receipt not retained'; end if;
 if exists(select 1 from public.get_site_r2_asset_metadata('77777777-7777-4777-8777-777777777777','ast_r2_fixture_valid')) then raise exception 'deleting account asset readable'; end if;
 claim:=public.claim_site_r2_account_cleanup('77777777-7777-4777-8777-777777777777','ast_r2_fixture_valid');
 if claim is null then raise exception 'confirmed race cannot be cleaned'; end if;
 if public.claim_site_r2_account_cleanup('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown') is not null then raise exception 'uncertain PUT claimed'; end if;
 if public.record_site_r2_put_receipt('77777777-7777-4777-8777-777777777777','ast_r2_fixture_valid') is not null then raise exception 'quarantined receipt accepted'; end if;
 if public.record_site_r2_put_receipt('77777777-7777-4777-8777-777777777777','ast_r2_missing_receipt') is not null then raise exception 'missing reservation accepted'; end if;
end
$check$;
reset role;
do $check$
begin
 if has_function_privilege('anon','public.record_site_r2_put_receipt(uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.record_site_r2_put_receipt(uuid,text)','EXECUTE') then raise exception 'unsafe receipt ACL'; end if;
end
$check$;
