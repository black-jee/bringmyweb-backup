-- PROPOSAL ONLY — do not apply to Testing001 or Production.
-- Adds an owner-facing publish-RPC entitlement guard to the existing
-- Site Studio publish implementation.
-- Depends on the account-trial claim, first-publication trigger, and public
-- entitlement/expiry proposals. Existing applied migrations are not edited.
--
-- First publication with no billing row is allowed to reach the atomic
-- AFTER INSERT trial-claim trigger. Every later publish requires a current
-- trial, paid, or explicitly grandfathered entitlement. Expired/paused rows
-- fail closed before a new public version is written.

create or replace function private.publish_site_version_internal(
  p_site_draft_id uuid, p_expected_revision bigint
) returns table(
  project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz
)
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
  v_billing_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_billing_period_start timestamptz;
  v_billing_period_end timestamptz;
  v_grace_ends_at timestamptz;
  v_last_payment_at timestamptz;
  v_razorpay_subscription_id text;
  v_razorpay_order_id text;
  v_razorpay_payment_id text;
  v_has_publication boolean;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  select d.* into v_draft
  from public.site_drafts d
  where d.id = p_site_draft_id and d.owner_user_id = v_owner
  for update;

  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Draft ownership alone is insufficient: the draft row's project_id is a
  -- separate FK, so verify the parent project owner before publishing it.
  if not exists (
    select 1 from public.site_projects project
     where project.id = v_draft.project_id
       and project.owner_user_id = v_owner
  ) then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  -- Existing billing rows must carry a current entitlement before a paused or
  -- expired project can be republished. A project with no billing row is
  -- allowed only on its true first publication; the first-publication transition
  -- trigger then atomically claims the account's one free 24-hour trial.
  select b.billing_status, b.first_published_at, b.trial_ends_at,
         b.billing_period_start, b.billing_period_end, b.grace_ends_at,
         b.last_payment_at, b.razorpay_subscription_id,
         b.razorpay_order_id, b.razorpay_payment_id
    into v_billing_status, v_first_published_at, v_trial_ends_at,
         v_billing_period_start, v_billing_period_end, v_grace_ends_at,
         v_last_payment_at, v_razorpay_subscription_id,
         v_razorpay_order_id, v_razorpay_payment_id
    from public.site_billing_accounts b
   where b.project_id = v_draft.project_id
     and b.owner_user_id = v_owner
   for update;

  if found then
    if not (
      (v_billing_status = 'trialing'
        and v_first_published_at is not null
        and v_trial_ends_at is not null
        and v_trial_ends_at = v_first_published_at + interval '24 hours'
        and v_trial_ends_at > statement_timestamp())
      or (v_billing_status = 'active'
        and v_billing_period_start is not null
        and v_billing_period_end is not null
        and v_billing_period_end > v_billing_period_start
        and v_billing_period_end > statement_timestamp()
        and v_last_payment_at is not null
        and v_razorpay_subscription_id is null
        and v_razorpay_order_id is not null
        and v_razorpay_payment_id is not null)
      or (v_billing_status = 'grace'
        and v_grace_ends_at is not null
        and v_grace_ends_at > statement_timestamp()
        and v_billing_period_start is not null
        and v_billing_period_end is not null
        and v_billing_period_end > v_billing_period_start
        and v_last_payment_at is not null
        and v_razorpay_subscription_id is null
        and v_razorpay_order_id is not null
        and v_razorpay_payment_id is not null)
      or (v_billing_status = 'legacy_review'
        and exists (
          select 1 from public.site_publications existing_publication
           where existing_publication.project_id = v_draft.project_id
             and existing_publication.owner_user_id = v_owner
             and existing_publication.is_published = true
        ))
    ) then
      raise exception 'publishing_entitlement_required' using errcode = '55000';
    end if;
  else
    select exists (
      select 1 from public.site_publications existing_publication
       where existing_publication.project_id = v_draft.project_id
    ) into v_has_publication;
    if v_has_publication then
      raise exception 'publishing_entitlement_required' using errcode = '55000';
    end if;
  end if;

  select coalesce(max(v.version_number), 0) + 1
  into v_version_number
  from public.site_versions v
  where v.project_id = v_draft.project_id and v.owner_user_id = v_owner;

  insert into public.site_versions(
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  )
  values (
    v_draft.project_id, v_owner, v_version_number,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  )
  returning id into v_version_id;

  insert into public.site_publications as publication(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  )
  values (v_draft.project_id, v_version_id, v_owner, true, now(), now())
  on conflict on constraint site_publications_pkey
  do update set
    version_id = excluded.version_id,
    is_published = true,
    published_at = now(),
    updated_at = now()
  returning publication.published_at into v_published_at;

  update public.site_projects as project
  set status = 'published', updated_at = now()
  where project.id = v_draft.project_id and project.owner_user_id = v_owner;

  select project.slug into v_slug
  from public.site_projects as project
  where project.id = v_draft.project_id and project.owner_user_id = v_owner;

  return query
  select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$$;

comment on function private.publish_site_version_internal(uuid, bigint) is
  'Proposal: require a current trial/paid entitlement for republishing; first publication without a billing row is allowed only when no prior publication row exists and the account-level claim trigger can run; existing unpublished rows must pass the false-to-true transition trigger.';
