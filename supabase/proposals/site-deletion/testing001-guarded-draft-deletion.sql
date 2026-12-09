-- Testing001 only. Direct project deletion is intentionally limited to unused, asset-free drafts.
-- Do not run in Production: its billing, storage and lock contracts must be reconciled independently.
do $pre$ begin
 if to_regprocedure('public.get_my_site_deletion_status(uuid)') is not null or to_regprocedure('public.delete_my_unpublished_site(uuid,bigint,text)') is not null then raise exception 'site_deletion_api_already_present';end if;
 if has_table_privilege('authenticated','public.site_projects','DELETE') or has_table_privilege('anon','public.site_projects','DELETE') then raise exception 'site_project_direct_delete_grant';end if;
end $pre$;

create function private.site_deletion_classification(p_project_id uuid,p_owner uuid)
returns text language plpgsql stable security definer set search_path='' as $fn$
declare p public.site_projects%rowtype;
begin
 select * into p from public.site_projects where id=p_project_id and owner_user_id=p_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 -- Billing history, including failed/cancelled orders and agreements, stays attached.
 if exists(select 1 from public.site_billing_accounts where project_id=p_project_id)
 or exists(select 1 from private.site_publishing_orders where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_orders where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_upgrade_orders where project_id=p_project_id)
 or exists(select 1 from private.site_account_trial_claims where claimed_project_id=p_project_id)
 or exists(select 1 from private.site_billing_agreements where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_lane_settings where fixture_project_id=p_project_id)
 then return 'financial_history';end if;
 -- Unpublish changes the project status to draft, so that status alone is never sufficient.
 if p.status<>'draft' or exists(select 1 from public.site_versions where project_id=p_project_id)
 or exists(select 1 from public.site_publications where project_id=p_project_id)
 then return 'publication_history';end if;
 if exists(select 1 from private.site_legal_cases where project_id=p_project_id)
 or exists(select 1 from private.site_legal_restrictions where project_id=p_project_id)
 or exists(select 1 from private.site_legal_acceptances where project_id=p_project_id)
 or exists(select 1 from private.site_legal_publication_holds where project_id=p_project_id)
 or exists(select 1 from private.platform_problem_reports where site_project_id=p_project_id)
 or exists(select 1 from private.platform_problem_report_events where site_project_id=p_project_id)
 or exists(select 1 from private.platform_problem_report_rate_limits where site_project_id=p_project_id)
 or exists(select 1 from private.site_customer_support_tickets where project_id=p_project_id)
 or exists(select 1 from public.site_enquiries where project_id=p_project_id)
 or exists(select 1 from public.site_form_submissions where project_id=p_project_id)
 or exists(select 1 from public.site_privacy_config_versions where project_id=p_project_id)
 or exists(select 1 from private.site_enquiry_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_form_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_customer_reviews where project_id=p_project_id)
 or exists(select 1 from private.site_customer_review_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_entitlement_notifications where project_id=p_project_id)
 then return 'dependent_history';end if;
 -- There is no cross-storage cleanup transaction yet. Do not orphan assets or discard pending reservations.
 if exists(select 1 from storage.objects where bucket_id in ('site-studio-assets','site-studio-assets-private') and split_part(name,'/',1)=p_project_id::text)
 or exists(select 1 from private.site_r2_asset_reservations where project_id=p_project_id)
 or exists(select 1 from private.site_r2_abandoned_retry where project_id=p_project_id)
 or exists(select 1 from private.site_r2_orphan_jobs where project_id=p_project_id)
 or exists(select 1 from private.site_r2_permanent_fences where project_id=p_project_id)
 or exists(select 1 from private.site_r2_retired_keys where project_id=p_project_id)
 or exists(select 1 from public.site_drafts where project_id=p_project_id and document::text ~ '"ast_[A-Za-z0-9_-]+"')
 then return 'asset_cleanup_required';end if;
 if not exists(select 1 from public.site_drafts where project_id=p_project_id and owner_user_id=p_owner)
 or exists(select 1 from public.site_privacy_draft_configs where project_id=p_project_id and owner_user_id<>p_owner)
 then return 'dependent_history';end if;
 return 'eligible';
end $fn$;
revoke all on function private.site_deletion_classification(uuid,uuid) from public,anon,authenticated,service_role;

create function public.get_my_site_deletion_status(p_project_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare v_owner uuid:=auth.uid(); v_class text; v_name text;v_revision bigint;v_live boolean;v_ent record;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 v_class:=private.site_deletion_classification(p_project_id,v_owner);
 select p.name,d.revision into v_name,v_revision from public.site_projects p left join public.site_drafts d on d.project_id=p.id and d.owner_user_id=v_owner where p.id=p_project_id and p.owner_user_id=v_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 select exists(select 1 from public.site_publications where project_id=p_project_id and owner_user_id=v_owner and is_published) into v_live;
 select * into v_ent from public.get_my_site_publishing_entitlement(p_project_id);
 return jsonb_build_object('classification',v_class,'name',v_name,'revision',v_revision,'is_published',v_live,'entitlement_status',v_ent.entitlement_status,'entitlement_type',v_ent.entitlement_type,'expires_at',v_ent.expires_at);
end $fn$;
revoke all on function public.get_my_site_deletion_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_my_site_deletion_status(uuid) to authenticated;

create function public.delete_my_unpublished_site(p_project_id uuid,p_expected_revision bigint,p_confirmation_name text)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare v_owner uuid:=auth.uid();v_name text;v_revision bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'site_deletion_requires_read_committed' using errcode='40001';end if;
 if v_owner is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project_id::text,0));
 select name into v_name from public.site_projects where id=p_project_id and owner_user_id=v_owner for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 select revision into v_revision from public.site_drafts where project_id=p_project_id and owner_user_id=v_owner for update;
 if not found or p_expected_revision is null or p_expected_revision<>v_revision or p_confirmation_name is distinct from v_name then raise exception 'site_deletion_confirmation_stale' using errcode='40001';end if;
 if private.site_deletion_classification(p_project_id,v_owner)<>'eligible' then raise exception 'site_deletion_protected' using errcode='55000';end if;
 delete from public.site_projects where id=p_project_id and owner_user_id=v_owner;
 return found;
