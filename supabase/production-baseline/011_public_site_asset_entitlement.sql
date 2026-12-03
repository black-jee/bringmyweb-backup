-- Production baseline draft 011: canonical public-site asset entitlement.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Depends on 001 identity, 003 Site Studio core, 009 billing records and 010 release settings.
-- This is for published public-site delivery, not authenticated owner Preview access.

begin;

create or replace function public.site_project_has_public_entitlement(p_project_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid;
  v_project_status text;
  v_enforcement_enabled boolean;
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
  if p_project_id is null then
    return false;
  end if;

  select project.owner_user_id, project.status
    into v_owner_id, v_project_status
    from public.site_projects as project
   where project.id = p_project_id;

  if not found or v_project_status is distinct from 'published' then
    return false;
  end if;

  -- Require the publication and immutable version to belong to the same project
  -- and owner. This is a second-line guard in addition to the composite FKs.
  if not exists (
    select 1
      from public.site_publications as publication
      join public.site_versions as version
        on version.id = publication.version_id
       and version.project_id = publication.project_id
       and version.owner_user_id = publication.owner_user_id
     where publication.project_id = p_project_id
       and publication.owner_user_id = v_owner_id
       and publication.is_published is true
  ) then
    return false;
  end if;

  select settings.public_enforcement_enabled
    into v_enforcement_enabled
    from private.site_asset_release_settings as settings
   where settings.singleton is true;

  -- Preserve the historical public behavior until the separately reviewed
  -- billing enforcement switch is enabled. Structural publication checks above
  -- still apply. A clean Production project has no migrated legacy customer data.
  if not coalesce(v_enforcement_enabled, false) then
    return true;
  end if;

  select billing.billing_status,
         billing.first_published_at,
         billing.trial_ends_at,
         billing.billing_period_start,
         billing.billing_period_end,
         billing.grace_ends_at,
         billing.last_payment_at,
         billing.razorpay_subscription_id,
         billing.razorpay_order_id,
         billing.razorpay_payment_id
    into v_status,
         v_first_published_at,
         v_trial_ends_at,
         v_period_start,
         v_period_end,
         v_grace_end,
         v_last_payment_at,
         v_subscription_id,
         v_order_id,
         v_payment_id
    from public.site_billing_accounts as billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_owner_id;

  if not found then
    return false;
  end if;

  -- Legacy rows remain available only pending an explicit grandfathering decision.
  if v_status = 'legacy_review' then
    return true;
  end if;

  if v_status = 'trialing' then
    return v_first_published_at is not null
       and v_trial_ends_at = v_first_published_at + interval '24 hours'
       and v_trial_ends_at > pg_catalog.statement_timestamp();
  elsif v_status = 'active' then
    return coalesce(
      v_last_payment_at is not null
      and v_period_start is not null
      and v_period_end is not null
      and v_period_end > v_period_start
      and v_period_end > pg_catalog.statement_timestamp()
      and v_subscription_id is null
      and v_order_id is not null
      and v_payment_id is not null,
      false
    );
  elsif v_status = 'grace' then
    return coalesce(
      v_last_payment_at is not null
      and v_period_start is not null
      and v_period_end is not null
      and v_period_end > v_period_start
      and v_subscription_id is null
      and v_order_id is not null
      and v_payment_id is not null
      and v_grace_end is not null
      and v_grace_end > pg_catalog.statement_timestamp(),
      false
    );
  end if;

  -- authorization_required, paused, cancelled, completed and unknown states deny.
  return false;
end;
$function$;

revoke all on function public.site_project_has_public_entitlement(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.site_project_has_public_entitlement(uuid)
  to service_role;

comment on function public.site_project_has_public_entitlement(uuid) is
  'Service-role-only public asset delivery predicate. Verifies published project/publication/version owner binding and, when enabled, billing entitlement. Not an owner Preview permission check.';

commit;
