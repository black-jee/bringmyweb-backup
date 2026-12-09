-- REVIEW ONLY. Restore original routines only when the current candidate matches exactly.
begin;

do $guard$ begin
 if pg_get_functiondef('public.claim_site_live_payment_upgrade_provider_request(uuid)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.claim_site_live_payment_upgrade_provider_request(p_upgrade_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare v_owner uuid; v_project uuid; v_rows integer;
begin
  select o.owner_user_id,o.project_id into v_owner,v_project
  from private.site_live_payment_upgrade_orders o where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project) then return false; end if;
  if not exists(select 1 from auth.users u where u.id=v_owner
    and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
    and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
    or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner) then return false; end if;
  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_live_upgrade_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then return false; end if;
  if exists(select 1 from private.site_publishing_orders x where x.project_id=v_project and x.status in ('pending','requesting','provider_unknown','created'))
  or not exists(select 1 from private.site_live_payment_upgrade_orders x
    join public.site_billing_accounts b on b.project_id=x.project_id and b.owner_user_id=x.owner_user_id
    join public.site_projects p on p.id=x.project_id and p.owner_user_id=x.owner_user_id and p.status='published'
    join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
    where x.id=p_upgrade_order_id and x.owner_user_id=v_owner and x.project_id=v_project
      and b.billing_status='active' and b.cancelled_at is null
      and b.billing_plan_id=x.source_plan_id and b.amount_minor=x.source_amount_minor
      and b.billing_period_start=x.source_period_start and b.billing_period_end=x.source_period_end
      and b.razorpay_order_id=x.source_razorpay_order_id and b.razorpay_payment_id=x.source_razorpay_payment_id
      and b.billing_period_start<=clock_timestamp() and b.billing_period_end>clock_timestamp()
      and (v.package_id,v.package_version,v.schema_version)=(x.package_id,x.package_version,x.schema_version)
      and private.site_billing_has_verified_live_capture(v_project,v_owner,clock_timestamp())) then return false; end if;
  update private.site_live_payment_upgrade_orders o set status='provider_unknown',updated_at=clock_timestamp()
    where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
    and o.status='reserved' and o.provider_order_id is null and o.quote_expires_at>clock_timestamp();
  get diagnostics v_rows=row_count;
  return v_rows=1;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.claim_site_live_payment_upgrade_provider_request'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.claim_site_live_payment_upgrade_provider_request(p_upgrade_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare v_owner uuid; v_project uuid; v_rows integer;
begin
  select o.owner_user_id,o.project_id into v_owner,v_project
  from private.site_live_payment_upgrade_orders o where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if not exists(select 1 from auth.users u where u.id=v_owner
    and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
    and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
    or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner) then return false; end if;
  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_live_upgrade_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then return false; end if;
  if exists(select 1 from private.site_publishing_orders x where x.project_id=v_project and x.status in ('pending','requesting','provider_unknown','created'))
  or not exists(select 1 from private.site_live_payment_upgrade_orders x
    join public.site_billing_accounts b on b.project_id=x.project_id and b.owner_user_id=x.owner_user_id
    join public.site_projects p on p.id=x.project_id and p.owner_user_id=x.owner_user_id and p.status='published'
    join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
    where x.id=p_upgrade_order_id and x.owner_user_id=v_owner and x.project_id=v_project
      and b.billing_status='active' and b.cancelled_at is null
      and b.billing_plan_id=x.source_plan_id and b.amount_minor=x.source_amount_minor
      and b.billing_period_start=x.source_period_start and b.billing_period_end=x.source_period_end
      and b.razorpay_order_id=x.source_razorpay_order_id and b.razorpay_payment_id=x.source_razorpay_payment_id
      and b.billing_period_start<=clock_timestamp() and b.billing_period_end>clock_timestamp()
      and (v.package_id,v.package_version,v.schema_version)=(x.package_id,x.package_version,x.schema_version)
      and private.site_billing_has_verified_live_capture(v_project,v_owner,clock_timestamp())) then return false; end if;
  update private.site_live_payment_upgrade_orders o set status='provider_unknown',updated_at=clock_timestamp()
    where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
    and o.status='reserved' and o.provider_order_id is null and o.quote_expires_at>clock_timestamp();
  get diagnostics v_rows=row_count;
  return v_rows=1;
