create table public.site_billing_accounts (
  project_id uuid primary key references public.site_projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  billing_status text not null check (
    billing_status in (
      'trialing',
      'authorization_required',
      'active',
      'grace',
      'paused',
      'cancelled',
      'legacy_review'
    )
  ),
  first_published_at timestamptz,
  trial_ends_at timestamptz,
  amount_minor integer not null default 30000 check (amount_minor = 30000),
  currency text not null default 'INR' check (currency = 'INR'),
  pricing_version text not null default 'dimw-monthly-300-v1',
  tax_treatment text not null default 'unconfirmed'
    check (tax_treatment in ('unconfirmed', 'inclusive', 'exclusive')),
  razorpay_subscription_id text unique,
  razorpay_plan_id text,
  razorpay_subscription_status text,
  billing_period_start timestamptz,
  billing_period_end timestamptz,
  grace_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  cancellation_requested_at timestamptz,
  cancelled_at timestamptz,
  last_payment_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_billing_trial_window_check check (
    (billing_status = 'legacy_review' and first_published_at is null and trial_ends_at is null)
    or
    (billing_status <> 'legacy_review'
      and first_published_at is not null
      and trial_ends_at = first_published_at + interval '24 hours')
  )
);

comment on table public.site_billing_accounts is
  'Per-website DIMW billing state. Public access is not gated by this table until the billing rollout is explicitly enabled.';
comment on column public.site_billing_accounts.first_published_at is
  'Immutable first publication timestamp captured only on the first site_publications INSERT. Never derive from republish timestamps.';
comment on column public.site_billing_accounts.tax_treatment is
  'Remains unconfirmed until the merchant/accountant approves customer-facing tax treatment; checkout must remain disabled while unconfirmed.';

create index site_billing_accounts_owner_idx
  on public.site_billing_accounts(owner_user_id, updated_at desc);

alter table public.site_billing_accounts enable row level security;

revoke all on table public.site_billing_accounts from public, anon, authenticated, service_role;
grant select on table public.site_billing_accounts to authenticated;

create policy "site owners read their billing account"
  on public.site_billing_accounts
  for select
  to authenticated
  using ((select auth.uid()) = owner_user_id);

insert into public.site_billing_accounts (
  project_id, owner_user_id, billing_status, first_published_at, trial_ends_at
)
select pub.project_id, pub.owner_user_id, 'legacy_review', null, null
from public.site_publications pub
on conflict (project_id) do nothing;

create or replace function private.create_site_billing_trial_on_first_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_published is true then
    insert into public.site_billing_accounts (
      project_id,
      owner_user_id,
      billing_status,
      first_published_at,
      trial_ends_at
    )
    values (
      new.project_id,
      new.owner_user_id,
      'trialing',
      new.published_at,
      new.published_at + interval '24 hours'
    )
    on conflict (project_id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function private.create_site_billing_trial_on_first_publication() from public, anon, authenticated, service_role;

create trigger site_billing_trial_on_first_publication
after insert on public.site_publications
for each row
execute function private.create_site_billing_trial_on_first_publication();

create or replace function private.prevent_site_billing_trial_reset()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.first_published_at is distinct from new.first_published_at
     or old.trial_ends_at is distinct from new.trial_ends_at then
    raise exception 'site_billing_trial_timestamps_immutable'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_site_billing_trial_reset() from public, anon, authenticated, service_role;

create trigger site_billing_trial_timestamps_immutable
before update on public.site_billing_accounts
for each row
execute function private.prevent_site_billing_trial_reset();

create or replace function public.get_site_billing_status(p_project_id uuid)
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
  where b.project_id = p_project_id
    and b.owner_user_id = (select auth.uid())
$$;

revoke all on function public.get_site_billing_status(uuid) from public, anon;
grant execute on function public.get_site_billing_status(uuid) to authenticated;
