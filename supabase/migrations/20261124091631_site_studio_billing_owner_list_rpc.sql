create or replace function public.get_my_site_billing_statuses()
returns table (
  project_id uuid,
  billing_status text,
  first_published_at timestamptz,
  trial_ends_at timestamptz,
  amount_minor integer,
  currency text,
  pricing_version text,
  tax_treatment text,
  razorpay_subscription_status text,
  billing_period_end timestamptz,
  grace_ends_at timestamptz,
  cancel_at_period_end boolean,
  cancellation_requested_at timestamptz,
  cancelled_at timestamptz,
  last_payment_at timestamptz
)
language sql
security invoker
set search_path = public, pg_temp
as $$
  select
    b.project_id,
    b.billing_status,
    b.first_published_at,
    b.trial_ends_at,
    b.amount_minor,
    b.currency,
    b.pricing_version,
    b.tax_treatment,
    b.razorpay_subscription_status,
    b.billing_period_end,
    b.grace_ends_at,
    b.cancel_at_period_end,
    b.cancellation_requested_at,
    b.cancelled_at,
    b.last_payment_at
  from public.site_billing_accounts b
  where b.owner_user_id = (select auth.uid())
  order by b.created_at desc
$$;

revoke all on function public.get_my_site_billing_statuses() from public, anon;
grant execute on function public.get_my_site_billing_statuses() to authenticated;
