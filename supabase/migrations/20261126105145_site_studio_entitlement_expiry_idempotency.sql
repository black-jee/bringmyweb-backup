-- HISTORICAL TESTING001 MIGRATION — DO NOT INSTALL UNCHANGED IN PRODUCTION.
-- It replaces expiry logic without the Production owner/project mutex protocol
-- and directly manipulates cron jobs. Use the corrected worker and separately
-- reviewed schedule proposals documented in STRICT_PAID_PUBLICATION_GATE_VALIDATION.md.

-- Make the entitlement expiry worker fully idempotent after the first pause.
-- A previously paused row is revisited only if it is still publicly published
-- or its project has not yet been returned to draft.

create index if not exists site_entitlement_notification_created_by_idx
  on private.site_entitlement_notifications(created_by)
  where created_by is not null;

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
  v_paused integer := 0;
begin
  if p_now is null or p_limit is null or p_limit not between 1 and 2000 then
    raise exception 'invalid_expiry_batch' using errcode = '22023';
  end if;

  with candidates as materialized (
    select billing.project_id
      from public.site_billing_accounts billing
     where (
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
               from public.site_projects project
               left join public.site_publications publication
                 on publication.project_id = project.id
              where project.id = billing.project_id
                and (coalesce(publication.is_published, false) = true
                     or project.status <> 'draft')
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
     order by coalesce(billing.grace_ends_at, billing.trial_ends_at, billing.billing_period_end)
     limit p_limit
     for update skip locked
  ), paused as (
    update public.site_billing_accounts billing
       set billing_status = 'paused',
           updated_at = p_now
      from candidates
     where billing.project_id = candidates.project_id
    returning billing.project_id
  ), unpublished as (
    update public.site_publications publication
       set is_published = false,
           updated_at = p_now
      from paused
     where publication.project_id = paused.project_id
       and publication.is_published = true
    returning publication.project_id
  ), drafted as (
    update public.site_projects project
       set status = 'draft',
           updated_at = p_now
      from paused
     where project.id = paused.project_id
       and project.status <> 'draft'
    returning project.id
  )
  select count(*)::integer into v_paused from paused;

  return v_paused;
end;
$function$;

comment on function public.expire_site_publication_entitlements(timestamptz, integer) is
  'Idempotently pauses only verified expired trial/paid entitlements, unpublishes the public site, and preserves all site content and submissions. Legacy-review records are never modified.';


-- The expiry worker is service-only; do not leave SECURITY DEFINER execution
-- available through PostgreSQL's default PUBLIC function privilege.
revoke all on function public.expire_site_publication_entitlements(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.expire_site_publication_entitlements(timestamptz, integer)
  to service_role;