end;
$function$;

do $guard$ begin
 if pg_get_functiondef('public.claim_site_live_publishing_provider_request(uuid)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.claim_site_live_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live';
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));

  -- A deletion/suspension may have begun after checkout intent creation but
  -- before the provider request was claimed. Never open a new provider order
  -- for an account whose durable deletion job or suspension is now visible.
  if not exists (
    select 1
      from auth.users account
     where account.id = v_owner_id
       and (account.banned_until is null or account.banned_until <= pg_catalog.now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1
           from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project_id) then return false; end if;

  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then return false; end if;
  if private.live_checkout_state(v_project_id,v_owner_id,clock_timestamp()) not in ('new','trial','renewal')
  or exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=v_project_id and o.status in ('reserved','provider_unknown','created')) then return false; end if;
  update private.site_publishing_orders o
     set status = 'requesting',
         provider_request_started_at = pg_catalog.clock_timestamp()
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.claim_site_live_publishing_provider_request'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.claim_site_live_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live';
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));

  -- A deletion/suspension may have begun after checkout intent creation but
  -- before the provider request was claimed. Never open a new provider order
  -- for an account whose durable deletion job or suspension is now visible.
  if not exists (
    select 1
      from auth.users account
     where account.id = v_owner_id
       and (account.banned_until is null or account.banned_until <= pg_catalog.now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1
           from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then return false; end if;
  if private.live_checkout_state(v_project_id,v_owner_id,clock_timestamp()) not in ('new','trial','renewal')
  or exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=v_project_id and o.status in ('reserved','provider_unknown','created')) then return false; end if;
  update private.site_publishing_orders o
     set status = 'requesting',
         provider_request_started_at = pg_catalog.clock_timestamp()
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

do $guard$ begin
 if pg_get_functiondef('public.claim_site_publishing_provider_request(uuid)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.claim_site_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'test';
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));

  -- A deletion/suspension may have begun after checkout intent creation but
  -- before the provider request was claimed. Never open a new provider order
  -- for an account whose durable deletion job or suspension is now visible.
  if not exists (
    select 1
      from auth.users account
     where account.id = v_owner_id
       and (account.banned_until is null or account.banned_until <= pg_catalog.now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1
           from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project_id) then return false; end if;

  update private.site_publishing_orders o
     set status = 'requesting',
         provider_request_started_at = pg_catalog.clock_timestamp()
   where o.id = p_order_id
     and o.payment_mode = 'test'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.claim_site_publishing_provider_request'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.claim_site_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'test';
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));

  -- A deletion/suspension may have begun after checkout intent creation but
  -- before the provider request was claimed. Never open a new provider order
  -- for an account whose durable deletion job or suspension is now visible.
  if not exists (
    select 1
      from auth.users account
     where account.id = v_owner_id
       and (account.banned_until is null or account.banned_until <= pg_catalog.now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1
           from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  update private.site_publishing_orders o
     set status = 'requesting',
         provider_request_started_at = pg_catalog.clock_timestamp()
   where o.id = p_order_id
     and o.payment_mode = 'test'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

do $guard$ begin
 if pg_get_functiondef('public.create_site_live_publishing_order(uuid,text,uuid)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.create_site_live_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_has_billing_row boolean := false;
  v_has_existing_order boolean := false;
  v_billing_shape_valid boolean := false;
  v_checked_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_required' using errcode = '22023';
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

  -- All publication/payment/expiry writers share this project mutex. Take it
  -- before any project/publication/billing row lock to keep one global order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Also serialize checkout intents for this project. A second tab/device can
  -- resume the existing order but cannot create another payable provider order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-publishing-order:' || p_project_id::text, 0)
  );


  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if not found then
    select o.* into v_order
      from private.site_publishing_orders o
     where o.owner_user_id = v_owner
       and o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
     order by o.created_at desc
     limit 1
     for update;
  end if;

  v_has_existing_order := found;
  if v_has_existing_order and v_order.payment_mode is distinct from 'live' then
    raise exception 'payment_mode_mismatch' using errcode = '23514';
  end if;

  -- A completed idempotent request must remain recoverable even though its
  -- own successful payment has made the billing row active.
  if v_has_existing_order and v_order.status = 'paid' then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;


  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  -- Classify billing only after owner, project, and checkout locks. Lock the
  -- billing row as well so a privileged mutation cannot race this decision.
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for update;
  v_has_billing_row := found;
  v_checked_at := pg_catalog.clock_timestamp();

  if private.live_checkout_state(p_project_id,v_owner,v_checked_at)='active' then
    raise exception 'site_publishing_already_active' using errcode='55000';
  elsif private.live_checkout_state(p_project_id,v_owner,v_checked_at) not in ('new','trial','renewal') then
    raise exception 'billing_record_manual_review_required' using errcode='55000';
  end if;
  if exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=p_project_id and o.status in ('reserved','provider_unknown','created')) then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  if v_has_existing_order then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'live_payment_checkout_not_released' using errcode='42501'; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt, client_request_id, payment_mode
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id, 'live'
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.create_site_live_publishing_order'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.create_site_live_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_has_billing_row boolean := false;
  v_has_existing_order boolean := false;
  v_billing_shape_valid boolean := false;
  v_checked_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_required' using errcode = '22023';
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

  -- All publication/payment/expiry writers share this project mutex. Take it
  -- before any project/publication/billing row lock to keep one global order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Also serialize checkout intents for this project. A second tab/device can
  -- resume the existing order but cannot create another payable provider order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-publishing-order:' || p_project_id::text, 0)
  );


  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if not found then
    select o.* into v_order
      from private.site_publishing_orders o
     where o.owner_user_id = v_owner
       and o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
     order by o.created_at desc
     limit 1
     for update;
  end if;

  v_has_existing_order := found;
  if v_has_existing_order and v_order.payment_mode is distinct from 'live' then
    raise exception 'payment_mode_mismatch' using errcode = '23514';
  end if;

  -- A completed idempotent request must remain recoverable even though its
  -- own successful payment has made the billing row active.
  if v_has_existing_order and v_order.status = 'paid' then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;


  -- Classify billing only after owner, project, and checkout locks. Lock the
  -- billing row as well so a privileged mutation cannot race this decision.
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for update;
  v_has_billing_row := found;
  v_checked_at := pg_catalog.clock_timestamp();

  if private.live_checkout_state(p_project_id,v_owner,v_checked_at)='active' then
    raise exception 'site_publishing_already_active' using errcode='55000';
  elsif private.live_checkout_state(p_project_id,v_owner,v_checked_at) not in ('new','trial','renewal') then
    raise exception 'billing_record_manual_review_required' using errcode='55000';
  end if;
  if exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=p_project_id and o.status in ('reserved','provider_unknown','created')) then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  if v_has_existing_order then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'live_payment_checkout_not_released' using errcode='42501'; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt, client_request_id, payment_mode
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id, 'live'
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$;

