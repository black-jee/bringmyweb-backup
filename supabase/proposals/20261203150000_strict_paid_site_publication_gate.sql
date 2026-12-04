-- PROPOSAL ONLY — strict paid-write authorization for Site Studio publication.
-- Do not apply to Production until the complete payment package has been replayed
-- against an exact disposable copy of the Production baseline and all tests pass.
--
-- This deliberately separates permission to CREATE a publication from permission
-- to SERVE an already-published site. Trial and legacy-review access must never
-- authorize this write path.

begin;

create or replace function private.site_project_has_paid_publishing_entitlement(
  p_project_id uuid,
  p_owner_user_id uuid,
  p_checked_at timestamptz
)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $function$
  select exists (
    select 1
      from public.site_billing_accounts as billing
     where billing.project_id = p_project_id
       and billing.owner_user_id = p_owner_user_id
       and p_checked_at is not null
       and billing.billing_status = 'active'
       and billing.currency = 'INR'
       and billing.pricing_version = 'dimw-one-time-v1'
       and (
         (billing.billing_plan_id = 'publish_1_month' and billing.amount_minor = 30000)
         or (billing.billing_plan_id = 'publish_3_months' and billing.amount_minor = 70000)
         or (billing.billing_plan_id = 'publish_6_months' and billing.amount_minor = 120000)
       )
       and nullif(pg_catalog.btrim(billing.razorpay_order_id), '') is not null
       and nullif(pg_catalog.btrim(billing.razorpay_payment_id), '') is not null
       and billing.last_payment_at is not null
       and billing.last_payment_at <= p_checked_at
       and billing.billing_period_start is not null
       and billing.billing_period_end is not null
       and billing.billing_period_start <= p_checked_at
       and billing.billing_period_end > p_checked_at
       and billing.razorpay_subscription_id is null
       and billing.cancelled_at is null
       -- The billing row is a materialized entitlement, not independent proof
       -- of payment. Tie it back to the paid immutable order and its processed,
       -- server-verified evidence record before authorizing a publication write.
       and exists (
         select 1
           from private.site_publishing_orders as paid_order
           join private.site_publishing_payment_evidence as evidence
             on evidence.order_id = paid_order.id
          where paid_order.project_id = billing.project_id
            and paid_order.owner_user_id = billing.owner_user_id
            and paid_order.status = 'paid'
            and paid_order.plan_id = billing.billing_plan_id
            and paid_order.amount_minor = billing.amount_minor
            and paid_order.currency = billing.currency
            and paid_order.provider_order_id = billing.razorpay_order_id
            and paid_order.provider_payment_id = billing.razorpay_payment_id
            and paid_order.paid_at is not null
            and paid_order.paid_at <= p_checked_at
            and evidence.provider_order_id = paid_order.provider_order_id
            and evidence.provider_payment_id = paid_order.provider_payment_id
            and evidence.amount_minor = paid_order.amount_minor
            and evidence.currency = paid_order.currency
            and evidence.processing_status = 'processed'
            and evidence.processed_at is not null
            and evidence.event_created_at <= p_checked_at
            and evidence.processed_at <= p_checked_at
       )
  );
$function$;

-- Internal predicate only. It must not be directly callable by API roles.
revoke all on function private.site_project_has_paid_publishing_entitlement(uuid, uuid, timestamptz)
  from public, anon, authenticated, service_role;

create or replace function public.publish_site_version(
  p_site_draft_id uuid,
  p_expected_revision bigint
)
returns table (
  project_id uuid,
  version_id uuid,
  version_number integer,
  slug text,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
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

  if v_draft.revision <> p_expected_revision then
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
  v_published_at := pg_catalog.clock_timestamp();

  if not coalesce(
    private.site_project_has_paid_publishing_entitlement(v_project_id, v_user_id, v_published_at),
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

revoke all on function public.publish_site_version(uuid, bigint) from public, anon;
grant execute on function public.publish_site_version(uuid, bigint) to authenticated;

commit;
