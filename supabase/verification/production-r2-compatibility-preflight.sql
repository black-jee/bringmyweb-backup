-- Read-only Production R2 compatibility preflight; independently verify the exact Production project ref gttcbcmwibafbvkebhhh before running.
-- Pass means the expected closed Production baseline is present, NOT storage readiness.
with checks(check_name,passed) as (
 select 'private_schema_service_usage',has_schema_privilege('service_role','private','USAGE')
 union all select 'no_broad_service_project_read',not has_table_privilege('service_role','public.site_projects','SELECT')
 union all select 'preview_account_helper_absent',to_regprocedure('public.is_account_active_for_user(uuid)') is null
 union all select 'preview_entitlement_helper_absent',to_regprocedure('private.site_project_has_preview_entitlement(uuid)') is null
 union all select 'live_entitlement_helper_exists',to_regprocedure('private.site_project_has_public_entitlement_at(uuid,timestamptz)') is not null
 union all select 'live_entitlement_helper_closed',coalesce((select not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE') from pg_proc p where p.oid=to_regprocedure('private.site_project_has_public_entitlement_at(uuid,timestamptz)')),false)
 union all select 'production_release_flags_closed',(select count(*)=1 and coalesce(bool_and(not public_enforcement_enabled and not private_asset_delivery_enabled and not preview_publishing_enabled),false) from private.site_asset_release_settings where singleton)
 union all select 'preview_flags_absent',to_regclass('private.site_billing_enforcement_settings') is null
 union all select 'auth_session_columns',(select count(*)=3 from information_schema.columns where table_schema='auth' and table_name='sessions' and ((column_name in ('id','user_id') and data_type='uuid') or (column_name='not_after' and data_type='timestamp with time zone')))
 union all select 'r2_registry_absent',not exists(select 1 from pg_tables where schemaname='private' and tablename like 'site_r2_%')
 union all select 'no_existing_r2_draft_candidates',not exists(select 1 from public.site_drafts where strpos(document::text,'ast_r2_')>0)
 union all select 'no_existing_r2_version_candidates',not exists(select 1 from public.site_versions where strpos(document::text,'ast_r2_')>0)
 union all select 'no_pending_account_deletion',not exists(select 1 from private.account_deletion_jobs)
)
select check_name,passed from checks order by check_name;