do $guard$ begin
 if pg_get_functiondef('public.create_site_publishing_order(uuid,text,uuid)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.create_site_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_has_billing_row boolean := false;
  v_has_existing_order boolean := false;
  v_billing_shape_valid boolean := false;
  v_checked_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_required' using errcode = '22023';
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

  -- All publication/payment/expiry writers share this project mutex. Take it
  -- before any project/publication/billing row lock to keep one global order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Also serialize checkout intents for this project. A second tab/device can
  -- resume the existing order but cannot create another payable provider order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-publishing-order:' || p_project_id::text, 0)
  );


  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if not found then
    select o.* into v_order
      from private.site_publishing_orders o
     where o.owner_user_id = v_owner
       and o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
     order by o.created_at desc
     limit 1
     for update;
  end if;

  v_has_existing_order := found;
  if v_has_existing_order and v_order.payment_mode is distinct from 'test' then
    raise exception 'payment_mode_mismatch' using errcode = '23514';
  end if;

  -- A completed idempotent request must remain recoverable even though its
  -- own successful payment has made the billing row active.
  if v_has_existing_order and v_order.status = 'paid' then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;


  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  -- Classify billing only after owner, project, and checkout locks. Lock the
  -- billing row as well so a privileged mutation cannot race this decision.
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for update;
  v_has_billing_row := found;
  v_checked_at := pg_catalog.clock_timestamp();

  if v_has_billing_row then
    if v_billing.razorpay_subscription_id is not null
       or v_billing.billing_status = 'legacy_review' then
      raise exception 'legacy_billing_review_required' using errcode = '55000';
    end if;

    v_billing_shape_valid :=
      v_billing.currency = 'INR'
      and v_billing.pricing_version = 'dimw-one-time-v1'
      and (
        (v_billing.billing_plan_id = 'publish_1_month' and v_billing.amount_minor = 30000)
        or (v_billing.billing_plan_id = 'publish_3_months' and v_billing.amount_minor = 70000)
        or (v_billing.billing_plan_id = 'publish_6_months' and v_billing.amount_minor = 120000)
      )
      and nullif(pg_catalog.btrim(v_billing.razorpay_order_id), '') is not null
      and nullif(pg_catalog.btrim(v_billing.razorpay_payment_id), '') is not null
      and v_billing.last_payment_at is not null
      and v_billing.last_payment_at <= v_checked_at
      and v_billing.billing_period_start is not null
      and v_billing.billing_period_end is not null
      and v_billing.billing_period_start <= v_checked_at
      and exists (
        select 1
          from private.site_publishing_orders as paid_order
          join private.site_publishing_payment_evidence as evidence
            on evidence.order_id = paid_order.id
         where paid_order.project_id = v_billing.project_id
           and paid_order.owner_user_id = v_billing.owner_user_id
           and paid_order.status = 'paid'
           and paid_order.plan_id = v_billing.billing_plan_id
           and paid_order.amount_minor = v_billing.amount_minor
           and paid_order.currency = v_billing.currency
           and paid_order.provider_order_id = v_billing.razorpay_order_id
           and paid_order.provider_payment_id = v_billing.razorpay_payment_id
           and paid_order.paid_at is not null
           and paid_order.paid_at <= v_checked_at
           and evidence.provider_order_id = paid_order.provider_order_id
           and evidence.provider_payment_id = paid_order.provider_payment_id
           and evidence.amount_minor = paid_order.amount_minor
           and evidence.currency = paid_order.currency
           and evidence.processing_status = 'processed'
           and evidence.processed_at is not null
           and evidence.event_created_at <= v_checked_at
           and evidence.processed_at <= v_checked_at
      );

    if v_billing.billing_status = 'active' then
      if not coalesce(v_billing_shape_valid, false)
         or v_billing.cancelled_at is not null then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      if v_billing.billing_period_end > v_checked_at then
        raise exception 'site_publishing_already_active' using errcode = '55000';
      end if;
      -- A structurally valid, expired one-time entitlement may renew.
    elsif v_billing.billing_status in ('paused', 'cancelled', 'completed') then
      if not coalesce(v_billing_shape_valid, false) then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      if v_billing.billing_period_end > v_checked_at then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      -- Historical one-time entitlement has expired; a new order is allowed.
    elsif v_billing.billing_status = 'trialing' then
      -- A trial is not paid entitlement; it may be upgraded through checkout.
      null;
    else
      raise exception 'billing_record_manual_review_required' using errcode = '55000';
    end if;
  end if;

  if v_has_existing_order then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt, client_request_id
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.create_site_publishing_order'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.create_site_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_has_billing_row boolean := false;
  v_has_existing_order boolean := false;
  v_billing_shape_valid boolean := false;
  v_checked_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_required' using errcode = '22023';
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

  -- All publication/payment/expiry writers share this project mutex. Take it
  -- before any project/publication/billing row lock to keep one global order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Also serialize checkout intents for this project. A second tab/device can
  -- resume the existing order but cannot create another payable provider order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-publishing-order:' || p_project_id::text, 0)
  );


  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if not found then
    select o.* into v_order
      from private.site_publishing_orders o
     where o.owner_user_id = v_owner
       and o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
     order by o.created_at desc
     limit 1
     for update;
  end if;

  v_has_existing_order := found;
  if v_has_existing_order and v_order.payment_mode is distinct from 'test' then
    raise exception 'payment_mode_mismatch' using errcode = '23514';
  end if;

  -- A completed idempotent request must remain recoverable even though its
  -- own successful payment has made the billing row active.
  if v_has_existing_order and v_order.status = 'paid' then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;


  -- Classify billing only after owner, project, and checkout locks. Lock the
  -- billing row as well so a privileged mutation cannot race this decision.
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for update;
  v_has_billing_row := found;
  v_checked_at := pg_catalog.clock_timestamp();

  if v_has_billing_row then
    if v_billing.razorpay_subscription_id is not null
       or v_billing.billing_status = 'legacy_review' then
      raise exception 'legacy_billing_review_required' using errcode = '55000';
    end if;

    v_billing_shape_valid :=
      v_billing.currency = 'INR'
      and v_billing.pricing_version = 'dimw-one-time-v1'
      and (
        (v_billing.billing_plan_id = 'publish_1_month' and v_billing.amount_minor = 30000)
        or (v_billing.billing_plan_id = 'publish_3_months' and v_billing.amount_minor = 70000)
        or (v_billing.billing_plan_id = 'publish_6_months' and v_billing.amount_minor = 120000)
      )
      and nullif(pg_catalog.btrim(v_billing.razorpay_order_id), '') is not null
      and nullif(pg_catalog.btrim(v_billing.razorpay_payment_id), '') is not null
      and v_billing.last_payment_at is not null
      and v_billing.last_payment_at <= v_checked_at
      and v_billing.billing_period_start is not null
      and v_billing.billing_period_end is not null
      and v_billing.billing_period_start <= v_checked_at
      and exists (
        select 1
          from private.site_publishing_orders as paid_order
          join private.site_publishing_payment_evidence as evidence
            on evidence.order_id = paid_order.id
         where paid_order.project_id = v_billing.project_id
           and paid_order.owner_user_id = v_billing.owner_user_id
           and paid_order.status = 'paid'
           and paid_order.plan_id = v_billing.billing_plan_id
           and paid_order.amount_minor = v_billing.amount_minor
           and paid_order.currency = v_billing.currency
           and paid_order.provider_order_id = v_billing.razorpay_order_id
           and paid_order.provider_payment_id = v_billing.razorpay_payment_id
           and paid_order.paid_at is not null
           and paid_order.paid_at <= v_checked_at
           and evidence.provider_order_id = paid_order.provider_order_id
           and evidence.provider_payment_id = paid_order.provider_payment_id
           and evidence.amount_minor = paid_order.amount_minor
           and evidence.currency = paid_order.currency
           and evidence.processing_status = 'processed'
           and evidence.processed_at is not null
           and evidence.event_created_at <= v_checked_at
           and evidence.processed_at <= v_checked_at
      );

    if v_billing.billing_status = 'active' then
      if not coalesce(v_billing_shape_valid, false)
         or v_billing.cancelled_at is not null then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      if v_billing.billing_period_end > v_checked_at then
        raise exception 'site_publishing_already_active' using errcode = '55000';
      end if;
      -- A structurally valid, expired one-time entitlement may renew.
    elsif v_billing.billing_status in ('paused', 'cancelled', 'completed') then
      if not coalesce(v_billing_shape_valid, false) then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      if v_billing.billing_period_end > v_checked_at then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      -- Historical one-time entitlement has expired; a new order is allowed.
    elsif v_billing.billing_status = 'trialing' then
      -- A trial is not paid entitlement; it may be upgraded through checkout.
      null;
    else
      raise exception 'billing_record_manual_review_required' using errcode = '55000';
    end if;
  end if;

  if v_has_existing_order then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt, client_request_id
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$;

