begin;

-- service_role previously had direct DML privileges on site_publications.
-- That would let privileged SQL bypass the user/project advisory-lock protocol
-- and invoke the AFTER trigger after the publication row is already locked.
-- Keep read access for trusted diagnostics, but require every publication
-- writer (including service-role callers) to use the guarded SECURITY DEFINER RPCs.
revoke all privileges on table public.site_publications from service_role;
grant select on table public.site_publications to service_role;

-- Persist the exact publication identity produced by the first successful
-- finalization so a later retry cannot silently accept a substituted version.
alter table private.site_test_payment_orders
  add column if not exists finalized_version_id uuid
    references public.site_versions(id) on delete restrict;
alter table private.site_test_payment_orders
  add column if not exists finalized_published_at timestamptz;

do $constraint$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid='private.site_test_payment_orders'::regclass
       and conname='site_test_payment_finalized_publication_pair_check'
  ) then
    alter table private.site_test_payment_orders
      add constraint site_test_payment_finalized_publication_pair_check
      check ((finalized_version_id is null)=(finalized_published_at is null));
  end if;
end;
$constraint$;

-- Serialize expiry row updates in the same explicit order as the payment
-- finalizer: publication -> billing -> project. Data-modifying CTE siblings
-- are not an ordering primitive, so the prior single-CTE implementation could
-- acquire publication/project locks in either order.
-- All supported publication writers share the project-scoped advisory
-- lock used by checkout, payment finalization and expiry. Authenticated table
-- DML on site_publications is revoked; these RPCs are the write boundary.
create or replace function private.publish_site_version_internal(
  p_site_draft_id uuid, p_expected_revision bigint
)
returns table(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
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
  on conflict (project_id) do update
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

revoke all on function private.publish_site_version_internal(uuid,bigint)
  from public, anon;
grant execute on function private.publish_site_version_internal(uuid,bigint)
  to authenticated;

create or replace function private.unpublish_site_internal(p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_count integer;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  update public.site_publications
     set is_published = false, updated_at = now()
   where project_id = p_project_id and owner_user_id = v_owner;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  update public.site_projects
     set status = 'draft', updated_at = now()
   where id = p_project_id and owner_user_id = v_owner;

  return true;
end;
$function$;

revoke all on function private.unpublish_site_internal(uuid)
  from public, anon;
grant execute on function private.unpublish_site_internal(uuid)
  to authenticated;

create or replace function public.expire_site_publication_entitlements(
  p_now timestamptz default statement_timestamp(),
  p_limit integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_candidate record;
  v_account_exists boolean;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_project public.site_projects%rowtype;
  v_has_publication boolean;
  v_should_expire boolean;
  v_paused integer := 0;
begin
  if p_now is null or p_limit is null or p_limit not between 1 and 2000 then
    raise exception 'invalid_expiry_batch' using errcode = '22023';
  end if;

  -- Candidate discovery is deliberately non-locking. Each project is then
  -- serialized with checkout, publication and finalization before row locks.
  for v_candidate in
    select billing.project_id, billing.owner_user_id
      from public.site_billing_accounts billing
      join auth.users account on account.id = billing.owner_user_id
     where not exists (
       select 1 from private.account_deletion_jobs deletion_job
        where deletion_job.user_id = billing.owner_user_id
     )
       and (
       (billing.billing_status = 'trialing'
        and billing.first_published_at is not null
        and billing.trial_ends_at = billing.first_published_at + interval '24 hours'
        and billing.trial_ends_at <= p_now)
       or (billing.billing_status in ('active', 'cancelled', 'completed')
           and billing.last_payment_at is not null
           and billing.billing_period_end is not null
           and billing.billing_period_end <= p_now)
       or (billing.billing_status = 'grace'
           and billing.last_payment_at is not null
           and billing.grace_ends_at is not null
           and billing.grace_ends_at <= p_now)
       or (billing.billing_status = 'paused'
           and exists (
             select 1
               from public.site_projects candidate_project
               left join public.site_publications candidate_publication
                 on candidate_publication.project_id = candidate_project.id
              where candidate_project.id = billing.project_id
                and (coalesce(candidate_publication.is_published, false) = true
                     or candidate_project.status <> 'draft')
           )
           and (
             (billing.grace_ends_at is not null and billing.grace_ends_at <= p_now)
             or (billing.billing_plan_id is null
                 and billing.razorpay_subscription_id is null
                 and billing.trial_ends_at is not null
                 and billing.trial_ends_at <= p_now)
             or ((billing.billing_plan_id is not null or billing.razorpay_subscription_id is not null)
                 and billing.billing_period_end is not null
                 and billing.billing_period_end <= p_now)
           ))
     )
     order by billing.owner_user_id, billing.project_id
     limit p_limit
  loop
    -- Account deletion takes the per-user advisory lock before creating
    -- its durable deletion job. Acquire that same lock first, then the
    -- project mutex, so Auth cascade deletion cannot race this worker.
    perform pg_advisory_xact_lock(
      hashtextextended(v_candidate.owner_user_id::text, 0)
    );
    select exists (
      select 1 from auth.users account
       where account.id = v_candidate.owner_user_id
         and not exists (
           select 1 from private.account_deletion_jobs deletion_job
            where deletion_job.user_id = account.id
         )
    ) into v_account_exists;
    if not coalesce(v_account_exists, false) then
      continue;
    end if;

    perform pg_advisory_xact_lock(
      hashtextextended('site-test-payment:' || v_candidate.project_id::text, 0)
    );

    -- The publication trigger takes the billing lock after the publication
    -- row is already held. Match that order for every expiry worker.
    select publication.* into v_publication
      from public.site_publications publication
     where publication.project_id = v_candidate.project_id
     for update;
    v_has_publication := found;

    select billing.* into v_billing
      from public.site_billing_accounts billing
     where billing.project_id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

    select project.* into v_project
      from public.site_projects project
     where project.id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

    -- Recheck the due condition only after all locks have been acquired.
    v_should_expire :=
      (v_billing.billing_status = 'trialing'
       and v_billing.first_published_at is not null
       and v_billing.trial_ends_at = v_billing.first_published_at + interval '24 hours'
       and v_billing.trial_ends_at <= p_now)
      or (v_billing.billing_status in ('active', 'cancelled', 'completed')
          and v_billing.last_payment_at is not null
          and v_billing.billing_period_end is not null
          and v_billing.billing_period_end <= p_now)
      or (v_billing.billing_status = 'grace'
          and v_billing.last_payment_at is not null
          and v_billing.grace_ends_at is not null
          and v_billing.grace_ends_at <= p_now)
      or (v_billing.billing_status = 'paused'
          and ((v_has_publication and v_publication.is_published = true)
               or v_project.status <> 'draft')
          and (
            (v_billing.grace_ends_at is not null and v_billing.grace_ends_at <= p_now)
            or (v_billing.billing_plan_id is null
                and v_billing.razorpay_subscription_id is null
                and v_billing.trial_ends_at is not null
                and v_billing.trial_ends_at <= p_now)
            or ((v_billing.billing_plan_id is not null or v_billing.razorpay_subscription_id is not null)
                and v_billing.billing_period_end is not null
                and v_billing.billing_period_end <= p_now)
          ));

    if not coalesce(v_should_expire, false) then
      continue;
    end if;

    update public.site_billing_accounts billing
       set billing_status = 'paused',
           updated_at = p_now
     where billing.project_id = v_candidate.project_id;

    if v_has_publication and v_publication.is_published = true then
      update public.site_publications publication
         set is_published = false,
             updated_at = p_now
       where publication.project_id = v_candidate.project_id;
    end if;

    if v_project.status <> 'draft' then
      update public.site_projects project
         set status = 'draft',
             updated_at = p_now
       where project.id = v_candidate.project_id;
    end if;

    v_paused := v_paused + 1;
  end loop;

  return v_paused;
end;
$function$;

revoke all on function public.expire_site_publication_entitlements(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.expire_site_publication_entitlements(timestamptz, integer)
  to service_role;

create or replace function public.create_site_test_payment_order(
  p_project_id uuid, p_plan_id text, p_client_request_id uuid
) returns table(
  order_id uuid, receipt text, amount_minor integer, currency text,
  duration_days integer, order_status text, provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $function$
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

  perform 1
    from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status='draft'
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
   where d.project_id=p_project_id
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  if exists (
    select 1 from public.site_publications p
     where p.project_id=p_project_id and p.is_published=true
  ) or exists (
    select 1 from public.site_billing_accounts b
     where b.project_id=p_project_id
  ) then
    raise exception 'test_payment_site_has_billing_or_publication_history'
      using errcode='55000';
  end if;

  -- A paid ledger row is never a reason to create another order. It must first
  -- pass the trusted provider re-fetch + exact-payment reconciliation path.
  if exists (
    select 1 from private.site_test_payment_orders o
     where o.owner_user_id=v_owner and o.project_id=p_project_id
       and o.status='paid'
  ) then
    raise exception 'test_payment_paid_order_reconciliation_required'
      using errcode='55000';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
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
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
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

comment on function public.create_site_test_payment_order(uuid,text,uuid) is
  'Creates or reuses one isolated Test Mode order for an eligible active-account owner draft. Existing paid ledger rows are blocked until trusted reconciliation completes.';


-- Canonical, fail-closed Test Mode payment finalizer. The Edge callers must
-- independently fetch and validate the captured Razorpay payment before RPC.
-- This function atomically writes the entitlement/publication and the paid
-- ledger state. Retries are anchored to the persisted order.paid_at.
create or replace function public.complete_site_test_payment_order(
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor integer,
  p_currency text
) returns table(
  applied boolean,
  order_id uuid,
  project_id uuid,
  slug text,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_project public.site_projects%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_draft public.site_drafts%rowtype;
  v_has_billing boolean := false;
  v_has_publication boolean := false;
  v_trial_conversion boolean := false;
  v_paused_trial_restore boolean := false;
  v_paid_retry boolean := false;
  v_now timestamptz;
  v_period_end timestamptz;
  v_version_id uuid;
  v_version_number integer;
  v_lock_project_id uuid;
  v_lock_owner_id uuid;
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_reference' using errcode='22023';
  end if;

  -- Probe the immutable project association without locking the order,
  -- then serialize all checkout/finalizer operations for this project before
  -- taking the order row lock. The checkout RPC takes this same advisory lock
  -- before it locks the project or any existing order.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id=p_provider_order_id;
  if not found then
    raise exception 'test_payment_order_not_found' using errcode='P0002';
  end if;

  -- Match account-deletion preparation's per-user lock before the project
  -- mutex. Reject finalization once deletion is pending or the Auth user is
  -- unavailable; this prevents Auth cascades racing the publication rows.
  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  if not exists (
    select 1 from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1 from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || v_lock_project_id::text, 0));

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id=p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id then
    raise exception 'test_payment_order_not_found' using errcode='P0002';
  end if;
  if v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency
     or not (
       (v_order.plan_id='publish_1_month' and v_order.amount_minor=30000 and v_order.duration_days=30)
       or (v_order.plan_id='publish_3_months' and v_order.amount_minor=70000 and v_order.duration_days=90)
       or (v_order.plan_id='publish_6_months' and v_order.amount_minor=120000 and v_order.duration_days=180)
     ) then
    raise exception 'test_payment_amount_or_reference_collision' using errcode='23514';
  end if;

  if v_order.status='paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id
       or v_order.verification_status is distinct from 'verified'
       or v_order.paid_at is null then
      raise exception 'test_payment_payment_id_collision' using errcode='23514';
    end if;
    v_paid_retry:=true;
    v_now:=v_order.paid_at;
  elsif v_order.status='created' and v_order.verification_status='pending' then
    -- A created/pending order must not already carry provider-payment evidence.
    -- Only this finalizer may persist the verified payment identity and anchor.
    if v_order.provider_payment_id is not null
       or v_order.paid_at is not null
       or v_order.checkout_verified_at is not null then
      raise exception 'test_payment_created_order_has_payment_artifacts' using errcode='23514';
    end if;
    -- One transaction-stable anchor is persisted with all entitlement writes.
    v_now:=transaction_timestamp();
  else
    raise exception 'test_payment_order_not_created' using errcode='55000';
  end if;

  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  -- Match the publication entitlement trigger's lock order:
  -- publication -> billing -> project. The project advisory lock above
  -- serializes all supported publication, expiry, checkout and finalizer RPCs.
  select pub.* into v_publication
    from public.site_publications pub
   where pub.project_id=v_order.project_id
   for update;
  v_has_publication:=found;

  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id=v_order.project_id
     and b.owner_user_id=v_order.owner_user_id
   for update;
  v_has_billing:=found;

  -- The project lock serializes distinct payment orders for a project,
  -- including the no-billing/no-publication first-purchase case. Re-read the
  -- child rows after acquiring it: a concurrent finalizer may have created
  -- them while this transaction waited for the project lock.
  select p.* into v_project
    from public.site_projects p
   where p.id=v_order.project_id
     and p.owner_user_id=v_order.owner_user_id
   for update;
  if not found or v_project.status not in ('draft','published') then
    raise exception 'test_payment_site_not_publishable' using errcode='42501';
  end if;

  select pub.* into v_publication
    from public.site_publications pub
   where pub.project_id=v_order.project_id
   for update;
  v_has_publication:=found;

  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id=v_order.project_id
     and b.owner_user_id=v_order.owner_user_id
   for update;
  v_has_billing:=found;

  if v_has_publication then
    if v_publication.owner_user_id is distinct from v_order.owner_user_id then
      raise exception 'test_payment_publication_owner_mismatch' using errcode='23514';
    end if;
    select version.* into v_version
      from public.site_versions version
     where version.id=v_publication.version_id
       and version.project_id=v_order.project_id
       and version.owner_user_id=v_order.owner_user_id;
    if not found then
      raise exception 'test_payment_publication_version_mismatch' using errcode='23514';
    end if;
  end if;

  v_period_end:=v_now+make_interval(days=>v_order.duration_days);

  if v_paid_retry then
    -- First prefer the fully applied state. A retry must be a no-op and must
    -- preserve the exact persisted payment anchor and publication identity.
    if v_has_billing
       and v_billing.billing_status='active'
       and v_billing.billing_plan_id=v_order.plan_id
       and v_billing.amount_minor=v_order.amount_minor
       and v_billing.currency=v_order.currency
       and v_billing.razorpay_order_id=v_order.provider_order_id
       and v_billing.razorpay_payment_id=p_provider_payment_id
       and v_billing.razorpay_subscription_id is null
       and v_billing.razorpay_plan_id is null
       and v_billing.razorpay_subscription_status is null
       and v_billing.grace_ends_at is null
       and v_billing.cancel_at_period_end is false
       and v_billing.cancellation_requested_at is null
       and v_billing.cancelled_at is null
       and v_billing.billing_period_start=v_now
       and v_billing.billing_period_end=v_period_end
       and v_billing.billing_period_end>transaction_timestamp()
       and v_billing.last_payment_at=v_now
       and v_has_publication
       and v_publication.is_published=true
       and v_project.status='published'
       and v_order.finalized_version_id is not null
       and v_order.finalized_version_id=v_publication.version_id
       and v_order.finalized_published_at=v_publication.published_at then
      return query select false,v_order.id,v_order.project_id,v_project.slug,v_publication.published_at;
      return;
    end if;
    -- An interrupted legacy finalization may have committed the paid ledger
    -- row before the entitlement/publication transaction. Repair only a clean
    -- no-history draft or one of the exact trial-only states below. Never
    -- restart an already expired paid term.
    if v_period_end<=transaction_timestamp() then
      raise exception 'test_payment_paid_order_entitlement_expired' using errcode='55000';
    end if;
    if v_has_billing and v_billing.billing_status not in ('trialing','paused') then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
    if not v_has_billing and (v_has_publication or v_project.status<>'draft') then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
  end if;

  if v_has_billing then
    -- Trial-only rows are eligible for in-place conversion only when every
    -- payment, subscription, paid-period, grace and cancellation reference is
    -- absent. This deliberately rejects partially migrated billing rows.
    if v_billing.billing_status in ('trialing','paused')
       and v_billing.first_published_at is not null
       and v_billing.trial_ends_at=v_billing.first_published_at+interval '24 hours'
       and v_billing.trial_ends_at<=v_now
       and v_billing.billing_plan_id is null
       and v_billing.razorpay_order_id is null
       and v_billing.razorpay_payment_id is null
       and v_billing.razorpay_subscription_id is null
       and v_billing.razorpay_plan_id is null
       and v_billing.razorpay_subscription_status is null
       and v_billing.billing_period_start is null
       and v_billing.billing_period_end is null
       and v_billing.grace_ends_at is null
       and v_billing.last_payment_at is null
       and v_billing.cancel_at_period_end is false
       and v_billing.cancellation_requested_at is null
       and v_billing.cancelled_at is null then
      if not v_has_publication then
        raise exception 'test_payment_trial_publication_missing' using errcode='55000';
      end if;
      if v_billing.billing_status='trialing'
         and v_project.status='published'
         and v_publication.is_published then
        v_trial_conversion:=true;
      elsif v_billing.billing_status='paused'
         and v_project.status='draft'
         and not v_publication.is_published then
        v_paused_trial_restore:=true;
      else
        raise exception 'test_payment_trial_publication_state_mismatch' using errcode='55000';
      end if;
    else
      raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000';
    end if;
  else
    if v_has_publication or v_project.status<>'draft' then
      raise exception 'test_payment_site_has_publication_history' using errcode='55000';
    end if;
  end if;

  if not v_trial_conversion and not v_paused_trial_restore then
    select d.* into v_draft
      from public.site_drafts d
      join public.site_package_releases r
        on r.package_id=d.package_id
       and r.package_version=d.package_version
       and r.schema_version=d.schema_version
     where d.project_id=v_order.project_id
       and d.owner_user_id=v_order.owner_user_id
     order by d.updated_at desc,d.id
     limit 1
     for update of d;
    if not found then
      raise exception 'test_payment_registered_draft_required' using errcode='55000';
    end if;

    select coalesce(max(version.version_number),0)+1
      into v_version_number
      from public.site_versions version
     where version.project_id=v_order.project_id
       and version.owner_user_id=v_order.owner_user_id;
    insert into public.site_versions(
      project_id,owner_user_id,version_number,
      package_id,package_version,schema_version,document
    ) values (
      v_order.project_id,v_order.owner_user_id,v_version_number,
      v_draft.package_id,v_draft.package_version,v_draft.schema_version,v_draft.document
    ) returning id into v_version_id;

    insert into public.site_publications as publication(
      project_id,version_id,owner_user_id,is_published,published_at,updated_at
    ) values (
      v_order.project_id,v_version_id,v_order.owner_user_id,true,v_now,v_now
    )
    on conflict on constraint site_publications_pkey
    do update set version_id=excluded.version_id,is_published=true,
                  published_at=excluded.published_at,updated_at=excluded.updated_at;
  elsif v_paused_trial_restore then
    -- Restore the retained publication in place. Never select the latest draft,
    -- replace the version pointer, reset the original publication timestamp,
    -- or insert a new version during recovery.
    update public.site_publications
       set is_published=true,updated_at=v_now
     where project_id=v_order.project_id
       and owner_user_id=v_order.owner_user_id
       and version_id=v_publication.version_id
       and is_published=false;
    if not found then
      raise exception 'test_payment_trial_publication_restore_conflict' using errcode='55000';
    end if;
  end if;

  if v_has_billing then
    update public.site_billing_accounts set
      billing_status='active',
      amount_minor=v_order.amount_minor,
      currency=v_order.currency,
      pricing_version='dimw-test-one-time-v1',
      billing_plan_id=v_order.plan_id,
      razorpay_order_id=v_order.provider_order_id,
      razorpay_payment_id=p_provider_payment_id,
      razorpay_subscription_id=null,
      razorpay_plan_id=null,
      razorpay_subscription_status=null,
      billing_period_start=v_now,
      billing_period_end=v_period_end,
      grace_ends_at=null,
      cancel_at_period_end=false,
      cancellation_requested_at=null,
      cancelled_at=null,
      last_payment_at=v_now,
      updated_at=v_now
     where project_id=v_order.project_id
       and owner_user_id=v_order.owner_user_id;
  else
    insert into public.site_billing_accounts(
      project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,
      amount_minor,currency,pricing_version,billing_plan_id,
      razorpay_order_id,razorpay_payment_id,billing_period_start,
      billing_period_end,last_payment_at
    ) values (
      v_order.project_id,v_order.owner_user_id,'active',null,null,
      v_order.amount_minor,v_order.currency,'dimw-test-one-time-v1',v_order.plan_id,
      v_order.provider_order_id,p_provider_payment_id,v_now,v_period_end,v_now
    );
  end if;

  update public.site_projects
     set status='published',updated_at=v_now
   where id=v_order.project_id and owner_user_id=v_order.owner_user_id;

  select pub.* into v_publication
    from public.site_publications pub
   where pub.project_id=v_order.project_id
     and pub.owner_user_id=v_order.owner_user_id
     and pub.is_published=true;
  if not found
     or v_publication.version_id is null
     or v_publication.published_at is null then
    raise exception 'test_payment_final_publication_missing' using errcode='55000';
  end if;

  update private.site_test_payment_orders
     set status='paid',
         provider_payment_id=p_provider_payment_id,
         verification_status='verified',
         checkout_verified_at=coalesce(checkout_verified_at,v_now),
         paid_at=coalesce(paid_at,v_now),
         finalized_version_id=v_publication.version_id,
         finalized_published_at=v_publication.published_at,
         updated_at=v_now
   where id=v_order.id;

  return query select true,v_order.id,v_order.project_id,v_project.slug,v_publication.published_at;
end;
$function$;

revoke all on function public.complete_site_test_payment_order(text,text,integer,text)
  from public,anon,authenticated;
grant execute on function public.complete_site_test_payment_order(text,text,integer,text)
  to service_role;


-- The webhook wrapper must acquire the same user/project locks before its
-- order row. The earlier wrapper locked the order first and then called the
-- canonical finalizer (user -> project -> order), allowing a webhook delivery
-- and browser verification to deadlock while each held the other's next lock.
create or replace function public.complete_site_test_payment_from_webhook(
  p_event_id text,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor integer,
  p_currency text,
  p_event_created_at timestamptz,
  p_payload_sha256 text
) returns table(
  applied boolean,
  duplicate_event boolean,
  order_id uuid,
  duplicate_count integer,
  project_id uuid,
  slug text,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_event private.site_test_payment_webhook_events%rowtype;
  v_inserted integer := 0;
  v_duplicate boolean := false;
  v_applied boolean := false;
  v_order_id uuid;
  v_project_id uuid;
  v_slug text;
  v_published_at timestamptz;
  v_duplicate_count integer;
  v_lock_project_id uuid;
  v_lock_owner_id uuid;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}

  -- Read immutable association without a row lock. Match the finalizer's
  -- account-deletion barrier and lock hierarchy before locking the ledger row.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  if not exists (
    select 1 from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1 from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id
     or v_order.amount_minor is distinct from p_amount_minor then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at
  ) values (
    btrim(p_event_id), v_order.id, p_provider_payment_id, p_payload_sha256, p_event_created_at
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1,
           updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

  -- Reentrant advisory/row locks are held by this transaction. The canonical
  -- finalizer revalidates the order and payment evidence before entitlement DML.
  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      p_provider_order_id, p_provider_payment_id, p_amount_minor, p_currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  select o.duplicate_event_count into v_duplicate_count
    from private.site_test_payment_orders o
   where o.id = v_order.id;

  return query select v_applied, v_duplicate, v_order_id, v_duplicate_count,
    v_project_id, v_slug, v_published_at;
end;
$function$;

revoke all on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) to service_role;


commit;

     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}

  -- Read immutable association without a row lock. Match the finalizer's
  -- account-deletion barrier and lock hierarchy before locking the ledger row.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  if not exists (
    select 1 from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1 from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id
     or v_order.amount_minor is distinct from p_amount_minor then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at
  ) values (
    btrim(p_event_id), v_order.id, p_provider_payment_id, p_payload_sha256, p_event_created_at
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1,
           updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

  -- Reentrant advisory/row locks are held by this transaction. The canonical
  -- finalizer revalidates the order and payment evidence before entitlement DML.
  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      p_provider_order_id, p_provider_payment_id, p_amount_minor, p_currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  select o.duplicate_event_count into v_duplicate_count
    from private.site_test_payment_orders o
   where o.id = v_order.id;

  return query select v_applied, v_duplicate, v_order_id, v_duplicate_count,
    v_project_id, v_slug, v_published_at;
end;
$function$;

revoke all on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) to service_role;


commit;

     or p_amount_minor is null or p_amount_minor <= 0
     or p_currency is distinct from 'INR'
     or p_event_created_at is null
     or p_payload_sha256 is null
     or p_payload_sha256 !~ '^[0-9a-f]{64}

  -- Read immutable association without a row lock. Match the finalizer's
  -- account-deletion barrier and lock hierarchy before locking the ledger row.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  if not exists (
    select 1 from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1 from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id
     or v_order.amount_minor is distinct from p_amount_minor then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at
  ) values (
    btrim(p_event_id), v_order.id, p_provider_payment_id, p_payload_sha256, p_event_created_at
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1,
           updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

  -- Reentrant advisory/row locks are held by this transaction. The canonical
  -- finalizer revalidates the order and payment evidence before entitlement DML.
  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      p_provider_order_id, p_provider_payment_id, p_amount_minor, p_currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  select o.duplicate_event_count into v_duplicate_count
    from private.site_test_payment_orders o
   where o.id = v_order.id;

  return query select v_applied, v_duplicate, v_order_id, v_duplicate_count,
    v_project_id, v_slug, v_published_at;
end;
$function$;

revoke all on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) to service_role;


commit;
 then
    raise exception 'invalid_test_payment_webhook_event' using errcode = '22023';
  end if;

  -- Read immutable association without a row lock. Match the finalizer's
  -- account-deletion barrier and lock hierarchy before locking the ledger row.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  if not exists (
    select 1 from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1 from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id
     or v_order.amount_minor is distinct from p_amount_minor then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at
  ) values (
    btrim(p_event_id), v_order.id, p_provider_payment_id, p_payload_sha256, p_event_created_at
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1,
           updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

  -- Reentrant advisory/row locks are held by this transaction. The canonical
  -- finalizer revalidates the order and payment evidence before entitlement DML.
  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      p_provider_order_id, p_provider_payment_id, p_amount_minor, p_currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  select o.duplicate_event_count into v_duplicate_count
    from private.site_test_payment_orders o
   where o.id = v_order.id;

  return query select v_applied, v_duplicate, v_order_id, v_duplicate_count,
    v_project_id, v_slug, v_published_at;
end;
$function$;

revoke all on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) to service_role;


commit;
