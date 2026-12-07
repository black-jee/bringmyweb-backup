-- Read-only hosted Testing001 R2 release preflight. Never installs or enables anything.
-- Run only after independently verifying the exact project ref vctyqqzedytovfsayqae.
-- Each check returns a boolean; any false or missing row blocks activation.
with expected_rpc(signature) as (values
 ('public.authorize_site_r2_owner_read(uuid,uuid,uuid,text)'),
 ('public.claim_site_r2_abandoned_reservation(uuid,text)'),
 ('public.claim_site_r2_account_cleanup(uuid,text)'),
 ('public.claim_site_r2_stored_orphan(uuid,text)'),
 ('public.claim_site_r2_uncertain_put_fence(uuid,text)'),
 ('public.finalize_site_r2_abandoned_reservation(uuid,text,uuid)'),
 ('public.finalize_site_r2_cleanup(uuid,text,uuid)'),
 ('public.finalize_site_r2_stored_orphan(uuid,text,uuid)'),
 ('public.finalize_site_r2_uncertain_put_fence(uuid,text,uuid)'),
 ('public.get_site_r2_asset_metadata(uuid,text)'),
 ('public.get_site_r2_public_read_document(uuid,text)'),
 ('public.list_site_r2_abandoned_reservations()'),
 ('public.list_site_r2_account_cleanup(uuid)'),
 ('public.list_site_r2_stored_orphans()'),
 ('public.mark_site_r2_asset_stored(uuid,text)'),
 ('public.record_site_r2_put_receipt(uuid,text)'),
 ('public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)'),
 ('public.reserve_site_public_asset_request_budget(uuid,integer,integer)'),
 ('public.reserve_site_r2_operation(text)'),
 ('public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint)'),
 ('public.reserve_site_r2_upload(uuid,uuid,text,bigint)'),
 ('public.resume_site_r2_account_cleanup(uuid,text)')
), expected_table(name) as (values
 ('private.site_r2_abandoned_retry'),('private.site_r2_asset_reservations'),
 ('private.site_r2_monthly_operations'),('private.site_r2_orphan_jobs'),
 ('private.site_r2_permanent_fences'),('private.site_r2_retired_keys')
), expected_migration(version) as (values
 ('20261206185204'),('20261207042854'),('20261207051523'),('20261207072312'),
 ('20261207080656'),('20261207081847'),('20261207125513')
), expected_trigger(table_name,trigger_name) as (values
 ('public.site_drafts','guard_site_r2_draft_refs'),
 ('public.site_versions','guard_site_r2_version_refs'),
 ('private.site_r2_asset_reservations','stamp_site_r2_stored_at')
), checks as (
 select 'rpc:'||e.signature as check_name,
  coalesce(p.oid is not null and has_function_privilege('service_role',p.oid,'EXECUTE')
   and not has_function_privilege('anon',p.oid,'EXECUTE')
   and not has_function_privilege('authenticated',p.oid,'EXECUTE')
   and exists(select 1 from unnest(p.proconfig) s where s in ('search_path=""','search_path=pg_catalog, private')),false) as passed
 from expected_rpc e left join pg_proc p on p.oid=to_regprocedure(e.signature)
 union all
 select 'table:'||e.name,coalesce(c.relrowsecurity and c.relkind='r'
  and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
  and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
  and not exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and
    (has_column_privilege('anon',c.oid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES') or has_column_privilege('authenticated',c.oid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES'))),false)
 from expected_table e left join pg_class c on c.oid=to_regclass(e.name)
 union all
 select 'migration:'||e.version,exists(select 1 from supabase_migrations.schema_migrations m where m.version=e.version)
 from expected_migration e
 union all
 select 'trigger:'||e.trigger_name,exists(select 1 from pg_trigger t where t.tgrelid=to_regclass(e.table_name) and t.tgname=e.trigger_name and t.tgenabled in ('O','A') and not t.tgisinternal)
 from expected_trigger e
 union all select 'budget:storage_1GB',position('v_used+p_bytes>1000000000' in pg_get_functiondef('public.reserve_site_r2_upload(uuid,uuid,text,bigint)'::regprocedure))>0
 union all select 'budget:upload_A_100k',position('class_a<100000;' in pg_get_functiondef('public.reserve_site_r2_upload(uuid,uuid,text,bigint)'::regprocedure))>0
 union all select 'budget:operation_A_100k',position('class_a<100000;' in pg_get_functiondef('public.reserve_site_r2_operation(text)'::regprocedure))>0
 union all select 'budget:operation_B_1m',position('class_b<1000000;' in pg_get_functiondef('public.reserve_site_r2_operation(text)'::regprocedure))>0
)
select check_name,passed from checks order by check_name;
