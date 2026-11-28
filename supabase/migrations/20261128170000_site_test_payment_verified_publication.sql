-- Preview-only verified Test Mode checkout must complete the same customer outcome:
-- record the paid entitlement AND publish the selected owner's saved draft atomically.
-- This migration is source-only until reviewed and applied to Testing001.
-- It never enables the Test Mode lane or configures provider credentials.

begin;

alter table public.site_billing_accounts
  add column if not exists billing_plan_id text,
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text;

alter table public.site_billing_accounts
  drop constraint if exists site_billing_accounts_amount_minor_check;
alter table public.site_billing_accounts
  add constraint site_billing_accounts_amount_minor_check
  check (amount_minor in (30000, 70000, 120000));

alter table public.site_billing_accounts
  drop constraint if exists site_billing_accounts_plan_id_check;
alter table public.site_billing_accounts
  add constraint site_billing_accounts_plan_id_check
  check (billing_plan_id is null or billing_plan_id in
    ('publish_1_month', 'publish_3_months', 'publish_6_months'));

alter table public.site_billing_accounts
  drop constraint if exists site_billing_trial_window_check;
alter table public.site_billing_accounts
  add constraint site_billing_trial_window_check
  check (
    (billing_status = 'legacy_review'
      and first_published_at is null and trial_ends_at is null)
    or
    (billing_status = 'active' and billing_period_end is not null
      and (
        (first_published_at is null and trial_ends_at is null)
        or (first_published_at is not null
          and trial_ends_at = first_published_at + interval '24 hours')
      ))
    or
    (billing_status = 'trialing' and first_published_at is not null
      and trial_ends_at = first_published_at + interval '24 hours')
    or
    (billing_status not in ('legacy_review', 'active', 'trialing')
      and (
        (first_published_at is null and trial_ends_at is null)
        or (first_published_at is not null
          and trial_ends_at = first_published_at + interval '24 hours')
      ))
  );

create unique index if not exists site_billing_accounts_razorpay_order_uidx
  on public.site_billing_accounts(razorpay_order_id)
  where razorpay_order_id is not null;
create unique index if not exists site_billing_accounts_razorpay_payment_uidx
  on public.site_billing_accounts(razorpay_payment_id)
  where razorpay_payment_id is not null;

-- The earlier QA-only trigger intentionally prevented publishing. Remove it:
-- Test Mode is now a Preview payment environment, not a fake non-publishing lane.
drop trigger if exists site_test_payment_fixture_publication_guard on public.site_publications;
drop function if exists private.block_test_fixture_publication();

-- Recreate the finalizer with a durable result that includes the published site.
drop function if exists public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
);
drop function if exists public.complete_site_test_payment_order(text, text, integer, text);

create function public.complete_site_test_payment_order(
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
    if not found then
      raise exception 'test_payment_publish_reconciliation_required' using errcode = '55000';
    end if;
    return query select false, v_order.id, v_order.project_id, v_slug, v_published_at;
    return;
  end if;

  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton = true and settings.enabled = true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode = '42501';
  end if;

  if v_order.status <> 'created' then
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

revoke all on function public.complete_site_test_payment_order(text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.complete_site_test_payment_order(text, text, integer, text)
  to service_role;

create function public.complete_site_test_payment_from_webhook(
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
as $$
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
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128
     or p_provider_order_id is null or p_provider_payment_id is null
     or p_amount_minor is null or p_currency is distinct from 'INR'
     or p_event_created_at is null or p_payload_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_test_payment_webhook' using errcode = '22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found or v_order.amount_minor <> p_amount_minor then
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
  if v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1, updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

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
$$;

revoke all on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) to service_role;

comment on function public.complete_site_test_payment_order(text, text, integer, text) is
  'Verifies durable Razorpay Test Mode capture evidence, creates a time-limited Preview paid entitlement, and publishes the exact owner draft atomically. Test Mode only; never used by Production.';
comment on function public.complete_site_test_payment_from_webhook(
  text, text, text, integer, text, timestamptz, text
) is
  'Idempotently processes signed Razorpay Test Mode order.paid events through the same atomic paid-entitlement and publication finalizer.';

commit;
