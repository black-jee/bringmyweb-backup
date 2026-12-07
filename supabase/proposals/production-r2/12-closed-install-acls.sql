-- REVIEW ONLY. Part of the single atomic closed-install candidate.
-- No API role gains R2 access at commit; activation is a separate reviewed package.
revoke all on function
 private.site_r2_account_available(uuid),
 private.site_r2_project_owned(uuid,uuid),
 private.guard_r2_account_deletion_completion(),
 private.site_r2_deletion_pending(uuid),
 private.guard_site_r2_fenced_receipt(),
 private.stamp_site_r2_stored_at(),
 private.site_r2_document_refs(jsonb,integer),
 private.guard_site_r2_document_refs(),
 private.site_r2_reference_free(uuid,text),
 public.reserve_site_r2_upload(uuid,uuid,text,bigint),
 public.reserve_site_r2_operation(text),
 public.mark_site_r2_asset_stored(uuid,text),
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
 from public,anon,authenticated,service_role;
revoke all on table
 private.site_r2_asset_reservations,
 private.site_r2_retired_keys,
 private.site_r2_monthly_operations,
 private.site_r2_permanent_fences,
 private.site_r2_abandoned_retry,
 private.site_r2_orphan_jobs
 from public,anon,authenticated,service_role;

do $closed_assert$
declare sig text; tbl text; actor text; oidval oid; column_id smallint;
begin
 -- Reject malformed/existing R2 references before committing writer triggers.
 if exists(select 1 from public.site_drafts d where private.site_r2_document_refs(d.document) is distinct from '{}'::text[] or strpos(d.document::text,'ast_r2_')>0)
 or exists(select 1 from public.site_versions v where private.site_r2_document_refs(v.document) is distinct from '{}'::text[] or strpos(v.document::text,'ast_r2_')>0)
 then raise exception 'production_r2_existing_document_reconciliation_required'; end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and (p.proname like '%site_r2_%' or p.proname='guard_r2_account_deletion_completion'))<>29
 then raise exception 'production_r2_unexpected_function_inventory'; end if;
 foreach sig in array array['private.site_r2_account_available(uuid)',
 'private.site_r2_project_owned(uuid,uuid)',
 'private.guard_r2_account_deletion_completion()',
 'private.site_r2_deletion_pending(uuid)',
 'private.guard_site_r2_fenced_receipt()',
 'private.stamp_site_r2_stored_at()',
 'private.site_r2_document_refs(jsonb,integer)',
 'private.guard_site_r2_document_refs()',
 'private.site_r2_reference_free(uuid,text)',
 'public.reserve_site_r2_upload(uuid,uuid,text,bigint)',
 'public.reserve_site_r2_operation(text)',
 'public.mark_site_r2_asset_stored(uuid,text)',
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
 'public.finalize_site_r2_stored_orphan(uuid,text,uuid)'] loop
  oidval:=to_regprocedure(sig);
  if oidval is null or not exists(select 1 from pg_proc p where p.oid=oidval and 'search_path=""'=any(p.proconfig)) then raise exception 'production_r2_missing_or_unpinned_function: %',sig; end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(actor,oidval,'EXECUTE') then raise exception 'production_r2_open_function: % %',actor,sig; end if;
  end loop;
 end loop;
 if (select count(*) from pg_tables where schemaname='private' and tablename like 'site_r2_%')<>6 then raise exception 'production_r2_unexpected_table_inventory'; end if;
 foreach tbl in array array['private.site_r2_asset_reservations',
 'private.site_r2_retired_keys',
 'private.site_r2_monthly_operations',
 'private.site_r2_permanent_fences',
 'private.site_r2_abandoned_retry',
 'private.site_r2_orphan_jobs'] loop
  oidval:=to_regclass(tbl);
  if oidval is null or not exists(select 1 from pg_class c where c.oid=oidval and c.relrowsecurity and c.relkind='r') then raise exception 'production_r2_missing_rls: %',tbl; end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(actor,oidval,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'production_r2_open_table: % %',actor,tbl; end if;
   for column_id in select attnum from pg_attribute where attrelid=oidval and attnum>0 and not attisdropped loop
    if has_column_privilege(actor,oidval,column_id,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'production_r2_open_column: % %',actor,tbl; end if;
   end loop;
  end loop;
 end loop;
end $closed_assert$;
