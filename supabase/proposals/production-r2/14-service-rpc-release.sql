-- REVIEW ONLY: separate Production R2 service RPC grant candidate.
-- Not an authorization to apply. Exact closed package + external release gates required.
-- Keep registry tables/private helpers inaccessible even to service_role.
begin;
set local lock_timeout='5s';
lock table private.site_asset_release_settings,private.account_deletion_jobs,private.site_r2_asset_reservations in share row exclusive mode;
do $guard$
declare r record; actor text;
begin
 if to_regprocedure('private.site_project_has_public_entitlement_at(uuid,timestamptz)') is null or to_regprocedure('private.site_project_has_preview_entitlement(uuid)') is not null or to_regprocedure('public.is_account_active_for_user(uuid)') is not null then raise exception 'production_r2_grant_wrong_baseline';end if;
 if (select count(*) from private.site_asset_release_settings where singleton and not public_enforcement_enabled and not private_asset_delivery_enabled and not preview_publishing_enabled)<>1 then raise exception 'production_r2_grant_release_not_closed';end if;
 if exists(select 1 from private.account_deletion_jobs) or exists(select 1 from private.site_r2_asset_reservations) then raise exception 'production_r2_grant_requires_clean_install';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and (p.proname like '%site_r2_%' or p.proname in ('guard_r2_account_deletion_completion','guard_production_auth_asset_deletion')))<>30 then raise exception 'production_r2_grant_inventory_drift';end if;
 if (select count(*) from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('guard_r2_account_deletion_completion','guard_production_auth_asset_deletion','guard_site_r2_fenced_receipt','stamp_site_r2_stored_at','guard_site_r2_draft_refs','guard_site_r2_version_refs'))<>6 then raise exception 'production_r2_grant_trigger_drift';end if;
 for r in select p.oid,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and (p.proname like '%site_r2_%' or p.proname in ('guard_r2_account_deletion_completion','guard_production_auth_asset_deletion')) loop
  if not coalesce('search_path=""'=any(r.proconfig),false) then raise exception 'production_r2_grant_unsafe_search_path';end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(actor,r.oid,'EXECUTE') then raise exception 'production_r2_grant_not_closed';end if;
  end loop;
 end loop;
end $guard$;
-- These exact previously reviewed static RPC bodies need scoped privileged
-- registry access. Alter execution context instead of granting raw table DML.
alter function public.reserve_site_r2_operation(text) security definer;
alter function public.get_site_r2_asset_metadata(uuid,text) security definer;
alter function public.claim_site_r2_account_cleanup(uuid,text) security definer;
alter function public.finalize_site_r2_cleanup(uuid,text,uuid) security definer;
alter function public.resume_site_r2_account_cleanup(uuid,text) security definer;
alter function public.record_site_r2_put_receipt(uuid,text) security definer;
alter function public.list_site_r2_abandoned_reservations() security definer;
grant execute on function
 public.reserve_site_r2_operation(text),
 public.get_site_r2_asset_metadata(uuid,text),
 public.claim_site_r2_account_cleanup(uuid,text),
 public.finalize_site_r2_cleanup(uuid,text,uuid),
 public.resume_site_r2_account_cleanup(uuid,text),
 public.authorize_site_r2_owner_read(uuid,uuid,uuid,text),
 public.get_site_r2_public_read_document(uuid,text),
 public.list_site_r2_account_cleanup(uuid),
 public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint),
 public.record_site_r2_put_receipt(uuid,text),
 public.claim_site_r2_uncertain_put_fence(uuid,text),
 public.finalize_site_r2_uncertain_put_fence(uuid,text,uuid),
 public.list_site_r2_abandoned_reservations(),
 public.claim_site_r2_abandoned_reservation(uuid,text),
 public.finalize_site_r2_abandoned_reservation(uuid,text,uuid),
 public.list_site_r2_stored_orphans(),
 public.claim_site_r2_stored_orphan(uuid,text),
 public.finalize_site_r2_stored_orphan(uuid,text,uuid)
 to service_role;
-- Raw sessionless reservation and legacy receipt are intentionally not granted.
do $verify$
declare r record; actor text; col smallint; permitted oid[];
begin
 select array_agg(to_regprocedure(sig)::oid) into permitted from unnest(array[
  'public.reserve_site_r2_operation(text)',
  'public.get_site_r2_asset_metadata(uuid,text)',
  'public.claim_site_r2_account_cleanup(uuid,text)',
  'public.finalize_site_r2_cleanup(uuid,text,uuid)',
  'public.resume_site_r2_account_cleanup(uuid,text)',
  'public.authorize_site_r2_owner_read(uuid,uuid,uuid,text)',
  'public.get_site_r2_public_read_document(uuid,text)',
  'public.list_site_r2_account_cleanup(uuid)',
  'public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint)',
  'public.record_site_r2_put_receipt(uuid,text)',
  'public.claim_site_r2_uncertain_put_fence(uuid,text)',
  'public.finalize_site_r2_uncertain_put_fence(uuid,text,uuid)',
  'public.list_site_r2_abandoned_reservations()',
  'public.claim_site_r2_abandoned_reservation(uuid,text)',
  'public.finalize_site_r2_abandoned_reservation(uuid,text,uuid)',
  'public.list_site_r2_stored_orphans()',
  'public.claim_site_r2_stored_orphan(uuid,text)',
  'public.finalize_site_r2_stored_orphan(uuid,text,uuid)']) sig;
 if cardinality(permitted)<>18 or array_position(permitted,null::oid) is not null then raise exception 'production_r2_grant_missing_signature';end if;
 for r in select p.oid,p.prosecdef,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and (p.proname like '%site_r2_%' or p.proname in ('guard_r2_account_deletion_completion','guard_production_auth_asset_deletion')) loop
  if has_function_privilege('anon',r.oid,'EXECUTE') or has_function_privilege('authenticated',r.oid,'EXECUTE') or has_function_privilege('service_role',r.oid,'EXECUTE') is distinct from (r.oid=any(permitted)) then raise exception 'production_r2_grant_unexpected_execute';end if;
  if r.oid=any(permitted) and (not r.prosecdef or not coalesce('search_path=""'=any(r.proconfig),false)) then raise exception 'production_r2_grant_unsafe_function';end if;
 end loop;
 if (select count(*) from pg_tables where schemaname='private' and tablename like 'site_r2_%')<>6 or has_table_privilege('service_role','public.site_projects','SELECT') then raise exception 'production_r2_grant_table_drift';end if;
 for r in select c.oid,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and c.relname like 'site_r2_%' loop
  if not r.relrowsecurity then raise exception 'production_r2_grant_missing_rls';end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(actor,r.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'production_r2_grant_raw_table';end if;
   for col in select attnum from pg_attribute where attrelid=r.oid and attnum>0 and not attisdropped loop
    if has_column_privilege(actor,r.oid,col,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'production_r2_grant_raw_column';end if;
   end loop;
  end loop;
 end loop;
 if not has_function_privilege('service_role','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE') or not has_function_privilege('service_role','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE') then raise exception 'production_r2_grant_delivery_budget_missing';end if;
end $verify$;
commit;