end $fn$;
revoke all on function public.delete_my_unpublished_site(uuid,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.delete_my_unpublished_site(uuid,bigint,text) to authenticated;

-- Runtime validation is atomic with installation. All created fixtures are rolled back.
do $test$
declare v_owner uuid;v_other uuid;v_protected uuid;v_protected_owner uuid;v_project uuid:=gen_random_uuid();v_draft uuid:=gen_random_uuid();v_source public.site_drafts%rowtype;v_status jsonb;v_ok boolean;
begin
 if has_function_privilege('anon','public.get_my_site_deletion_status(uuid)','EXECUTE') or has_function_privilege('anon','public.delete_my_unpublished_site(uuid,bigint,text)','EXECUTE') or has_function_privilege('service_role','public.delete_my_unpublished_site(uuid,bigint,text)','EXECUTE') or has_function_privilege('authenticated','private.site_deletion_classification(uuid,uuid)','EXECUTE') then raise exception 'deletion_unexpected_grant';end if;
 select d.* into strict v_source from public.site_drafts d join public.site_projects p on p.id=d.project_id join auth.users u on u.id=p.owner_user_id where p.status='draft' and d.document::text !~ '"ast_[A-Za-z0-9_-]+"' and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=p.owner_user_id) limit 1;
 v_owner:=v_source.owner_user_id;
 select id into strict v_other from auth.users where id<>v_owner and (banned_until is null or banned_until<=clock_timestamp()) and coalesce(raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=auth.users.id) limit 1;
 select p.id,p.owner_user_id into strict v_protected,v_protected_owner from public.site_projects p join public.site_billing_accounts b on b.project_id=p.id join auth.users u on u.id=p.owner_user_id where (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=p.owner_user_id) and exists(select 1 from public.site_drafts d where d.project_id=p.id) limit 1;
 begin
  insert into public.site_projects(id,owner_user_id,name,slug,status) values(v_project,v_owner,'Synthetic deletion fixture','qa-delete-'||replace(v_project::text,'-',''),'draft');
  insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version,document) values(v_draft,v_project,v_owner,1,v_source.package_id,v_source.package_version,v_source.schema_version,v_source.document);
  perform set_config('request.jwt.claim.sub',v_other::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',v_other,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  begin perform public.get_my_site_deletion_status(v_project);raise exception 'cross_owner_read_allowed';exception when insufficient_privilege then null;end;
  begin perform public.delete_my_unpublished_site(v_project,1,'Synthetic deletion fixture');raise exception 'cross_owner_delete_allowed';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',v_owner::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'role','authenticated')::text,true);
  v_status:=public.get_my_site_deletion_status(v_project);
  if v_status->>'classification'<>'eligible' then raise exception 'synthetic_draft_not_eligible: %',v_status->>'classification';end if;
  begin perform public.delete_my_unpublished_site(v_project,2,'Synthetic deletion fixture');raise exception 'stale_revision_allowed';exception when serialization_failure then null;end;
  begin perform public.delete_my_unpublished_site(v_project,1,'Wrong name');raise exception 'wrong_confirmation_allowed';exception when serialization_failure then null;end;
  execute 'reset role';
  update public.site_drafts set document=jsonb_set(document,'{qaAsset}',to_jsonb('ast_synthetic_blocked'::text),true) where id=v_draft;
  if private.site_deletion_classification(v_project,v_owner)<>'asset_cleanup_required' then raise exception 'asset_reference_not_protected';end if;
  execute 'set local role authenticated';
  begin perform public.delete_my_unpublished_site(v_project,1,'Synthetic deletion fixture');raise exception 'asset_delete_allowed';exception when object_not_in_prerequisite_state then null;end;
  execute 'reset role';update public.site_drafts set document=v_source.document where id=v_draft;
  perform set_config('request.jwt.claim.sub',v_owner::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'role','authenticated')::text,true);execute 'set local role authenticated';
  v_ok:=public.delete_my_unpublished_site(v_project,1,'Synthetic deletion fixture');
  if v_ok is distinct from true then raise exception 'eligible_delete_not_confirmed';end if;
  execute 'reset role';
  if exists(select 1 from public.site_projects where id=v_project) or exists(select 1 from public.site_drafts where id=v_draft) then raise exception 'synthetic_draft_not_removed';end if;
  -- Inspect a real protected project only; never attempt a destructive operation on it.
  perform set_config('request.jwt.claim.sub',v_protected_owner::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',v_protected_owner,'role','authenticated')::text,true);execute 'set local role authenticated';
  v_status:=public.get_my_site_deletion_status(v_protected);
  if v_status->>'classification'<>'financial_history' then raise exception 'billing_history_not_protected';end if;
  execute 'reset role';
  raise exception 'qa_rollback_synthetic_site_deletion';
 exception when raise_exception then
  if sqlerrm<>'qa_rollback_synthetic_site_deletion' then raise;end if;
 end;
 if exists(select 1 from public.site_projects where id=v_project) or exists(select 1 from public.site_drafts where id=v_draft) then raise exception 'synthetic_fixture_leaked';end if;
end $test$;
