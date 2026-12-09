-- Restore exact pre-install definitions only after verifying candidate fingerprints.
begin;
do $pre$ begin if pg_get_functiondef('private.publish_site_version_internal(uuid,bigint)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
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
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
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
$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: private.publish_site_version_internal';end if;end $pre$;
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
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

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
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='private.publish_site_version_internal(uuid,bigint)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='private.publish_site_version_internal(uuid,bigint)'::regprocedure) is distinct from '{postgres=X/postgres,authenticated=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
do $pre$ begin if pg_get_functiondef('public.create_site_publishing_order(uuid,text,uuid)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION public.create_site_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_receipt text;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_id_required' using errcode = '22023';
  end if;

  if p_plan_id = 'publish_1_month' then
    v_amount := 30000; v_duration := 30;
  elsif p_plan_id = 'publish_3_months' then
    v_amount := 70000; v_duration := 90;
  elsif p_plan_id = 'publish_6_months' then
    v_amount := 120000; v_duration := 180;
  else
    raise exception 'unsupported_publishing_plan' using errcode = '22023';
  end if;

  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));
  -- Serializes order intents for this project, including different browser tabs.
  perform 1
    from public.site_projects p
   where p.id = p_project_id and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if found then
    if v_order.plan_id <> p_plan_id then
      raise exception 'publishing_request_id_plan_conflict' using errcode = '23514';
    end if;
    -- A crashed Edge Function may leave a request claimed. It is ambiguous,
    -- never safe to submit a second provider order automatically.
    if v_order.status = 'requesting'
       and v_order.provider_request_started_at < now() - interval '2 minutes' then
      update private.site_publishing_orders o
         set status = 'provider_unknown'
       where o.id = v_order.id
       returning o.* into v_order;
    end if;
  if v_order.status in ('pending','requesting','provider_unknown','created') and not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_order.id, v_order.receipt, v_order.amount_minor,
      v_order.currency, v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
  ) then
    raise exception 'publishing_order_already_in_progress' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.site_billing_accounts b
     where b.project_id = p_project_id and b.owner_user_id = v_owner
       and (b.razorpay_subscription_id is not null or b.billing_status = 'legacy_review')
  ) then
    raise exception 'legacy_billing_review_required' using errcode = '55000';
  end if;

  v_receipt := 'dimw_' || replace(gen_random_uuid()::text, '-', '');
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if not private.site_legal_action_allowed(v_owner,p_project_id,null,null) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into private.site_publishing_orders (
    project_id, owner_user_id, plan_id, amount_minor, currency,
    duration_days, receipt, client_request_id
  )
  values (
    p_project_id, v_owner, p_plan_id, v_amount, 'INR',
    v_duration, v_receipt, p_client_request_id
  )
  returning * into v_order;

  return query select v_order.id, v_order.receipt, v_order.amount_minor,
    v_order.currency, v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: public.create_site_publishing_order';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.create_site_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_receipt text;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_id_required' using errcode = '22023';
  end if;

  if p_plan_id = 'publish_1_month' then
    v_amount := 30000; v_duration := 30;
  elsif p_plan_id = 'publish_3_months' then
    v_amount := 70000; v_duration := 90;
  elsif p_plan_id = 'publish_6_months' then
    v_amount := 120000; v_duration := 180;
  else
    raise exception 'unsupported_publishing_plan' using errcode = '22023';
  end if;

  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));
  -- Serializes order intents for this project, including different browser tabs.
  perform 1
    from public.site_projects p
   where p.id = p_project_id and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if found then
    if v_order.plan_id <> p_plan_id then
      raise exception 'publishing_request_id_plan_conflict' using errcode = '23514';
    end if;
    -- A crashed Edge Function may leave a request claimed. It is ambiguous,
    -- never safe to submit a second provider order automatically.
    if v_order.status = 'requesting'
       and v_order.provider_request_started_at < now() - interval '2 minutes' then
      update private.site_publishing_orders o
         set status = 'provider_unknown'
       where o.id = v_order.id
       returning o.* into v_order;
    end if;
  if v_order.status in ('pending','requesting','provider_unknown','created') and not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_order.id, v_order.receipt, v_order.amount_minor,
      v_order.currency, v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
  ) then
    raise exception 'publishing_order_already_in_progress' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.site_billing_accounts b
     where b.project_id = p_project_id and b.owner_user_id = v_owner
       and (b.razorpay_subscription_id is not null or b.billing_status = 'legacy_review')
  ) then
    raise exception 'legacy_billing_review_required' using errcode = '55000';
  end if;

  v_receipt := 'dimw_' || replace(gen_random_uuid()::text, '-', '');
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  insert into private.site_publishing_orders (
    project_id, owner_user_id, plan_id, amount_minor, currency,
    duration_days, receipt, client_request_id
  )
  values (
    p_project_id, v_owner, p_plan_id, v_amount, 'INR',
    v_duration, v_receipt, p_client_request_id
  )
  returning * into v_order;

  return query select v_order.id, v_order.receipt, v_order.amount_minor,
    v_order.currency, v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$;
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='public.create_site_publishing_order(uuid,text,uuid)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='public.create_site_publishing_order(uuid,text,uuid)'::regprocedure) is distinct from '{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
do $pre$ begin if pg_get_functiondef('public.create_site_test_payment_order(uuid,text,uuid)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION public.create_site_test_payment_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;

  -- Fail closed before creating a provider order. The finalizer repeats this
  -- gate after provider verification, but checkout must not accept payment
  -- while private asset delivery and Preview publication are unreleased.
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  -- Match the account-suspension and deletion-race guard used by the normal
  -- publishing-order RPC. This helper serializes writes against deletion.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;

  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;

  select * into v_settings
    from private.site_test_payment_lane_settings
   where singleton=true;
  if not found or not coalesce(v_settings.enabled,false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  if p_plan_id='publish_1_month' then
    v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then
    v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then
    v_amount:=120000; v_days:=180;
  else
    raise exception 'unsupported_publishing_plan' using errcode='22023';
  end if;

  -- Share one transaction-scoped serialization key with the finalizer.
  -- Acquire it before project/order row locks to keep both RPCs deadlock-safe.
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text, 0));
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  perform 1
    from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status in ('draft','published')
   for update;
  if not found then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;

  perform 1
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id=d.package_id
     and r.package_version=d.package_version
     and r.schema_version=d.schema_version
   where d.project_id=p_project_id and d.owner_user_id=v_owner and r.is_active
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_row.plan_id is distinct from p_plan_id then raise exception 'test_payment_order_plan_change_blocked' using errcode='55000'; end if;
    if v_row.status<>'paid' and private.test_checkout_state(p_project_id,v_owner,clock_timestamp()) not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
  if v_row.status in ('pending','requesting','provider_unknown','created') and not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.status in ('pending','requesting','provider_unknown','created')
   order by o.created_at desc
   limit 1
   for update;
  if found then
    if v_row.plan_id <> p_plan_id then
      raise exception 'test_payment_order_plan_change_blocked' using errcode='55000';
    end if;
    if v_row.status in ('requesting','provider_unknown') then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    if v_row.status='created' and v_row.provider_order_id is null then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  if private.test_checkout_state(p_project_id,v_owner,clock_timestamp()) not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
  if exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project_id and o.status in ('reserved','provider_unknown','created')) then raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000'; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'test_payment_lane_not_enabled' using errcode='42501'; end if;
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if not private.site_legal_action_allowed(v_owner,p_project_id,null,null) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,
    currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,
    'INR',v_days,'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;

  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: public.create_site_test_payment_order';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.create_site_test_payment_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;

  -- Fail closed before creating a provider order. The finalizer repeats this
  -- gate after provider verification, but checkout must not accept payment
  -- while private asset delivery and Preview publication are unreleased.
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  -- Match the account-suspension and deletion-race guard used by the normal
  -- publishing-order RPC. This helper serializes writes against deletion.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;

  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;

  select * into v_settings
    from private.site_test_payment_lane_settings
   where singleton=true;
  if not found or not coalesce(v_settings.enabled,false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  if p_plan_id='publish_1_month' then
    v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then
    v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then
    v_amount:=120000; v_days:=180;
  else
    raise exception 'unsupported_publishing_plan' using errcode='22023';
  end if;

  -- Share one transaction-scoped serialization key with the finalizer.
  -- Acquire it before project/order row locks to keep both RPCs deadlock-safe.
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text, 0));
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  perform 1
    from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status in ('draft','published')
   for update;
  if not found then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;

  perform 1
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id=d.package_id
     and r.package_version=d.package_version
     and r.schema_version=d.schema_version
   where d.project_id=p_project_id and d.owner_user_id=v_owner and r.is_active
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_row.plan_id is distinct from p_plan_id then raise exception 'test_payment_order_plan_change_blocked' using errcode='55000'; end if;
    if v_row.status<>'paid' and private.test_checkout_state(p_project_id,v_owner,clock_timestamp()) not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
  if v_row.status in ('pending','requesting','provider_unknown','created') and not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.status in ('pending','requesting','provider_unknown','created')
   order by o.created_at desc
   limit 1
   for update;
  if found then
    if v_row.plan_id <> p_plan_id then
      raise exception 'test_payment_order_plan_change_blocked' using errcode='55000';
    end if;
    if v_row.status in ('requesting','provider_unknown') then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    if v_row.status='created' and v_row.provider_order_id is null then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  if private.test_checkout_state(p_project_id,v_owner,clock_timestamp()) not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
  if exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project_id and o.status in ('reserved','provider_unknown','created')) then raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000'; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'test_payment_lane_not_enabled' using errcode='42501'; end if;
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,
    currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,
    'INR',v_days,'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;

  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$function$;
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='public.create_site_test_payment_order(uuid,text,uuid)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='public.create_site_test_payment_order(uuid,text,uuid)'::regprocedure) is distinct from '{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
do $pre$ begin if pg_get_functiondef('public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION public.reserve_site_test_payment_upgrade_order(p_project_id uuid, p_target_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(upgrade_order_id uuid, receipt text, target_plan_id text, amount_minor bigint, currency text, duration_days integer, order_status text, provider_order_id text, quote_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_existing private.site_test_payment_upgrade_orders%rowtype;
  v_quote record;
  v_expires timestamptz := statement_timestamp() + interval '10 minutes';
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_upgrade_request_required' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_existing.target_plan_id is distinct from p_target_plan_id then
      raise exception 'test_payment_upgrade_idempotency_conflict' using errcode='23505';
    end if;
  if v_existing.status in ('reserved','provider_unknown','created') and not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
      v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
      v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
    return;
  end if;

  -- Release/account gates apply only to creating a new payable order. An
  -- idempotent retry must still retrieve its existing order after checkout is
  -- disabled or an account's new-write gate changes.
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not coalesce(private.site_studio_schema_installation_ready(),false) then
    raise exception 'site_studio_schema_not_ready' using errcode='55000';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.status in ('reserved','provider_unknown','created')
   order by o.created_at desc limit 1
   for update;
  if found then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  if exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project_id and o.status in ('pending','requesting','provider_unknown','created')) then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;
  if private.test_checkout_state(p_project_id,v_owner,clock_timestamp())<>'active'
   or not exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner and b.billing_period_start<=clock_timestamp()) then
    raise exception 'test_payment_upgrade_source_not_eligible' using errcode='55000';
  end if;
  v_expires:=clock_timestamp()+interval '10 minutes';
  select * into v_quote
    from public.get_site_test_payment_upgrade_quote(p_project_id,p_target_plan_id);
  if not found then
    raise exception 'test_payment_upgrade_quote_unavailable' using errcode='55000';
  end if;
  if v_quote.amount_due_minor <= 0 then
    raise exception 'test_payment_upgrade_no_amount_due' using errcode='55000';
  end if;

  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if not private.site_legal_action_allowed(v_owner,p_project_id,null,null) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into private.site_test_payment_upgrade_orders(
    project_id,owner_user_id,client_request_id,
    source_plan_id,source_amount_minor,source_period_start,source_period_end,
    source_razorpay_order_id,source_razorpay_payment_id,
    target_plan_id,target_amount_minor,target_duration_days,
    unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,
    package_id,package_version,schema_version,published_version_id,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,
    v_quote.source_plan_id,v_quote.source_amount_minor,v_quote.source_period_start,v_quote.source_period_end,
    (select b.razorpay_order_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    (select b.razorpay_payment_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    v_quote.target_plan_id,v_quote.target_amount_minor,v_quote.target_duration_days,
    v_quote.unused_credit_minor,v_quote.amount_due_minor,v_quote.quote_as_of,v_expires,
    v_quote.package_id,v_quote.package_version,v_quote.schema_version,v_quote.published_version_id,
    'upg_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_existing;

  return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
    v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
    v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
end;
$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: public.reserve_site_test_payment_upgrade_order';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.reserve_site_test_payment_upgrade_order(p_project_id uuid, p_target_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(upgrade_order_id uuid, receipt text, target_plan_id text, amount_minor bigint, currency text, duration_days integer, order_status text, provider_order_id text, quote_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_existing private.site_test_payment_upgrade_orders%rowtype;
  v_quote record;
  v_expires timestamptz := statement_timestamp() + interval '10 minutes';
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_upgrade_request_required' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_existing.target_plan_id is distinct from p_target_plan_id then
      raise exception 'test_payment_upgrade_idempotency_conflict' using errcode='23505';
    end if;
  if v_existing.status in ('reserved','provider_unknown','created') and not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
    return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
      v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
      v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
    return;
  end if;

  -- Release/account gates apply only to creating a new payable order. An
  -- idempotent retry must still retrieve its existing order after checkout is
  -- disabled or an account's new-write gate changes.
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not coalesce(private.site_studio_schema_installation_ready(),false) then
    raise exception 'site_studio_schema_not_ready' using errcode='55000';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.status in ('reserved','provider_unknown','created')
   order by o.created_at desc limit 1
   for update;
  if found then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  if exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project_id and o.status in ('pending','requesting','provider_unknown','created')) then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;
  if private.test_checkout_state(p_project_id,v_owner,clock_timestamp())<>'active'
   or not exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner and b.billing_period_start<=clock_timestamp()) then
    raise exception 'test_payment_upgrade_source_not_eligible' using errcode='55000';
  end if;
  v_expires:=clock_timestamp()+interval '10 minutes';
  select * into v_quote
    from public.get_site_test_payment_upgrade_quote(p_project_id,p_target_plan_id);
  if not found then
    raise exception 'test_payment_upgrade_quote_unavailable' using errcode='55000';
  end if;
  if v_quote.amount_due_minor <= 0 then
    raise exception 'test_payment_upgrade_no_amount_due' using errcode='55000';
  end if;

  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  insert into private.site_test_payment_upgrade_orders(
    project_id,owner_user_id,client_request_id,
    source_plan_id,source_amount_minor,source_period_start,source_period_end,
    source_razorpay_order_id,source_razorpay_payment_id,
    target_plan_id,target_amount_minor,target_duration_days,
    unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,
    package_id,package_version,schema_version,published_version_id,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,
    v_quote.source_plan_id,v_quote.source_amount_minor,v_quote.source_period_start,v_quote.source_period_end,
    (select b.razorpay_order_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    (select b.razorpay_payment_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    v_quote.target_plan_id,v_quote.target_amount_minor,v_quote.target_duration_days,
    v_quote.unused_credit_minor,v_quote.amount_due_minor,v_quote.quote_as_of,v_expires,
    v_quote.package_id,v_quote.package_version,v_quote.schema_version,v_quote.published_version_id,
    'upg_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_existing;

  return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
    v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
    v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
end;
$function$;
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)'::regprocedure) is distinct from '{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
do $pre$ begin if pg_get_functiondef('public.claim_site_publishing_provider_request(uuid)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION public.claim_site_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows integer;
  v_owner uuid;
  v_project uuid;
begin
  if current_setting('transaction_isolation') <> 'read committed' then return false; end if;
  select o.owner_user_id,o.project_id into v_owner,v_project from private.site_publishing_orders o where o.id=p_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if not private.site_legal_public_access_allowed(v_project) then return false; end if;
  if not private.site_legal_action_allowed(v_owner,v_project,null,null) then return false;end if;
  update private.site_publishing_orders
     set status = 'requesting',
         provider_request_started_at = now()
   where id = p_order_id and owner_user_id=v_owner and project_id=v_project and status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: public.claim_site_publishing_provider_request';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.claim_site_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows integer;
  v_owner uuid;
  v_project uuid;
begin
  if current_setting('transaction_isolation') <> 'read committed' then return false; end if;
  select o.owner_user_id,o.project_id into v_owner,v_project from private.site_publishing_orders o where o.id=p_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if not private.site_legal_public_access_allowed(v_project) then return false; end if;
  update private.site_publishing_orders
     set status = 'requesting',
         provider_request_started_at = now()
   where id = p_order_id and owner_user_id=v_owner and project_id=v_project and status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='public.claim_site_publishing_provider_request(uuid)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='public.claim_site_publishing_provider_request(uuid)'::regprocedure) is distinct from '{postgres=X/postgres,service_role=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
do $pre$ begin if pg_get_functiondef('public.claim_site_test_payment_provider_request(uuid)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION public.claim_site_test_payment_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid; v_project uuid;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 select o.owner_user_id,o.project_id into v_owner,v_project from private.site_test_payment_orders o where o.id=p_order_id;
 if not found or v_owner is null or v_project is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project) then return false; end if;
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
 or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner)
 or not coalesce(private.site_preview_publishing_release_ready(),false)
 or not coalesce(private.site_studio_schema_installation_ready(),false)
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=v_project and o.status in ('reserved','provider_unknown','created'))
 or private.test_checkout_state(v_project,v_owner,clock_timestamp()) not in ('new','trial','renewal') then return false; end if;
 perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
 if not found then return false; end if;
 if not private.site_legal_action_allowed(v_owner,v_project,null,null) then return false;end if;
 update private.site_test_payment_orders o set status='requesting',updated_at=clock_timestamp() where o.id=p_order_id and o.owner_user_id=v_owner and o.project_id=v_project and o.status='pending' and o.provider_order_id is null;
 return found;
end;$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: public.claim_site_test_payment_provider_request';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.claim_site_test_payment_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid; v_project uuid;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 select o.owner_user_id,o.project_id into v_owner,v_project from private.site_test_payment_orders o where o.id=p_order_id;
 if not found or v_owner is null or v_project is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project) then return false; end if;
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
 or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner)
 or not coalesce(private.site_preview_publishing_release_ready(),false)
 or not coalesce(private.site_studio_schema_installation_ready(),false)
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=v_project and o.status in ('reserved','provider_unknown','created'))
 or private.test_checkout_state(v_project,v_owner,clock_timestamp()) not in ('new','trial','renewal') then return false; end if;
 perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
 if not found then return false; end if;
 update private.site_test_payment_orders o set status='requesting',updated_at=clock_timestamp() where o.id=p_order_id and o.owner_user_id=v_owner and o.project_id=v_project and o.status='pending' and o.provider_order_id is null;
 return found;
end;$function$;
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='public.claim_site_test_payment_provider_request(uuid)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='public.claim_site_test_payment_provider_request(uuid)'::regprocedure) is distinct from '{postgres=X/postgres,service_role=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
do $pre$ begin if pg_get_functiondef('public.claim_site_test_payment_upgrade_provider_request(uuid)'::regprocedure) is distinct from $candidate$CREATE OR REPLACE FUNCTION public.claim_site_test_payment_upgrade_provider_request(p_upgrade_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid;
  v_project uuid;
begin
  if (auth.jwt()->>'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  select o.owner_user_id,o.project_id into v_owner,v_project
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:'||v_project::text,0));
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project) then return false; end if;
  if not exists (
    select 1 from auth.users u where u.id=v_owner
      and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  ) or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner)
    or not exists(select 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner)
    or not coalesce(private.site_preview_publishing_release_ready(),false)
    or not coalesce(private.site_studio_schema_installation_ready(),false)
  then return false; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  -- Recheck the exact source after obtaining both writer mutexes.
  if exists(select 1 from private.site_test_payment_orders o where o.project_id=v_project and o.status in ('pending','requesting','provider_unknown','created'))
  or private.test_checkout_state(v_project,v_owner,clock_timestamp())<>'active'
  or not exists(select 1 from private.site_test_payment_upgrade_orders o
    join public.site_billing_accounts b on b.project_id=o.project_id and b.owner_user_id=o.owner_user_id
    join public.site_publications s on s.project_id=o.project_id and s.owner_user_id=o.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
    where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
    and b.billing_status='active' and b.cancelled_at is null
    and b.billing_period_start<=clock_timestamp() and b.billing_period_end>clock_timestamp()
    and (b.billing_plan_id,b.amount_minor,b.billing_period_start,b.billing_period_end,b.razorpay_order_id,b.razorpay_payment_id)
      =(o.source_plan_id,o.source_amount_minor,o.source_period_start,o.source_period_end,o.source_razorpay_order_id,o.source_razorpay_payment_id)
    and (v.package_id,v.package_version,v.schema_version)=(o.package_id,o.package_version,o.schema_version))
  then return false; end if;
  if not private.site_legal_action_allowed(v_owner,v_project,null,null) then return false;end if;
  update private.site_test_payment_upgrade_orders o
     set status='provider_unknown',updated_at=pg_catalog.clock_timestamp()
   where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
     and o.status='reserved' and o.provider_order_id is null
     and o.quote_expires_at>pg_catalog.clock_timestamp();
  return found;
end;
$function$
$candidate$ then raise exception 'legal_acceptance_rollback_drift: public.claim_site_test_payment_upgrade_provider_request';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.claim_site_test_payment_upgrade_provider_request(p_upgrade_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid;
  v_project uuid;
begin
  if (auth.jwt()->>'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  select o.owner_user_id,o.project_id into v_owner,v_project
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:'||v_project::text,0));
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project) then return false; end if;
  if not exists (
    select 1 from auth.users u where u.id=v_owner
      and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  ) or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner)
    or not exists(select 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner)
    or not coalesce(private.site_preview_publishing_release_ready(),false)
    or not coalesce(private.site_studio_schema_installation_ready(),false)
  then return false; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  -- Recheck the exact source after obtaining both writer mutexes.
  if exists(select 1 from private.site_test_payment_orders o where o.project_id=v_project and o.status in ('pending','requesting','provider_unknown','created'))
  or private.test_checkout_state(v_project,v_owner,clock_timestamp())<>'active'
  or not exists(select 1 from private.site_test_payment_upgrade_orders o
    join public.site_billing_accounts b on b.project_id=o.project_id and b.owner_user_id=o.owner_user_id
    join public.site_publications s on s.project_id=o.project_id and s.owner_user_id=o.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
    where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
    and b.billing_status='active' and b.cancelled_at is null
    and b.billing_period_start<=clock_timestamp() and b.billing_period_end>clock_timestamp()
    and (b.billing_plan_id,b.amount_minor,b.billing_period_start,b.billing_period_end,b.razorpay_order_id,b.razorpay_payment_id)
      =(o.source_plan_id,o.source_amount_minor,o.source_period_start,o.source_period_end,o.source_razorpay_order_id,o.source_razorpay_payment_id)
    and (v.package_id,v.package_version,v.schema_version)=(o.package_id,o.package_version,o.schema_version))
  then return false; end if;
  update private.site_test_payment_upgrade_orders o
     set status='provider_unknown',updated_at=pg_catalog.clock_timestamp()
   where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
     and o.status='reserved' and o.provider_order_id is null
     and o.quote_expires_at>pg_catalog.clock_timestamp();
  return found;
end;
$function$;
do $verify$ begin
 if (select proowner::regrole::text from pg_proc where oid='public.claim_site_test_payment_upgrade_provider_request(uuid)'::regprocedure) is distinct from 'postgres' or (select proacl::text from pg_proc where oid='public.claim_site_test_payment_upgrade_provider_request(uuid)'::regprocedure) is distinct from '{postgres=X/postgres,service_role=X/postgres}' then raise exception 'legal_acceptance_acl_drift';end if;
end $verify$;
drop function private.site_legal_action_allowed(uuid,uuid,uuid,bigint);
commit;
