begin;

-- Applied to Testing001 only after transactional syntax validation.
-- Separate from timestamped migrations. Defines a claim primitive only.
-- Does NOT replace the current first-publication trigger or grant public access.
-- Integrate only after legacy reconciliation; approved product scope is one selected site.

create table private.site_account_trial_claims (
  owner_user_id uuid primary key references auth.users(id) on delete restrict,
  -- Audit context only; this column is not an access policy.
  claimed_project_id uuid not null references public.site_projects(id) on delete restrict,
  claimed_at timestamptz not null,
  trial_ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint site_account_trial_claims_window_check
    check (trial_ends_at = claimed_at + interval '24 hours')
);

alter table private.site_account_trial_claims enable row level security;
revoke all on table private.site_account_trial_claims
  from public, anon, authenticated, service_role;

comment on table private.site_account_trial_claims is
  'One immutable 24-hour trial claim per owner account, bound to exactly one selected project.';

create or replace function private.claim_site_account_trial(p_project_id uuid)
returns table (
  claimed_project_id uuid,
  claimed_at timestamptz,
  trial_ends_at timestamptz,
  created_now boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_project_owner uuid;
  v_inserted integer := 0;
  v_claim private.site_account_trial_claims%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  select p.owner_user_id into v_project_owner
    from public.site_projects p where p.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Resolve an existing owner claim before checking current account
  -- eligibility or billing history. A retry for the original site is
  -- idempotent; another site must never inherit this site's trial.
  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if found then
    if v_claim.claimed_project_id is distinct from p_project_id then
      raise exception 'account_trial_already_claimed_for_another_site'
        using errcode = '55000';
    end if;
    return query select v_claim.claimed_project_id, v_claim.claimed_at,
                        v_claim.trial_ends_at, false;
    return;
  end if;

  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  -- No claim exists yet. Any existing billing row OR any other published
  -- project means this account has history that needs explicit reconciliation.
  -- Include legacy publications whose billing row is missing; otherwise an
  -- old account could claim a second site's free trial. Exclude this project
  -- because this primitive is called by the first-publication transition trigger.
  if exists (
    select 1 from public.site_billing_accounts b
     where b.owner_user_id = v_owner
  ) or exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
     where project.owner_user_id = v_owner
       and project.id <> p_project_id
  ) then
    raise exception 'account_trial_reconciliation_required' using errcode = '55000';
  end if;

  -- Owner PK is the serialization point. Concurrent project claims cannot
  -- create multiple rows; conflict losers read the winner's immutable claim.
  insert into private.site_account_trial_claims (
    owner_user_id, claimed_project_id, claimed_at, trial_ends_at
  )
  values (v_owner, p_project_id, now(), now() + interval '24 hours')
  on conflict (owner_user_id) do nothing;
  get diagnostics v_inserted = row_count;

  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'account_trial_claim_unavailable' using errcode = '55000';
  end if;
  -- Re-check after the unique-key insert: a concurrent request for a
  -- different project may have won the owner-key race while this call waited.
  if v_claim.claimed_project_id is distinct from p_project_id then
    raise exception 'account_trial_already_claimed_for_another_site'
      using errcode = '55000';
  end if;

  return query select v_claim.claimed_project_id, v_claim.claimed_at,
                      v_claim.trial_ends_at, (v_inserted = 1);
end;
$$;

-- Privileged integration primitive, not a client-callable RPC.
revoke all on function private.claim_site_account_trial(uuid)
  from public, anon, authenticated, service_role;