do $guard$ begin
 if pg_get_functiondef('public.publish_site_version(uuid,bigint)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.publish_site_version(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_draft public.site_drafts%rowtype;
  v_next_version integer;
  v_version_id uuid;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  -- Resolve the draft's project without taking a row lock. Match the
  -- established owner -> project-mutex -> draft/project-row lock protocol.
  select draft.project_id into v_project_id
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select draft.* into v_draft
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id
  for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  perform 1 from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if v_draft.revision is distinct from p_expected_revision then
    raise exception using errcode = '40001', message = 'site draft revision conflict';
  end if;

  -- Paid authorization is checked after the shared owner lock, project mutex,
  -- and owned draft/project row locks. The predicate reads clock_timestamp()
  -- at this point, so time spent waiting for a lock cannot extend an expired
  -- entitlement.
  -- A scheduled cancellation preserves paid time; cancelled_at does not.
  -- Capture one post-lock timestamp and use it for both entitlement evaluation
  -- and the publication record. This avoids a boundary mismatch if the paid
  -- period expires between two separate clock reads.
  if not exists(select 1 from public.site_projects p where p.id=v_project_id and p.owner_user_id=v_user_id and p.status in ('draft','published')) then
    raise exception 'site_operation_not_authorized' using errcode='42501';
  end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  v_published_at := pg_catalog.clock_timestamp();

  if not coalesce(
    (private.site_project_has_paid_publishing_entitlement(v_project_id, v_user_id, v_published_at) or private.site_project_has_active_trial(v_project_id, v_user_id, v_published_at)),
    false
  ) then
    raise exception using errcode = '42501', message = 'paid publishing entitlement required';
  end if;

  if not exists (
    select 1 from public.site_package_releases as release
    where release.package_id = v_draft.package_id
      and release.package_version = v_draft.package_version
      and release.schema_version = v_draft.schema_version
      and release.is_active
  ) then
    raise exception using errcode = '22023', message = 'package release is unavailable';
  end if;

  select coalesce(pg_catalog.max(version.version_number), 0) + 1
  into v_next_version
  from public.site_versions as version
  where version.project_id = v_project_id;

  insert into public.site_versions(
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_user_id, v_next_version,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  )
  returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  )
  values (v_project_id, v_version_id, v_user_id, true, v_published_at, v_published_at)
  on conflict on constraint site_publications_pkey do update
  set version_id = excluded.version_id,
      is_published = true,
      published_at = excluded.published_at,
      updated_at = excluded.updated_at;

  update public.site_projects
  set status = 'published', updated_at = v_published_at
  where id = v_project_id and owner_user_id = v_user_id;

  select project.slug into v_slug
  from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id;

  return query select v_project_id, v_version_id, v_next_version, v_slug, v_published_at;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.publish_site_version'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.publish_site_version(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_draft public.site_drafts%rowtype;
  v_next_version integer;
  v_version_id uuid;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  -- Resolve the draft's project without taking a row lock. Match the
  -- established owner -> project-mutex -> draft/project-row lock protocol.
  select draft.project_id into v_project_id
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select draft.* into v_draft
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id
  for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  perform 1 from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  if v_draft.revision is distinct from p_expected_revision then
    raise exception using errcode = '40001', message = 'site draft revision conflict';
  end if;

  -- Paid authorization is checked after the shared owner lock, project mutex,
  -- and owned draft/project row locks. The predicate reads clock_timestamp()
  -- at this point, so time spent waiting for a lock cannot extend an expired
  -- entitlement.
  -- A scheduled cancellation preserves paid time; cancelled_at does not.
  -- Capture one post-lock timestamp and use it for both entitlement evaluation
  -- and the publication record. This avoids a boundary mismatch if the paid
  -- period expires between two separate clock reads.
  if not exists(select 1 from public.site_projects p where p.id=v_project_id and p.owner_user_id=v_user_id and p.status in ('draft','published')) then
    raise exception 'site_operation_not_authorized' using errcode='42501';
  end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  v_published_at := pg_catalog.clock_timestamp();

  if not coalesce(
    (private.site_project_has_paid_publishing_entitlement(v_project_id, v_user_id, v_published_at) or private.site_project_has_active_trial(v_project_id, v_user_id, v_published_at)),
    false
  ) then
    raise exception using errcode = '42501', message = 'paid publishing entitlement required';
  end if;

  if not exists (
    select 1 from public.site_package_releases as release
    where release.package_id = v_draft.package_id
      and release.package_version = v_draft.package_version
      and release.schema_version = v_draft.schema_version
      and release.is_active
  ) then
    raise exception using errcode = '22023', message = 'package release is unavailable';
  end if;

  select coalesce(pg_catalog.max(version.version_number), 0) + 1
  into v_next_version
  from public.site_versions as version
  where version.project_id = v_project_id;

  insert into public.site_versions(
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_user_id, v_next_version,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  )
  returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  )
  values (v_project_id, v_version_id, v_user_id, true, v_published_at, v_published_at)
  on conflict on constraint site_publications_pkey do update
  set version_id = excluded.version_id,
      is_published = true,
      published_at = excluded.published_at,
      updated_at = excluded.updated_at;

  update public.site_projects
  set status = 'published', updated_at = v_published_at
  where id = v_project_id and owner_user_id = v_user_id;

  select project.slug into v_slug
  from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id;

  return query select v_project_id, v_version_id, v_next_version, v_slug, v_published_at;
