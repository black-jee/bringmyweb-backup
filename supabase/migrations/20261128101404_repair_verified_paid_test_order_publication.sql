-- Repair a legacy paid/verified Test Mode order only after the provider
-- API has independently confirmed the exact captured payment reference.
-- This does not backfill or publish any order by itself.
begin;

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
as $$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_project public.site_projects%rowtype;
  v_draft public.site_drafts%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
  v_now timestamptz := statement_timestamp();
  v_verified_paid_repair boolean := false;
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_reference' using errcode = '22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found then
    raise exception 'test_payment_order_not_found' using errcode = 'P0002';
  end if;

  if v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency then
    raise exception 'test_payment_amount_or_reference_collision' using errcode = '23514';
  end if;

  if v_order.status = 'paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id
       or v_order.verification_status is distinct from 'verified' then
      raise exception 'test_payment_payment_id_collision' using errcode = '23514';
    end if;
    select p.slug, pub.published_at
      into v_slug, v_published_at
      from public.site_projects p
      join public.site_publications pub
        on pub.project_id = p.id and pub.is_published = true
     where p.id = v_order.project_id
       and p.owner_user_id = v_order.owner_user_id
       and p.status = 'published';
    if found then
      return query select false, v_order.id, v_order.project_id, v_slug, v_published_at;
      return;
    end if;
    -- Legacy paid/verified rows may be repaired only when the caller supplies
    -- the exact already-recorded payment ID. The Edge Function must independently
    -- re-fetch and validate Razorpay's captured payment before calling this RPC.
    v_verified_paid_repair := true;
  end if;

  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton = true and settings.enabled = true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode = '42501';
  end if;

  if v_order.status <> 'created' and not v_verified_paid_repair then
    raise exception 'test_payment_order_not_created' using errcode = '55000';
  end if;

  select p.* into v_project
    from public.site_projects p
   where p.id = v_order.project_id
     and p.owner_user_id = v_order.owner_user_id
   for update;
  if not found or v_project.status <> 'draft' then
    raise exception 'test_payment_site_not_publishable' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.site_billing_accounts b
     where b.project_id = v_order.project_id
  ) or exists (
    select 1 from public.site_publications p
     where p.project_id = v_order.project_id and p.is_published = true
  ) then
    raise exception 'test_payment_site_has_existing_entitlement_or_publication'
      using errcode = '55000';
  end if;

  select d.* into v_draft
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id = d.package_id
     and r.package_version = d.package_version
     and r.schema_version = d.schema_version
   where d.project_id = v_order.project_id
     and d.owner_user_id = v_order.owner_user_id
   order by d.updated_at desc, d.id
   limit 1
   for update of d;
  if not found then
    raise exception 'test_payment_registered_draft_required' using errcode = '55000';
  end if;

  -- A captured Test Mode payment creates a Preview-only paid entitlement.
  -- Paid-only accounts retain null trial timestamps; no free trial is granted.
  insert into public.site_billing_accounts (
    project_id, owner_user_id, billing_status, first_published_at, trial_ends_at,
    amount_minor, currency, pricing_version, billing_plan_id,
    razorpay_order_id, razorpay_payment_id,
    billing_period_start, billing_period_end, last_payment_at
  ) values (
    v_order.project_id, v_order.owner_user_id, 'active', null, null,
    v_order.amount_minor, 'INR', 'dimw-test-one-time-v1', v_order.plan_id,
    v_order.provider_order_id, p_provider_payment_id,
    v_now, v_now + make_interval(days => v_order.duration_days), v_now
  );

  select coalesce(max(v.version_number), 0) + 1
    into v_version_number
    from public.site_versions v
   where v.project_id = v_order.project_id
     and v.owner_user_id = v_order.owner_user_id;

  insert into public.site_versions (
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  ) values (
    v_order.project_id, v_order.owner_user_id, v_version_number,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications (
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (
    v_order.project_id, v_version_id, v_order.owner_user_id, true, v_now, v_now
  );

  update public.site_projects
     set status = 'published', updated_at = v_now
   where id = v_order.project_id
     and owner_user_id = v_order.owner_user_id;

  update private.site_test_payment_orders
     set status = 'paid',
         provider_payment_id = p_provider_payment_id,
         verification_status = 'verified',
         checkout_verified_at = coalesce(checkout_verified_at, v_now),
         paid_at = coalesce(paid_at, v_now),
         updated_at = v_now
   where id = v_order.id;

  return query select true, v_order.id, v_order.project_id, v_project.slug, v_now;
end;
$$;

comment on function public.complete_site_test_payment_order(text, text, integer, text) is
  'Creates a Preview-only paid entitlement and publishes the exact owner draft atomically. A legacy paid/verified row can be repaired only when the exact recorded payment ID is revalidated against Razorpay by the trusted Edge Function. Test Mode only; never used by Production.';

commit;
