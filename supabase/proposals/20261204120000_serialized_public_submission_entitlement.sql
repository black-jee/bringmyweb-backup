-- PROPOSAL ONLY — do not install in Production.
-- Serializes anonymous public submissions with the publication-entitlement
-- expiry worker. Lock order is owner advisory lock -> project mutex -> reads.
-- Keep enquiries/forms/reviews release switches disabled until full replay and
-- PostgreSQL concurrency tests pass.

begin;

create or replace function private.site_project_has_public_entitlement_at(
  p_project_id uuid,
  p_checked_at timestamptz
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_project_status text;
  v_project_owner uuid;
  v_enabled boolean;
  v_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_grace_end timestamptz;
  v_last_payment_at timestamptz;
  v_subscription_id text;
  v_order_id text;
  v_payment_id text;
begin
  if p_project_id is null or p_checked_at is null then return false; end if;

  select project.status, project.owner_user_id
    into v_project_status, v_project_owner
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_status is distinct from 'published' then return false; end if;

  if not exists (
    select 1
      from public.site_publications publication
      join public.site_versions version
        on version.id = publication.version_id
       and version.project_id = publication.project_id
     where publication.project_id = p_project_id
       and publication.owner_user_id = v_project_owner
       and publication.is_published is true
       and version.owner_user_id = v_project_owner
  ) then
    return false;
  end if;

  select settings.public_enforcement_enabled
    into v_enabled
    from private.site_asset_release_settings settings
   where settings.singleton is true;

  if not coalesce(v_enabled, false) then return true; end if;

  select billing.billing_status, billing.first_published_at, billing.trial_ends_at,
         billing.billing_period_start, billing.billing_period_end, billing.grace_ends_at,
         billing.last_payment_at, billing.razorpay_subscription_id,
         billing.razorpay_order_id, billing.razorpay_payment_id
    into v_status, v_first_published_at, v_trial_ends_at, v_period_start,
         v_period_end, v_grace_end, v_last_payment_at,
         v_subscription_id, v_order_id, v_payment_id
    from public.site_billing_accounts billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_project_owner;
  if not found then return false; end if;

  -- Preserve the existing explicit legacy-review read policy; this does not
  -- authorize creation of a new publication.
  if v_status = 'legacy_review' then return true; end if;

  if v_status = 'trialing' then
    return v_first_published_at is not null
       and v_trial_ends_at is not null
       and v_trial_ends_at = v_first_published_at + interval '24 hours'
       and v_trial_ends_at > p_checked_at;
  elsif v_status = 'active' then
    return coalesce(v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_period_end > p_checked_at
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null, false);
  elsif v_status = 'grace' then
    return coalesce(v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_grace_end is not null
       and v_grace_end > p_checked_at, false);
  end if;

  return false;
end;
$function$;

revoke all on function private.site_project_has_public_entitlement_at(uuid, timestamptz)
  from public, anon, authenticated, service_role;

-- Keep the existing public RPC name/ACL and semantics, but route all public
-- reads through the same timestamp-aware internal predicate.
create or replace function public.site_project_has_public_entitlement(p_project_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  return private.site_project_has_public_entitlement_at(
    p_project_id, statement_timestamp()
  );
end;
$function$;
revoke all on function public.site_project_has_public_entitlement(uuid) from public;
grant execute on function public.site_project_has_public_entitlement(uuid)
  to anon, authenticated, service_role;

create or replace function private.enforce_site_submission_entitlement()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
begin
  -- The post-lock recheck relies on READ COMMITTED obtaining a fresh
  -- snapshot for each statement after an advisory-lock wait. Fail closed if
  -- a caller uses a transaction-wide snapshot isolation level.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'site_submission_requires_read_committed' using errcode = '40001';
  end if;

  -- Resolve the immutable association without row locks, then follow the same
  -- advisory lock order as the expiry worker and payment/publication writers.
  select project.owner_user_id
    into v_owner_user_id
    from public.site_projects project
   where project.id = new.project_id
     and project.owner_user_id = new.owner_user_id;
  if not found or v_owner_user_id is null then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_user_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || new.project_id::text, 0)
  );

  -- This query runs only after both locks. clock_timestamp() avoids reusing
  -- the caller's pre-wait statement_timestamp for entitlement expiry.
  if not exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
       and publication.owner_user_id = project.owner_user_id
       and publication.is_published is true
     where project.id = new.project_id
       and project.owner_user_id = v_owner_user_id
       and project.owner_user_id = new.owner_user_id
       and project.status = 'published'
       and private.site_project_has_public_entitlement_at(
         project.id, clock_timestamp()
       )
  ) then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  return new;
end;
$function$;

create or replace function private.enforce_site_review_entitlement()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
begin
  -- The post-lock recheck relies on READ COMMITTED obtaining a fresh
  -- snapshot for each statement after an advisory-lock wait. Fail closed if
  -- a caller uses a transaction-wide snapshot isolation level.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'site_submission_requires_read_committed' using errcode = '40001';
  end if;

  select project.owner_user_id
    into v_owner_user_id
    from public.site_projects project
   where project.id = new.project_id;
  if not found or v_owner_user_id is null
     or new.owner_user_id is distinct from v_owner_user_id then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_user_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || new.project_id::text, 0)
  );

  if not exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
       and publication.owner_user_id = project.owner_user_id
       and publication.is_published is true
     where project.id = new.project_id
       and project.owner_user_id = v_owner_user_id
       and project.owner_user_id = new.owner_user_id
       and project.status = 'published'
       and private.site_project_has_public_entitlement_at(
         project.id, clock_timestamp()
       )
  ) then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  return new;
end;
$function$;

revoke all on function private.enforce_site_submission_entitlement()
  from public, anon, authenticated, service_role;
revoke all on function private.enforce_site_review_entitlement()
  from public, anon, authenticated, service_role;

-- Existing triggers are intentionally retained: CREATE OR REPLACE updates
-- their target function bodies without dropping/recreating table triggers.
-- Existing public-enforcement and submission-release switches are untouched.

commit;
