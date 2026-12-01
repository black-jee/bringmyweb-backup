-- Production baseline draft 009: canonical Site Studio billing entitlement records.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Depends on 001_identity.sql and 003_site_studio_core.sql.
-- Checkout, provider callbacks, trial activation and public enforcement are NOT enabled here.

begin;

create table public.site_billing_accounts (
  project_id uuid primary key,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  billing_status text not null check (billing_status in (
    'trialing', 'authorization_required', 'active', 'grace',
    'paused', 'cancelled', 'completed', 'legacy_review'
  )),
  first_published_at timestamptz,
  trial_ends_at timestamptz,
  amount_minor integer not null default 30000
    check (amount_minor in (30000, 70000, 120000)),
  currency text not null default 'INR' check (currency = 'INR'),
  pricing_version text not null default 'dimw-monthly-300-v1',
  tax_treatment text not null default 'unconfirmed'
    check (tax_treatment in ('unconfirmed', 'inclusive', 'exclusive')),
  billing_plan_id text
    check (billing_plan_id is null or billing_plan_id in (
      'publish_1_month', 'publish_3_months', 'publish_6_months'
    )),
  razorpay_subscription_id text,
  razorpay_plan_id text,
  razorpay_subscription_status text,
  razorpay_order_id text,
  razorpay_payment_id text,
  billing_period_start timestamptz,
  billing_period_end timestamptz,
  grace_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  cancellation_requested_at timestamptz,
  cancelled_at timestamptz,
  last_payment_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint site_billing_accounts_project_owner_fk
    foreign key (project_id, owner_user_id)
    references public.site_projects(id, owner_user_id) on delete cascade,
  constraint site_billing_trial_window_check check (
    (
      billing_status = 'legacy_review'
      and first_published_at is null and trial_ends_at is null
    )
    or (
      billing_status = 'active'
      and billing_period_end is not null
      and (
        (first_published_at is null and trial_ends_at is null)
        or (
          first_published_at is not null
          and trial_ends_at = first_published_at + interval '24 hours'
        )
      )
    )
    or (
      billing_status not in ('legacy_review', 'active')
      and first_published_at is not null
      and trial_ends_at = first_published_at + interval '24 hours'
    )
  ),
  constraint site_billing_paid_period_check check (
    (billing_period_start is null and billing_period_end is null)
    or (
      billing_period_start is not null
      and billing_period_end is not null
      and billing_period_end > billing_period_start
    )
  )
);

create unique index site_billing_accounts_razorpay_order_uidx
  on public.site_billing_accounts(razorpay_order_id)
  where razorpay_order_id is not null;
create unique index site_billing_accounts_razorpay_payment_uidx
  on public.site_billing_accounts(razorpay_payment_id)
  where razorpay_payment_id is not null;
create index site_billing_accounts_owner_idx
  on public.site_billing_accounts(owner_user_id, updated_at desc, project_id);

alter table public.site_billing_accounts enable row level security;
alter table public.site_billing_accounts force row level security;
revoke all on table public.site_billing_accounts from public, anon, authenticated, service_role;
grant select on table public.site_billing_accounts to authenticated;

create policy "site owners read their billing account"
  on public.site_billing_accounts
  for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    and (select private.is_active_account())
  );

comment on table public.site_billing_accounts is
  'Per-site billing evidence and entitlement timestamps. This baseline records state only; it does not enable checkout, provider callbacks, trial claims or public enforcement.';
comment on column public.site_billing_accounts.tax_treatment is
  'Unconfirmed until customer-facing tax treatment is reviewed; checkout must remain disabled while unconfirmed.';
comment on column public.site_billing_accounts.first_published_at is
  'Original first-publication timestamp. Immutable after a reviewed publication lifecycle module is installed.';

commit;
