-- REVIEW ONLY: pre-install guard. Execute only inside the atomic candidate.
-- Exact target project must be independently verified; this is not a deployment authorization.
lock table private.site_asset_release_settings, private.account_deletion_jobs,
 public.site_drafts, public.site_versions in share row exclusive mode;
do $closed_guard$
begin
 if to_regclass('private.site_billing_enforcement_settings') is not null
 or to_regprocedure('public.is_account_active_for_user(uuid)') is not null
 or to_regprocedure('private.site_project_has_preview_entitlement(uuid)') is not null
 or to_regprocedure('private.site_project_has_public_entitlement_at(uuid,timestamptz)') is null
 or has_table_privilege('service_role','public.site_projects','SELECT')
 then raise exception 'production_r2_wrong_baseline'; end if;
 if (select count(*) from private.site_asset_release_settings where singleton
 and not public_enforcement_enabled and not private_asset_delivery_enabled and not preview_publishing_enabled)<>1
 then raise exception 'production_r2_release_not_closed'; end if;
 if exists(select 1 from private.account_deletion_jobs) then raise exception 'production_r2_pending_deletion'; end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname like 'site_r2_%')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and (p.proname like '%site_r2_%' or p.proname='guard_r2_account_deletion_completion'))
 then raise exception 'production_r2_existing_objects'; end if;
end $closed_guard$;
