begin;

-- Testing001 public entitlement gate; rollout flag intentionally defaults OFF.
-- Public entitlement gate and bounded expiry/unpublish worker.
-- Depends on the existing Site Studio public-read, enquiry, universal-form,
-- and billing-trial foundation migrations.
--
-- IMPORTANT:
-- 1. Feature flag defaults OFF. While off, this preserves current public access.
-- 2. legacy_review remains readable to preserve existing published customer sites
--    until a separate, approved grandfathering/reconciliation policy exists.
-- 3. Missing billing rows fail closed only after explicit activation. Do not
--    activate until the full owner/project reconciliation has been reviewed.
-- 4. This proposal does not privatize storage; public assets remain a separate
--    blocker and require the private-bucket public asset proxy before activation.

create table private.site_billing_enforcement_settings (
  singleton boolean primary key default true check (singleton is true),
  public_enforcement_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into private.site_billing_enforcement_settings(singleton, public_enforcement_enabled)
values (true, false)
on conflict (singleton) do nothing;
alter table private.site_billing_enforcement_settings enable row level security;
revoke all on table private.site_billing_enforcement_settings
  from public, anon, authenticated, service_role;

create or replace function public.site_project_has_public_entitlement(p_project_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_enabled boolean;
  v_project_status text;
  v_project_owner uuid;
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
  if p_project_id is null then return false; end if;

  select project.status, project.owner_user_id
    into v_project_status, v_project_owner
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_status is distinct from 'published' then return false; end if;

  -- Public visibility must use the same owner binding as the parent project.
  -- This also fails closed for any legacy publication row with mismatched ownership.
  if not exists (
    select 1
      from public.site_publications publication
      join public.site_versions version
        on version.id = publication.version_id
       and version.project_id = publication.project_id
     where publication.project_id = p_project_id
       and publication.owner_user_id = v_project_owner
       and publication.is_published = true
       and version.owner_user_id = v_project_owner
  ) then
    return false;
  end if;

  select settings.public_enforcement_enabled
    into v_enabled
    from private.site_billing_enforcement_settings settings
   where settings.singleton = true;

  -- Safe rollout switch: no change to existing public behavior until approved.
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

  -- Preserve all sites explicitly awaiting legacy reconciliation.
  -- Do not change this branch until grandfathering policy is approved.
  if v_status = 'legacy_review' then return true; end if;

  if v_status = 'trialing' then
    return v_first_published_at is not null
       and v_trial_ends_at is not null
       and v_trial_ends_at = v_first_published_at + interval '24 hours'
       and v_trial_ends_at > statement_timestamp();
  elsif v_status = 'active' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_period_end > statement_timestamp()
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null), false);
  elsif v_status = 'grace' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_grace_end is not null
       and v_grace_end > statement_timestamp()), false);
  end if;

  -- authorization_required, authorized, paused, cancelled, unknown states and missing periods fail closed.
  return false;
end;
$function$;

revoke all on function public.site_project_has_public_entitlement(uuid) from public;
grant execute on function public.site_project_has_public_entitlement(uuid) to anon, authenticated, service_role;

-- Anonymous direct table reads must use the same canonical predicate.
drop policy if exists "public reads published site projects" on public.site_projects;
create policy "public reads published site projects"
on public.site_projects for select to anon, authenticated
using (
  exists (
    select 1 from public.site_publications publication
     where publication.project_id = id and publication.is_published = true
  )
  and public.site_project_has_public_entitlement(id)
);

drop policy if exists "public reads published site publications" on public.site_publications;
create policy "public reads published site publications"
on public.site_publications for select to anon, authenticated
using (is_published = true and public.site_project_has_public_entitlement(project_id));

drop policy if exists "public reads only published site versions" on public.site_versions;
create policy "public reads only published site versions"
on public.site_versions for select to anon, authenticated
using (
  exists (
    select 1 from public.site_publications publication
     where publication.version_id = id
       and publication.is_published = true
       and public.site_project_has_public_entitlement(publication.project_id)
  )
);

drop policy if exists "public reads only active publication privacy snapshots"
  on public.site_privacy_config_versions;
create policy "public reads only active publication privacy snapshots"
on public.site_privacy_config_versions for select to anon, authenticated
using (
  exists (
    select 1 from public.site_publications publication
     where publication.project_id = site_privacy_config_versions.project_id
       and publication.version_id = site_privacy_config_versions.site_version_id
       and publication.is_published = true
       and public.site_project_has_public_entitlement(publication.project_id)
  )
);

-- Replace the existing RPC without changing its response contract.
create or replace function public.get_published_site(p_slug text)
returns table(
  project_id uuid,
  project_name text,
  document jsonb,
  published_at timestamptz,
  privacy_configs jsonb
)
language sql
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select
    project.id,
    project.name,
    version.document,
    publication.published_at,
    coalesce((
      select jsonb_object_agg(
        privacy.form_id || '@' || privacy.form_version,
        privacy.config_snapshot
      )
      from public.site_privacy_config_versions privacy
      where privacy.project_id = project.id
        and privacy.site_version_id = version.id
    ), '{}'::jsonb)
  from public.site_projects project
  join public.site_publications publication
    on publication.project_id = project.id and publication.is_published = true
  join public.site_versions version
    on version.id = publication.version_id and version.project_id = project.id
  where project.slug = lower(btrim(p_slug))
    and project.status = 'published'
    and public.site_project_has_public_entitlement(project.id)
  limit 1
$function$;
revoke all on function public.get_published_site(text) from public;
grant execute on function public.get_published_site(text) to anon, authenticated;