-- Owner-scoped status API for the Publish chooser. It exposes only the
-- requesting owner's current site's entitlement state; it never returns
-- another site's claim target or billing/provider references.
create or replace function public.get_my_site_publishing_entitlement(p_project_id uuid)
returns table (
  entitlement_status text,
  entitlement_type text,
  starts_at timestamptz,
  expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_project_owner uuid;
  v_project_status text;
  v_billing_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_grace_end timestamptz;
  v_last_payment_at timestamptz;
  v_subscription_id text;
  v_order_id text;
  v_payment_id text;
  v_claim private.site_account_trial_claims%rowtype;
  v_now timestamptz := statement_timestamp();
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  select project.owner_user_id, project.status
    into v_project_owner, v_project_status
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select billing.billing_status, billing.first_published_at,
         billing.trial_ends_at, billing.billing_period_start,
         billing.billing_period_end, billing.grace_ends_at,
         billing.last_payment_at, billing.razorpay_subscription_id,
         billing.razorpay_order_id, billing.razorpay_payment_id
    into v_billing_status, v_first_published_at, v_trial_ends_at,
         v_period_start, v_period_end, v_grace_end, v_last_payment_at,
         v_subscription_id, v_order_id, v_payment_id
    from public.site_billing_accounts billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_owner;

  if found then
    if v_billing_status = 'trialing' then
      if v_first_published_at is null
         or v_trial_ends_at is null
         or v_trial_ends_at <> v_first_published_at + interval '24 hours' then
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      elsif v_trial_ends_at > v_now then
        return query select 'active'::text, 'trial'::text, v_first_published_at, v_trial_ends_at;
      else
        return query select 'expired'::text, 'trial'::text, v_first_published_at, v_trial_ends_at;
      end if;
      return;
    elsif v_billing_status = 'active' then
      if v_last_payment_at is null
         or v_period_start is null
         or v_period_end is null
         or v_period_end <= v_period_start
         or v_subscription_id is not null
         or v_order_id is null
         or v_payment_id is null then
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      elsif v_period_end > v_now then
        return query select 'active'::text, 'paid'::text, v_period_start, v_period_end;
      else
        return query select 'expired'::text, 'paid'::text, v_period_start, v_period_end;
      end if;
      return;
    elsif v_billing_status = 'grace' then
      if v_last_payment_at is null
         or v_period_start is null
         or v_period_end is null
         or v_period_end <= v_period_start
         or v_subscription_id is not null
         or v_order_id is null
         or v_payment_id is null
         or v_grace_end is null then
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      elsif v_grace_end > v_now then
        return query select 'active'::text, 'grace'::text, v_period_start, v_grace_end;
      else
        return query select 'expired'::text, 'grace'::text, v_period_start, v_grace_end;
      end if;
      return;
    elsif v_billing_status = 'paused' then
      if v_last_payment_at is not null
         and v_period_start is not null
         and v_period_end is not null
         and v_period_end > v_period_start
         and v_subscription_id is null
         and v_order_id is not null
         and v_payment_id is not null
         and v_period_end <= v_now then
        return query select 'expired'::text, 'paid'::text, v_period_start, v_period_end;
      elsif v_last_payment_at is null
         and v_first_published_at is not null
         and v_trial_ends_at is not null
         and v_trial_ends_at = v_first_published_at + interval '24 hours'
         and v_trial_ends_at <= v_now then
        return query select 'expired'::text, 'trial'::text, v_first_published_at, v_trial_ends_at;
      else
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      end if;
      return;
    elsif v_billing_status in ('cancelled', 'completed')
       and v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_period_end <= v_now then
      return query select 'expired'::text, 'paid'::text, v_period_start, v_period_end;
      return;
    else
      -- legacy_review, authorization_required, malformed active rows and
      -- unknown states never imply trial eligibility or public access.
      return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      return;
    end if;
  end if;

  select claim.* into v_claim
    from private.site_account_trial_claims claim
   where claim.owner_user_id = v_owner;
  if found then
    if v_claim.claimed_project_id is distinct from p_project_id then
      return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
    elsif v_claim.trial_ends_at > v_now then
      return query select 'active'::text, 'trial'::text, v_claim.claimed_at, v_claim.trial_ends_at;
    else
      return query select 'expired'::text, 'trial'::text, v_claim.claimed_at, v_claim.trial_ends_at;
    end if;
    return;
  end if;

  -- Existing billing history, an earlier publication pointer, or an inactive
  -- account requires reconciliation. Only a genuinely new draft is eligible.
  if exists (
    select 1 from public.site_billing_accounts billing
     where billing.owner_user_id = v_owner
  ) or exists (
    select 1 from public.site_publications publication
     where publication.project_id = p_project_id
  ) or exists (
    select 1
      from public.site_projects other_project
      join public.site_publications other_publication
        on other_publication.project_id = other_project.id
     where other_project.owner_user_id = v_owner
       and other_project.id <> p_project_id
  ) or v_project_status is distinct from 'draft'
     or not coalesce((select private.is_active_account()), false) then
    return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  return query select 'eligible'::text, 'trial'::text, null::timestamptz, null::timestamptz;
end;
$$;

revoke all on function public.get_my_site_publishing_entitlement(uuid) from public, anon;
grant execute on function public.get_my_site_publishing_entitlement(uuid) to authenticated;

comment on function public.get_my_site_publishing_entitlement(uuid) is
  'Owner-scoped, read-only status for the current Site Studio project. Does not activate or extend a trial.';

commit;
