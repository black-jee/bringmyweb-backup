-- READ ONLY; exact Production project must be independently confirmed.
-- Applies to the private-Supabase-storage-only candidate, NOT a future R2 release.
with expected(name,result_type) as (values
 ('prepare_account_deletion','text[]'),('prepare_site_asset_deletion','text[]'),
 ('resume_account_deletion_storage','jsonb'),('mark_account_deletion_storage_cleanup_complete','boolean'),
 ('complete_account_deletion_storage','boolean')
), checks as (
 select 'rpc:'||e.name as check_name,coalesce(p.oid is not null and
 pg_get_function_result(p.oid)=e.result_type and has_function_privilege('service_role',p.oid,'EXECUTE')
 and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE')
 and p.prosecdef and exists(select 1 from unnest(p.proconfig) s where s in ('search_path=""','search_path=pg_catalog, public, private, auth, extensions')),false) as passed
 from expected e left join pg_proc p on p.oid=to_regprocedure('public.'||e.name||'(uuid)')
 union all select 'storage:private_bucket',exists(select 1 from storage.buckets where id='site-studio-assets-private' and not public and file_size_limit=3145728)
 union all select 'storage:no_legacy_objects',not exists(select 1 from storage.objects where bucket_id in ('payment-evidence','site-studio-assets'))
 union all select 'storage:no_r2_registry',to_regclass('private.site_r2_asset_reservations') is null
 union all select 'storage:no_r2_reservation_rpc',to_regprocedure('public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint)') is null
 union all select 'barrier:private_table',exists(select 1 from pg_class c where c.oid='private.account_deletion_jobs'::regclass and c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))
 union all select 'barrier:owner_payment_guard',exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.prepare_account_deletion(uuid)') and position('site_live_account_has_unresolved_payment' in pg_get_functiondef(p.oid))>0 and position('platform owner accounts are protected' in pg_get_functiondef(p.oid))>0)
)
select check_name,passed from checks order by check_name;