end;
$function$;

do $guard$ begin
 if pg_get_functiondef('public.reserve_site_live_payment_upgrade_order(uuid,text,uuid)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.reserve_site_live_payment_upgrade_order(p_project_id uuid, p_target_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(upgrade_order_id uuid, receipt text, target_plan_id text, amount_minor bigint, currency text, duration_days integer, order_status text, provider_order_id text, quote_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_owner uuid := auth.uid();
  v_existing private.site_live_payment_upgrade_orders%rowtype;
  v_quote record;
  v_expires timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'live_payment_upgrade_request_required' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;


  select o.* into v_existing
    from private.site_live_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_existing.target_plan_id is distinct from p_target_plan_id then
      raise exception 'live_payment_upgrade_idempotency_conflict' using errcode='23505';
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
  -- Separate database release switch, initially disabled; never rely on preview flags.
  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'live_payment_checkout_not_released' using errcode='42501'; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  perform 1 from private.site_live_upgrade_release_settings s where s.singleton and s.enabled for share;
  if not found then
    raise exception 'live_payment_upgrade_not_released' using errcode='42501';
  end if;
  if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project_id
      and o.status in ('pending','requesting','provider_unknown','created')) then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  select o.* into v_existing
    from private.site_live_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.status in ('reserved','provider_unknown','created')
   order by o.created_at desc limit 1
   for update;
  if found then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  select * into v_quote
    from public.get_site_live_payment_upgrade_quote(p_project_id,p_target_plan_id);
  if not found then
    raise exception 'live_payment_upgrade_quote_unavailable' using errcode='55000';
  end if;
  if v_quote.amount_due_minor <= 0 then
    raise exception 'live_payment_upgrade_no_amount_due' using errcode='55000';
  end if;

  v_expires := v_quote.quote_as_of + interval '10 minutes';
  if not private.site_legal_public_access_allowed(p_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  insert into private.site_live_payment_upgrade_orders(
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
$expected$ then raise exception 'legal_checkout_rollback_drift: public.reserve_site_live_payment_upgrade_order'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.reserve_site_live_payment_upgrade_order(p_project_id uuid, p_target_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(upgrade_order_id uuid, receipt text, target_plan_id text, amount_minor bigint, currency text, duration_days integer, order_status text, provider_order_id text, quote_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_owner uuid := auth.uid();
  v_existing private.site_live_payment_upgrade_orders%rowtype;
  v_quote record;
  v_expires timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'live_payment_upgrade_request_required' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));

  select o.* into v_existing
    from private.site_live_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_existing.target_plan_id is distinct from p_target_plan_id then
      raise exception 'live_payment_upgrade_idempotency_conflict' using errcode='23505';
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
  -- Separate database release switch, initially disabled; never rely on preview flags.
  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'live_payment_checkout_not_released' using errcode='42501'; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  perform 1 from private.site_live_upgrade_release_settings s where s.singleton and s.enabled for share;
  if not found then
    raise exception 'live_payment_upgrade_not_released' using errcode='42501';
  end if;
  if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project_id
      and o.status in ('pending','requesting','provider_unknown','created')) then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  select o.* into v_existing
    from private.site_live_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.status in ('reserved','provider_unknown','created')
   order by o.created_at desc limit 1
   for update;
  if found then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  select * into v_quote
    from public.get_site_live_payment_upgrade_quote(p_project_id,p_target_plan_id);
  if not found then
    raise exception 'live_payment_upgrade_quote_unavailable' using errcode='55000';
  end if;
  if v_quote.amount_due_minor <= 0 then
    raise exception 'live_payment_upgrade_no_amount_due' using errcode='55000';
  end if;

  v_expires := v_quote.quote_as_of + interval '10 minutes';
  insert into private.site_live_payment_upgrade_orders(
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

do $guard$ begin
 if pg_get_functiondef('public.start_site_free_trial(uuid,bigint)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.start_site_free_trial(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare v_owner uuid:=auth.uid(); v_project uuid; v_draft public.site_drafts%rowtype;
 v_claim private.site_account_trial_claims%rowtype; v_now timestamptz;
begin
 if v_owner is null or not coalesce(private.is_active_account_for_write(),false) then
  raise exception 'account_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform 1 from private.site_production_trial_release_settings s where s.singleton and s.enabled for share;
 if not found then raise exception 'free_trial_not_released' using errcode='42501'; end if;
 perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
 if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
 select d.project_id into v_project from public.site_drafts d where d.id=p_site_draft_id and d.owner_user_id=v_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 select d.* into v_draft from public.site_drafts d where d.id=p_site_draft_id and d.project_id=v_project and d.owner_user_id=v_owner for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if p_expected_revision is null or v_draft.revision is distinct from p_expected_revision then raise exception 'site_draft_revision_conflict' using errcode='40001'; end if;
 perform 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner and p.status in ('draft','published') for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
 v_now:=clock_timestamp();
 select c.* into v_claim from private.site_account_trial_claims c where c.owner_user_id=v_owner for update;
 if found then
  if v_claim.claimed_project_id is distinct from v_project then raise exception 'account_trial_already_claimed' using errcode='55000'; end if;
  if not private.site_project_has_active_trial(v_project,v_owner,v_now) then raise exception 'trial_expired_or_unavailable' using errcode='55000'; end if;
 else
  if exists(select 1 from public.site_billing_accounts b where b.owner_user_id=v_owner)
   or exists(select 1 from public.site_publications p where p.owner_user_id=v_owner)
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
   or exists(select 1 from private.site_live_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,package_id,package_version,schema_version,claimed_at,trial_ends_at)
  values(v_owner,v_project,v_draft.package_id,v_draft.package_version,v_draft.schema_version,v_now,v_now+interval '24 hours');
  insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,pricing_version)
  values(v_project,v_owner,'trialing',v_now,v_now+interval '24 hours',0,'dimw-free-trial-v1');
 end if;
 return query select r.project_id,r.version_id,r.version_number,r.slug,r.published_at from public.publish_site_version(p_site_draft_id,p_expected_revision) r;
end;
$function$
$expected$ then raise exception 'legal_checkout_rollback_drift: public.start_site_free_trial'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.start_site_free_trial(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare v_owner uuid:=auth.uid(); v_project uuid; v_draft public.site_drafts%rowtype;
 v_claim private.site_account_trial_claims%rowtype; v_now timestamptz;
begin
 if v_owner is null or not coalesce(private.is_active_account_for_write(),false) then
  raise exception 'account_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform 1 from private.site_production_trial_release_settings s where s.singleton and s.enabled for share;
 if not found then raise exception 'free_trial_not_released' using errcode='42501'; end if;
 perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
 if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
 select d.project_id into v_project from public.site_drafts d where d.id=p_site_draft_id and d.owner_user_id=v_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 select d.* into v_draft from public.site_drafts d where d.id=p_site_draft_id and d.project_id=v_project and d.owner_user_id=v_owner for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if p_expected_revision is null or v_draft.revision is distinct from p_expected_revision then raise exception 'site_draft_revision_conflict' using errcode='40001'; end if;
 perform 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner and p.status in ('draft','published') for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 v_now:=clock_timestamp();
 select c.* into v_claim from private.site_account_trial_claims c where c.owner_user_id=v_owner for update;
 if found then
  if v_claim.claimed_project_id is distinct from v_project then raise exception 'account_trial_already_claimed' using errcode='55000'; end if;
  if not private.site_project_has_active_trial(v_project,v_owner,v_now) then raise exception 'trial_expired_or_unavailable' using errcode='55000'; end if;
 else
  if exists(select 1 from public.site_billing_accounts b where b.owner_user_id=v_owner)
   or exists(select 1 from public.site_publications p where p.owner_user_id=v_owner)
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
   or exists(select 1 from private.site_live_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,package_id,package_version,schema_version,claimed_at,trial_ends_at)
  values(v_owner,v_project,v_draft.package_id,v_draft.package_version,v_draft.schema_version,v_now,v_now+interval '24 hours');
  insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,pricing_version)
  values(v_project,v_owner,'trialing',v_now,v_now+interval '24 hours',0,'dimw-free-trial-v1');
 end if;
 return query select r.project_id,r.version_id,r.version_number,r.slug,r.published_at from public.publish_site_version(p_site_draft_id,p_expected_revision) r;
end;
$function$;
commit;