-- Submission RPCs are SECURITY DEFINER. These row triggers are the common
-- last-line guard for both legacy enquiry and structured form submissions.
create or replace function private.enforce_site_submission_entitlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
       and publication.is_published = true
     where project.id = new.project_id
       and project.status = 'published'
       and public.site_project_has_public_entitlement(project.id)
  ) then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  return new;
end;
$function$;
revoke all on function private.enforce_site_submission_entitlement()
  from public, anon, authenticated, service_role;

drop trigger if exists site_enquiries_entitlement_gate on public.site_enquiries;
create trigger site_enquiries_entitlement_gate
before insert on public.site_enquiries
for each row execute function private.enforce_site_submission_entitlement();

drop trigger if exists site_form_submissions_entitlement_gate on public.site_form_submissions;
create trigger site_form_submissions_entitlement_gate
before insert on public.site_form_submissions
for each row execute function private.enforce_site_submission_entitlement();

-- The existing scheduled expiry worker remains owned by migration
-- 20261126105145_site_studio_entitlement_expiry_idempotency.sql.
-- Do not redefine it here: its integer return contract is used by the active
-- pg_cron job, and it already locks billing rows before unpublishing. This
-- proposal adds immediate read/write entitlement checks; missing-billing rows
-- are denied by the canonical predicate even before any cleanup.

comment on function public.site_project_has_public_entitlement(uuid) is
  'Canonical public-read entitlement predicate. Enforcement remains disabled until the singleton rollout flag is explicitly enabled.';
comment on function public.expire_site_publication_entitlements(timestamptz, integer) is
  'Bounded service-role-only expiry worker. Unpublishes expired trial/paid/grace/paused/cancelled sites while preserving drafts, versions, assets and submissions.';


-- Public-safe availability hint for the visitor screen.
-- Returns only "expired" or "unavailable"; never returns owner, billing, or draft data.
-- It deliberately checks the preserved billing deadlines after the expiry worker
-- has moved the project back to draft and cleared its publication pointer.
create or replace function public.get_public_site_availability(p_slug text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_enabled boolean;
  v_status text;
  v_trial_ends_at timestamptz;
  v_period_end timestamptz;
  v_grace_ends_at timestamptz;
begin
  if p_slug is null or char_length(btrim(p_slug)) not between 1 and 80 then
    return 'unavailable';
  end if;

  select settings.public_enforcement_enabled
    into v_enabled
    from private.site_billing_enforcement_settings settings
   where settings.singleton = true;

  -- Keep visitor rendering unchanged until the separately approved rollout switch is enabled.
  if not coalesce(v_enabled, false) then return 'unavailable'; end if;

  select billing.billing_status,
         billing.trial_ends_at,
         billing.billing_period_end,
         billing.grace_ends_at
    into v_status, v_trial_ends_at, v_period_end, v_grace_ends_at
    from public.site_projects project
    join public.site_billing_accounts billing
      on billing.project_id = project.id
     and billing.owner_user_id = project.owner_user_id
   where project.slug = lower(btrim(p_slug))
     and billing.first_published_at is not null
   limit 1;

  if not found then return 'unavailable'; end if;

  if (v_status in ('trialing', 'paused') and v_trial_ends_at is not null
        and v_trial_ends_at <= statement_timestamp())
     or (v_status in ('active', 'paused', 'cancelled', 'completed') and v_period_end is not null
        and v_period_end <= statement_timestamp())
     or (v_status in ('grace', 'paused') and v_grace_ends_at is not null
        and v_grace_ends_at <= statement_timestamp()) then
    return 'expired';
  end if;

  return 'unavailable';
end;
$function$;

revoke all on function public.get_public_site_availability(text)
  from public, service_role;
grant execute on function public.get_public_site_availability(text)
  to anon, authenticated;

comment on function public.get_public_site_availability(text) is
  'Public-safe status hint. Returns only expired/unavailable and retains no owner, billing, or draft details.';


-- Customer reviews have their own SECURITY DEFINER submit/list paths.
-- Gate both at the database boundary so they cannot outlive public-site entitlement
-- while the bounded publication expiry worker is waiting to run.
create or replace function private.enforce_site_review_entitlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
       and publication.is_published = true
     where project.id = new.project_id
       and project.owner_user_id = new.owner_user_id
       and project.status = 'published'
       and public.site_project_has_public_entitlement(project.id)
  ) then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  return new;
end;
$function$;
revoke all on function private.enforce_site_review_entitlement()
  from public, anon, authenticated, service_role;

drop trigger if exists site_customer_reviews_entitlement_gate
  on private.site_customer_reviews;
create trigger site_customer_reviews_entitlement_gate
before insert on private.site_customer_reviews
for each row execute function private.enforce_site_review_entitlement();

-- Replace only the private implementation; the existing public SECURITY INVOKER
-- wrapper and response contract remain unchanged.
create or replace function private.list_public_site_reviews(
  p_slug text,
  p_limit integer default 20
)
returns table(author_name text, rating integer, review_text text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $function$
  select review.author_name,
         review.rating::integer,
         review.review_text,
         review.created_at
    from private.site_customer_reviews review
    join public.site_projects project on project.id = review.project_id
    join public.site_publications publication
      on publication.project_id = project.id
     and publication.is_published = true
   where project.slug = lower(btrim(p_slug))
     and project.status = 'published'
     and review.status = 'approved'
     and p_limit between 1 and 50
     and public.site_project_has_public_entitlement(project.id)
   order by review.created_at desc, review.id desc
   limit p_limit
$function$;
revoke all on function private.list_public_site_reviews(text, integer)
  from public, service_role;
grant execute on function private.list_public_site_reviews(text, integer)
  to anon, authenticated;

commit;
