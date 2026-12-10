-- TESTING001 proposal only. Apply after refund-entitlement-owner-read and
-- access-publishing, with the refund release switch still disabled.
-- Preserve legal, ownership, trial, legacy, active complimentary and paid
-- capture checks. Pending passes still must be activated and verified by
-- the existing publication trigger; this guard grants no access itself.
-- This is a narrow current-ordinary-payment hold, not a refund scheduler.
-- No publication deletion, billing mutation or expiry worker change.
begin;
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and not private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp()) and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and p.status='published') then return false;end if;
 -- A pass-associated project must never inherit the unenforced legacy public bypass.
 if exists(select 1 from private.commercial_test_access_bindings b where b.project_id=p_project_id) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if exists(select 1 from public.site_projects p where p.id=p_project_id and private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp())) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
CREATE OR REPLACE FUNCTION private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_project_id uuid;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  -- is_active_account_for_write takes the same per-user advisory lock as
  -- account-deletion preparation. Then take the project lock before rows.
  -- Read the project association first without a row lock, serialize, then
  -- lock and revalidate the draft before using it.
  select d.project_id into v_project_id
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select d.* into v_draft
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner
   for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner and (b.project_id,b.package_id) is distinct from (v_draft.project_id,v_draft.package_id)) then
    raise exception 'access_account_already_bound' using errcode='55000';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  -- The project lock above serializes verified refunds with this check.
  if private.commercial_test_full_refund_read_hold(v_owner,v_project_id,clock_timestamp())
    and not private.commercial_test_has_access_pass(v_owner,v_project_id,v_draft.package_id,clock_timestamp())
    and not exists(select 1 from private.commercial_test_access_claims c
      where c.account_id=v_owner and c.project_id=v_project_id and c.package_id=v_draft.package_id
      and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled)
      and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
      and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)) then
    raise exception 'commercial_full_refund_publishing_restricted' using errcode='55000';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  if not private.site_legal_action_allowed(v_owner,v_project_id,p_site_draft_id,p_expected_revision) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into public.site_versions(
    project_id, owner_user_id, version_number, package_id,
    package_version, schema_version, document
  ) values (
    v_draft.project_id, v_owner, v_version_number, v_draft.package_id,
    v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (
    v_draft.project_id, v_version_id, v_owner, true, now(), now()
  )
  on conflict on constraint site_publications_pkey do update
    set version_id = excluded.version_id,
        is_published = true,
        published_at = now(),
        updated_at = now()
  returning public.site_publications.published_at into v_published_at;

  update public.site_projects
     set status = 'published', updated_at = now()
   where id = v_draft.project_id and owner_user_id = v_owner;

  select p.slug into v_slug
    from public.site_projects p
   where p.id = v_draft.project_id and p.owner_user_id = v_owner;

  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$function$;
commit;
