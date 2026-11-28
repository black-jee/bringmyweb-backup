-- Immutable agreement audit foundation. No customer-facing acceptance flow is enabled by this migration.
-- The only intended writer is a future authenticated Edge Function that verifies the
-- signed-in owner, adult authorized-representative confirmation, and approved terms.
create table private.site_billing_agreements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete restrict,
  owner_user_id uuid not null,
  agreement_version text not null
    check (agreement_version ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'),
  agreement_sha256 text not null
    check (agreement_sha256 ~ '^[0-9a-f]{64}$'),
  pricing_version text not null
    check (pricing_version ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'),
  amount_minor integer not null check (amount_minor = 30000),
  currency text not null check (currency = 'INR'),
  tax_treatment text not null check (tax_treatment in ('inclusive', 'exclusive')),
  representative_role text not null
    check (representative_role = 'adult_authorized_business_representative'),
  representative_confirmation boolean not null
    check (representative_confirmation is true),
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint site_billing_agreement_unique_version
    unique (project_id, owner_user_id, agreement_version, agreement_sha256)
);

alter table private.site_billing_agreements enable row level security;
revoke all on table private.site_billing_agreements
  from public, anon, authenticated, service_role;

comment on table private.site_billing_agreements is
  'Append-only, private audit snapshots for future billing terms acceptance. No client read/write access; no acceptance UI or checkout is enabled by this migration.';

create or replace function public.record_site_billing_agreement(
  p_project_id uuid,
  p_owner_user_id uuid,
  p_agreement_version text,
  p_agreement_sha256 text,
  p_representative_confirmation boolean
)
returns table (
  agreement_id uuid,
  accepted_at timestamptz,
  duplicate boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_owner uuid;
  v_billing public.site_billing_accounts%rowtype;
  v_agreement_id uuid;
  v_accepted_at timestamptz;
  v_duplicate boolean := false;
begin
  if p_project_id is null
     or p_owner_user_id is null
     or p_agreement_version is null
     or p_agreement_version !~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'
     or p_agreement_sha256 is null
     or p_agreement_sha256 !~ '^[0-9a-f]{64}$'
     or p_representative_confirmation is distinct from true then
    raise exception 'invalid_billing_agreement_acceptance'
      using errcode = '22023';
  end if;

  select p.owner_user_id into v_project_owner
  from public.site_projects p
  where p.id = p_project_id;

  if not found or v_project_owner is distinct from p_owner_user_id then
    raise exception 'billing_agreement_site_owner_mismatch'
      using errcode = '42501';
  end if;

  select b.* into v_billing
  from public.site_billing_accounts b
  where b.project_id = p_project_id
    and b.owner_user_id = p_owner_user_id
  for update;

  if not found then
    raise exception 'billing_agreement_account_not_found'
      using errcode = 'P0002';
  end if;

  if v_billing.billing_status not in ('trialing', 'authorization_required', 'authorized')
     or v_billing.razorpay_subscription_id is not null then
    raise exception 'billing_agreement_status_not_eligible'
      using errcode = '23514';
  end if;

  if v_billing.tax_treatment not in ('inclusive', 'exclusive') then
    raise exception 'billing_agreement_tax_unconfirmed'
      using errcode = '23514';
  end if;

  insert into private.site_billing_agreements as agreement (
    project_id,
    owner_user_id,
    agreement_version,
    agreement_sha256,
    pricing_version,
    amount_minor,
    currency,
    tax_treatment,
    representative_role,
    representative_confirmation
  )
  values (
    p_project_id,
    p_owner_user_id,
    p_agreement_version,
    p_agreement_sha256,
    v_billing.pricing_version,
    v_billing.amount_minor,
    v_billing.currency,
    v_billing.tax_treatment,
    'adult_authorized_business_representative',
    true
  )
  on conflict (project_id, owner_user_id, agreement_version, agreement_sha256)
  do nothing
  returning agreement.id, agreement.accepted_at
  into v_agreement_id, v_accepted_at;

  if v_agreement_id is null then
    v_duplicate := true;
    select a.id, a.accepted_at
      into v_agreement_id, v_accepted_at
    from private.site_billing_agreements a
    where a.project_id = p_project_id
      and a.owner_user_id = p_owner_user_id
      and a.agreement_version = p_agreement_version
      and a.agreement_sha256 = p_agreement_sha256;
  end if;

  return query select v_agreement_id, v_accepted_at, v_duplicate;
end;
$$;

revoke all on function public.record_site_billing_agreement(uuid, uuid, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.record_site_billing_agreement(uuid, uuid, text, text, boolean)
  to service_role;

comment on function public.record_site_billing_agreement(uuid, uuid, text, text, boolean) is
  'Service-role-only immutable agreement snapshot writer. Caller must independently authenticate the user, verify website ownership, confirm an adult authorized representative and approved terms, and never expose this RPC to the browser.';
