-- PROPOSAL ONLY. Do not install until live payment source and deletion contracts are reviewed.
begin;
create schema if not exists private;
create table private.bmw_affiliate_program_settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into private.bmw_affiliate_program_settings(singleton,enabled) values(true,false);
create table private.bmw_affiliates (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique,
  referral_code text not null unique check(referral_code ~ '^[A-Z0-9]{12,32}$'),
  status text not null default 'pending' check(status in ('pending','active','suspended','closed')),
  created_at timestamptz not null default now()
);
create table private.bmw_affiliate_attributions (
  referred_user_id uuid primary key,
  affiliate_id uuid not null references private.bmw_affiliates(id),
  attributed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check(expires_at > attributed_at and expires_at <= attributed_at + interval '30 days')
);
create table private.bmw_affiliate_commissions (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references private.bmw_affiliates(id),
  referred_user_id uuid not null unique references private.bmw_affiliate_attributions(referred_user_id),
  provider_payment_id text not null unique check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
  payment_mode text not null check(payment_mode = 'live'),
  currency text not null check(currency = 'INR'),
  eligible_amount_minor integer not null check(eligible_amount_minor > 0),
  commission_minor integer generated always as ((eligible_amount_minor::bigint * 2000 / 10000)::integer) stored,
  captured_at timestamptz not null,
  eligible_after timestamptz not null,
  status text not null default 'held' check(status in ('held','approved','reversed','paid')),
  check(eligible_after >= captured_at + interval '15 days')
);
alter table private.bmw_affiliate_program_settings enable row level security;
alter table private.bmw_affiliates enable row level security;
alter table private.bmw_affiliate_attributions enable row level security;
alter table private.bmw_affiliate_commissions enable row level security;
revoke all on private.bmw_affiliate_program_settings, private.bmw_affiliates, private.bmw_affiliate_attributions, private.bmw_affiliate_commissions from public, anon, authenticated, service_role;
-- No public RPCs, write grants, payment triggers, or payout paths are introduced here.
-- Future trusted routines must verify active accounts, prevent self-referrals,
-- bind attribution to the first eligible captured LIVE payment, reconcile refunds,
-- enforce account-deletion retention and serialize payout transitions.
commit;
