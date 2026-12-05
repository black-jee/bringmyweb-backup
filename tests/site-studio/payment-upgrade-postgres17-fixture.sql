\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role;

create schema auth;
create schema private;

create table auth.users(id uuid primary key);
create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;

create function private.is_active_account_for_write() returns boolean
language sql stable
as $$ select true $$;
create function private.site_preview_publishing_release_ready() returns boolean
language sql stable
as $preview_ready$ select true $preview_ready$;

create table private.site_studio_schema_installation_state(
  singleton boolean primary key default true,
  ready boolean not null,
  verified_at timestamptz
);
insert into private.site_studio_schema_installation_state(singleton,ready,verified_at)
values(true,true,now());
create function private.site_studio_schema_installation_ready() returns boolean
language sql stable
as $schema_ready$ select coalesce((select ready and verified_at is not null
  from private.site_studio_schema_installation_state where singleton=true),false) $schema_ready$;

create table private.site_test_payment_lane_settings(
  singleton boolean primary key,
  enabled boolean not null
);
insert into private.site_test_payment_lane_settings(singleton,enabled) values(true,true);

create table public.site_projects(
  id uuid primary key,
  owner_user_id uuid not null references auth.users(id),
  status text not null
);
create table public.site_versions(
  id uuid primary key,
  project_id uuid not null references public.site_projects(id),
  owner_user_id uuid not null references auth.users(id),
  package_id text not null,
  package_version text not null,
  schema_version integer not null
);
create table public.site_publications(
  project_id uuid primary key references public.site_projects(id),
  owner_user_id uuid not null references auth.users(id),
  is_published boolean not null,
  version_id uuid not null references public.site_versions(id)
);
create table public.site_billing_accounts(
  project_id uuid primary key references public.site_projects(id),
  owner_user_id uuid not null references auth.users(id),
  billing_status text not null,
  amount_minor integer not null,
  currency text not null,
  pricing_version text not null,
  billing_plan_id text not null,
  billing_period_start timestamptz not null,
  billing_period_end timestamptz not null,
  last_payment_at timestamptz not null,
  razorpay_order_id text not null,
  razorpay_payment_id text not null,
  razorpay_subscription_id text,
  razorpay_plan_id text,
  razorpay_subscription_status text,
  grace_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  cancellation_requested_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now()
);
create table private.site_publishing_orders(
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id),
  owner_user_id uuid not null references auth.users(id),
  plan_id text not null,
  amount_minor integer not null,
  currency text not null,
  duration_days integer not null,
  receipt text not null unique,
  provider_order_id text unique,
  provider_payment_id text unique,
  status text not null,
  created_at timestamptz not null default now(),
  provider_order_created_at timestamptz,
  paid_at timestamptz
);

create table private.site_test_payment_orders(
  receipt text not null default 'test_receipt_001',
  created_at timestamptz not null default now(),
  provider_order_created_at timestamptz,
  id uuid primary key,
  project_id uuid not null references public.site_projects(id),
  owner_user_id uuid not null references auth.users(id),
  plan_id text not null,
  amount_minor integer not null,
  currency text not null,
  duration_days integer not null,
  provider_order_id text not null,
  provider_payment_id text not null,
  status text not null,
  verification_status text not null,
  paid_at timestamptz,
  checkout_verified_at timestamptz
);
create table private.site_test_payment_webhook_events(
  provider_event_id text primary key,
  order_id uuid not null references private.site_test_payment_orders(id),
  provider_payment_id text not null,
  processing_status text not null,
  processed_at timestamptz,
  verification_source text not null
);

