-- REVIEW ONLY. Testing001 standalone republish module rollback. Forward blob 14a2077054f2de806bd1743c7f5569bec7d1f5f4.
-- Restore original publication definitions only; do not modify billing records or close orders.
begin;
set local lock_timeout='3s';
do $check$ begin
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('private.publish_site_version_internal(uuid,bigint)') and p.prosrc=$expected$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_project_id uuid;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  -- is_active_account_for_write takes the same per-user advisory lock as
  -- account-deletion preparation. Then take the project lock before rows.
  -- Read the project association first without a row lock, serialize, then
  -- lock and revalidate the draft before using it.
  select d.project_id into v_project_id
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select d.* into v_draft
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner
   for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner and (b.project_id,b.package_id) is distinct from (v_draft.project_id,v_draft.package_id)) and not private.finance_v2_verified_paid_republish(v_owner,v_draft.project_id,v_draft.package_id,clock_timestamp()) then
    raise exception 'access_account_already_bound' using errcode='55000';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  -- The project lock above serializes verified refunds with this check.
  if private.commercial_test_full_refund_read_hold(v_owner,v_project_id,clock_timestamp())
    and not private.commercial_test_has_access_pass(v_owner,v_project_id,v_draft.package_id,clock_timestamp())
    and not exists(select 1 from private.commercial_test_access_claims c
      where c.account_id=v_owner and c.project_id=v_project_id and c.package_id=v_draft.package_id
      and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled)
      and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
      and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)) then
    raise exception 'commercial_full_refund_publishing_restricted' using errcode='55000';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  if not private.site_legal_action_allowed(v_owner,v_project_id,p_site_draft_id,p_expected_revision) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into public.site_versions(
    project_id, owner_user_id, version_number, package_id,
    package_version, schema_version, document
  ) values (
    v_draft.project_id, v_owner, v_version_number, v_draft.package_id,
    v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (
    v_draft.project_id, v_version_id, v_owner, true, now(), now()
  )
  on conflict on constraint site_publications_pkey do update
    set version_id = excluded.version_id,
        is_published = true,
        published_at = now(),
        updated_at = now()
  returning public.site_publications.published_at into v_published_at;

  update public.site_projects
     set status = 'published', updated_at = now()
   where id = v_draft.project_id and owner_user_id = v_owner;

  select p.slug into v_slug
    from public.site_projects p
   where p.id = v_draft.project_id and p.owner_user_id = v_owner;

  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$expected$) then raise exception 'republish_rollback_source_drift';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('private.create_site_billing_trial_on_first_publication()') and p.prosrc=$expected$
declare
  v_claim record;
  v_pass uuid;
  v_package text;
  v_existing_status text;
  v_existing_first_published_at timestamptz;
  v_existing_trial_ends_at timestamptz;
  v_existing_period_start timestamptz;
  v_existing_period_end timestamptz;
  v_existing_grace_ends_at timestamptz;
  v_existing_last_payment_at timestamptz;
  v_existing_subscription_id text;
  v_existing_order_id text;
  v_existing_payment_id text;
  v_existing_owner uuid;
  v_result_owner uuid;
  v_result_status text;
  v_result_first_published_at timestamptz;
  v_result_trial_ends_at timestamptz;
  v_result_period_start timestamptz;
  v_result_period_end timestamptz;
  v_result_grace_ends_at timestamptz;
  v_result_last_payment_at timestamptz;
  v_result_subscription_id text;
  v_result_order_id text;
  v_result_payment_id text;
  v_is_service_role boolean := coalesce(auth.jwt()->>'role', '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if (not v_is_service_role and new.owner_user_id is distinct from auth.uid())
       or not exists (
         select 1 from public.site_projects project
          where project.id = new.project_id
            and project.owner_user_id = new.owner_user_id
       ) or not exists (
         select 1 from public.site_versions version
          where version.id = new.version_id
            and version.project_id = new.project_id
            and version.owner_user_id = new.owner_user_id
       ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE'
        and (
          new.project_id is distinct from old.project_id
          or new.owner_user_id is distinct from old.owner_user_id
        ) then
    raise exception 'site_publication_identity_immutable'
      using errcode = '23514';
  elsif new.is_published is true then
    if not exists (
      select 1 from public.site_projects project
       where project.id = new.project_id
         and project.owner_user_id = new.owner_user_id
    ) or not exists (
      select 1 from public.site_versions version
       where version.id = new.version_id
         and version.project_id = new.project_id
         and version.owner_user_id = new.owner_user_id
    ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
    if not v_is_service_role and new.owner_user_id is distinct from auth.uid() then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  end if;

  if new.is_published is true then
    -- Trusted payment finalizers keep their existing paid proof path.
    if not v_is_service_role and new.owner_user_id=auth.uid() then
      select v.package_id into strict v_package from public.site_versions v where v.id=new.version_id and v.project_id=new.project_id and v.owner_user_id=new.owner_user_id;
      if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.owner_user_id and (b.project_id,b.package_id) is distinct from (new.project_id,v_package)) and not private.finance_v2_verified_paid_republish(new.owner_user_id,new.project_id,v_package,clock_timestamp()) then
        raise exception 'access_account_already_bound' using errcode='55000';
      end if;
      if private.commercial_test_has_access_pass(new.owner_user_id,new.project_id,v_package,clock_timestamp()) then return new;end if;
      if exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
        select c.pass_id into v_pass from private.commercial_test_access_claims c
        where c.account_id=new.owner_user_id and c.project_id=new.project_id and c.package_id=v_package
        and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
        and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
        order by c.claimed_at desc,c.pass_id limit 1;
        if v_pass is not null then
          perform private.commercial_test_require_access_release();
          perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,null);
          if not exists(select 1 from public.site_versions v join public.site_drafts d on d.project_id=v.project_id and d.owner_user_id=v.owner_user_id
            where v.id=new.version_id and (v.package_id,v.package_version,v.schema_version,v.document)=(d.package_id,d.package_version,d.schema_version,d.document)
            and private.site_legal_action_allowed(d.owner_user_id,d.project_id,d.id,d.revision))
          then raise exception 'access_publication_not_verified';end if;
          perform private.commercial_test_activate_access_pass(v_pass,new.version_id);
          return new;
        end if;
      end if;
    end if;
    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id,
           b.razorpay_order_id, b.razorpay_payment_id
      into v_existing_owner, v_existing_status, v_existing_first_published_at,
           v_existing_trial_ends_at, v_existing_period_start, v_existing_period_end,
           v_existing_grace_ends_at, v_existing_last_payment_at, v_existing_subscription_id,
           v_existing_order_id, v_existing_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if found then
      if v_existing_owner is distinct from new.owner_user_id then
        raise exception 'site_operation_not_authorized' using errcode = '42501';
      end if;
      if tg_op = 'UPDATE' and v_existing_status = 'trialing' then
        select c.claimed_project_id, c.claimed_at, c.trial_ends_at
          into v_claim
          from private.site_account_trial_claims c
         where c.owner_user_id = new.owner_user_id
         for update;
        if found
           and v_claim.claimed_project_id = new.project_id
           and v_claim.claimed_at = v_existing_first_published_at
           and v_claim.trial_ends_at = v_existing_trial_ends_at
           and v_claim.trial_ends_at = v_claim.claimed_at + interval '24 hours'
           and v_claim.trial_ends_at > statement_timestamp() then
          return new;
        end if;
        raise exception 'account_trial_reconciliation_required'
          using errcode = '55000';
      end if;

      if (
        v_existing_status = 'active'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_period_end > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) or (
        v_existing_status = 'grace'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_grace_ends_at is not null
        and v_existing_grace_ends_at > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) then
        return new;
      end if;
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    if tg_op = 'UPDATE' and old.is_published is true then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    -- A trusted Test Mode payment finalizer publishes only after a captured
    -- payment is independently verified and durably recorded. Its service-role
    -- JWT has no auth.uid(); skip the interactive free-trial claim only when
    -- an exact owner/project/plan payment-evidence row is already present.
    if v_is_service_role and exists (
      select 1
        from private.site_test_payment_orders paid_order
        join private.site_test_payment_webhook_events payment_event
          on payment_event.order_id = paid_order.id
       where paid_order.project_id = new.project_id
         and paid_order.owner_user_id = new.owner_user_id
         and paid_order.status = 'created'
         and paid_order.verification_status = 'pending'
         and paid_order.provider_order_id is not null
         and paid_order.currency = 'INR'
         and (
           (paid_order.plan_id = 'publish_1_month' and paid_order.amount_minor = 30000 and paid_order.duration_days = 30)
           or (paid_order.plan_id = 'publish_3_months' and paid_order.amount_minor = 70000 and paid_order.duration_days = 90)
           or (paid_order.plan_id = 'publish_6_months' and paid_order.amount_minor = 120000 and paid_order.duration_days = 180)
         )
         and payment_event.provider_payment_id is not null
         and payment_event.processing_status = 'received'
         and payment_event.verification_source in ('webhook', 'checkout_api', 'reconciliation_api')
    ) then
      return new;
    end if;

    select c.claimed_project_id, c.claimed_at, c.trial_ends_at
      into v_claim
      from private.claim_site_account_trial(new.project_id) c;

    if not found
       or v_claim.claimed_project_id is distinct from new.project_id
       or v_claim.claimed_at is null
       or v_claim.trial_ends_at is null then
      raise exception 'account_trial_claim_unavailable' using errcode = '55000';
    end if;
    if v_claim.trial_ends_at <= statement_timestamp() then
      raise exception 'publishing_entitlement_expired' using errcode = '55000';
    end if;

    insert into public.site_billing_accounts (
      project_id, owner_user_id, billing_status, first_published_at, trial_ends_at
    ) values (
      new.project_id, new.owner_user_id, 'trialing', v_claim.claimed_at, v_claim.trial_ends_at
    )
    on conflict (project_id) do nothing;

    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id, b.razorpay_order_id,
           b.razorpay_payment_id
      into v_result_owner, v_result_status, v_result_first_published_at,
           v_result_trial_ends_at, v_result_period_start, v_result_period_end,
           v_result_grace_ends_at, v_result_last_payment_at, v_result_subscription_id,
           v_result_order_id, v_result_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if not found
       or v_result_owner is distinct from new.owner_user_id then
      raise exception 'site_billing_entitlement_unavailable'
        using errcode = '55000';
    end if;

    if not coalesce((
      (
        v_result_status = 'trialing'
        and v_result_first_published_at = v_claim.claimed_at
        and v_result_trial_ends_at = v_claim.trial_ends_at
        and v_result_trial_ends_at = v_result_first_published_at + interval '24 hours'
        and v_result_trial_ends_at > statement_timestamp()
      )
      or (
        v_result_status = 'active'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_period_end > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
      or (
        v_result_status = 'grace'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_grace_ends_at is not null
        and v_result_grace_ends_at > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
    ), false) then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;
  end if;

  return new;
end;
$expected$) then raise exception 'republish_rollback_source_drift';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('private.finance_v2_verified_paid_republish(uuid,uuid,text,timestamptz)') and p.prosrc=$expected$
 select exists(select 1 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id
 where b.project_id=p_project and b.owner_user_id=p_owner and v.package_id=p_package
 and p.status in ('draft','published') and b.pricing_version='bmw-finance-v2-test' and b.billing_status='active'
 and b.cancelled_at is null and b.billing_period_end>p_at
 and private.finance_v2_has_verified_capture(p_project,p_owner,p_at)
 and not private.commercial_test_full_refund_read_hold(p_owner,p_project,p_at)
 -- Only the new binding exception is restricted by Finance V2 review evidence.
 -- A different website's review must not remove this website's proven access.
 and not exists(select 1 from private.finance_v2_orders o
   where o.account_id=p_owner and o.project_id=p_project
   and (exists(select 1 from private.finance_v2_payment_review r where r.order_id=o.id and r.review_required)
     or exists(select 1 from private.finance_v2_provider_review_observations r where r.order_id=o.id)
     or exists(select 1 from private.finance_v2_pending_disputes r where r.order_id=o.id)))
 and private.site_legal_public_access_allowed(p_project))
$expected$) then raise exception 'republish_rollback_source_drift';end if;
end $check$;
CREATE OR REPLACE FUNCTION private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_project_id uuid;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  -- is_active_account_for_write takes the same per-user advisory lock as
  -- account-deletion preparation. Then take the project lock before rows.
  -- Read the project association first without a row lock, serialize, then
  -- lock and revalidate the draft before using it.
  select d.project_id into v_project_id
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select d.* into v_draft
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner
   for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner and (b.project_id,b.package_id) is distinct from (v_draft.project_id,v_draft.package_id)) then
    raise exception 'access_account_already_bound' using errcode='55000';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  -- The project lock above serializes verified refunds with this check.
  if private.commercial_test_full_refund_read_hold(v_owner,v_project_id,clock_timestamp())
    and not private.commercial_test_has_access_pass(v_owner,v_project_id,v_draft.package_id,clock_timestamp())
    and not exists(select 1 from private.commercial_test_access_claims c
      where c.account_id=v_owner and c.project_id=v_project_id and c.package_id=v_draft.package_id
      and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled)
      and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
      and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)) then
    raise exception 'commercial_full_refund_publishing_restricted' using errcode='55000';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  if not private.site_legal_action_allowed(v_owner,v_project_id,p_site_draft_id,p_expected_revision) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into public.site_versions(
    project_id, owner_user_id, version_number, package_id,
    package_version, schema_version, document
  ) values (
    v_draft.project_id, v_owner, v_version_number, v_draft.package_id,
    v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (
    v_draft.project_id, v_version_id, v_owner, true, now(), now()
  )
  on conflict on constraint site_publications_pkey do update
    set version_id = excluded.version_id,
        is_published = true,
        published_at = now(),
        updated_at = now()
  returning public.site_publications.published_at into v_published_at;

  update public.site_projects
     set status = 'published', updated_at = now()
   where id = v_draft.project_id and owner_user_id = v_owner;

  select p.slug into v_slug
    from public.site_projects p
   where p.id = v_draft.project_id and p.owner_user_id = v_owner;

  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$function$;

CREATE OR REPLACE FUNCTION private.create_site_billing_trial_on_first_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_claim record;
  v_pass uuid;
  v_package text;
  v_existing_status text;
  v_existing_first_published_at timestamptz;
  v_existing_trial_ends_at timestamptz;
  v_existing_period_start timestamptz;
  v_existing_period_end timestamptz;
  v_existing_grace_ends_at timestamptz;
  v_existing_last_payment_at timestamptz;
  v_existing_subscription_id text;
  v_existing_order_id text;
  v_existing_payment_id text;
  v_existing_owner uuid;
  v_result_owner uuid;
  v_result_status text;
  v_result_first_published_at timestamptz;
  v_result_trial_ends_at timestamptz;
  v_result_period_start timestamptz;
  v_result_period_end timestamptz;
  v_result_grace_ends_at timestamptz;
  v_result_last_payment_at timestamptz;
  v_result_subscription_id text;
  v_result_order_id text;
  v_result_payment_id text;
  v_is_service_role boolean := coalesce(auth.jwt()->>'role', '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if (not v_is_service_role and new.owner_user_id is distinct from auth.uid())
       or not exists (
         select 1 from public.site_projects project
          where project.id = new.project_id
            and project.owner_user_id = new.owner_user_id
       ) or not exists (
         select 1 from public.site_versions version
          where version.id = new.version_id
            and version.project_id = new.project_id
            and version.owner_user_id = new.owner_user_id
       ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE'
        and (
          new.project_id is distinct from old.project_id
          or new.owner_user_id is distinct from old.owner_user_id
        ) then
    raise exception 'site_publication_identity_immutable'
      using errcode = '23514';
  elsif new.is_published is true then
    if not exists (
      select 1 from public.site_projects project
       where project.id = new.project_id
         and project.owner_user_id = new.owner_user_id
    ) or not exists (
      select 1 from public.site_versions version
       where version.id = new.version_id
         and version.project_id = new.project_id
         and version.owner_user_id = new.owner_user_id
    ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
    if not v_is_service_role and new.owner_user_id is distinct from auth.uid() then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  end if;

  if new.is_published is true then
    -- Trusted payment finalizers keep their existing paid proof path.
    if not v_is_service_role and new.owner_user_id=auth.uid() then
      select v.package_id into strict v_package from public.site_versions v where v.id=new.version_id and v.project_id=new.project_id and v.owner_user_id=new.owner_user_id;
      if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.owner_user_id and (b.project_id,b.package_id) is distinct from (new.project_id,v_package)) then
        raise exception 'access_account_already_bound' using errcode='55000';
      end if;
      if private.commercial_test_has_access_pass(new.owner_user_id,new.project_id,v_package,clock_timestamp()) then return new;end if;
      if exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
        select c.pass_id into v_pass from private.commercial_test_access_claims c
        where c.account_id=new.owner_user_id and c.project_id=new.project_id and c.package_id=v_package
        and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
        and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
        order by c.claimed_at desc,c.pass_id limit 1;
        if v_pass is not null then
          perform private.commercial_test_require_access_release();
          perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,null);
          if not exists(select 1 from public.site_versions v join public.site_drafts d on d.project_id=v.project_id and d.owner_user_id=v.owner_user_id
            where v.id=new.version_id and (v.package_id,v.package_version,v.schema_version,v.document)=(d.package_id,d.package_version,d.schema_version,d.document)
            and private.site_legal_action_allowed(d.owner_user_id,d.project_id,d.id,d.revision))
          then raise exception 'access_publication_not_verified';end if;
          perform private.commercial_test_activate_access_pass(v_pass,new.version_id);
          return new;
        end if;
      end if;
    end if;
    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id,
           b.razorpay_order_id, b.razorpay_payment_id
      into v_existing_owner, v_existing_status, v_existing_first_published_at,
           v_existing_trial_ends_at, v_existing_period_start, v_existing_period_end,
           v_existing_grace_ends_at, v_existing_last_payment_at, v_existing_subscription_id,
           v_existing_order_id, v_existing_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if found then
      if v_existing_owner is distinct from new.owner_user_id then
        raise exception 'site_operation_not_authorized' using errcode = '42501';
      end if;
      if tg_op = 'UPDATE' and v_existing_status = 'trialing' then
        select c.claimed_project_id, c.claimed_at, c.trial_ends_at
          into v_claim
          from private.site_account_trial_claims c
         where c.owner_user_id = new.owner_user_id
         for update;
        if found
           and v_claim.claimed_project_id = new.project_id
           and v_claim.claimed_at = v_existing_first_published_at
           and v_claim.trial_ends_at = v_existing_trial_ends_at
           and v_claim.trial_ends_at = v_claim.claimed_at + interval '24 hours'
           and v_claim.trial_ends_at > statement_timestamp() then
          return new;
        end if;
        raise exception 'account_trial_reconciliation_required'
          using errcode = '55000';
      end if;

      if (
        v_existing_status = 'active'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_period_end > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) or (
        v_existing_status = 'grace'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_grace_ends_at is not null
        and v_existing_grace_ends_at > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) then
        return new;
      end if;
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    if tg_op = 'UPDATE' and old.is_published is true then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    -- A trusted Test Mode payment finalizer publishes only after a captured
    -- payment is independently verified and durably recorded. Its service-role
    -- JWT has no auth.uid(); skip the interactive free-trial claim only when
    -- an exact owner/project/plan payment-evidence row is already present.
    if v_is_service_role and exists (
      select 1
        from private.site_test_payment_orders paid_order
        join private.site_test_payment_webhook_events payment_event
          on payment_event.order_id = paid_order.id
       where paid_order.project_id = new.project_id
         and paid_order.owner_user_id = new.owner_user_id
         and paid_order.status = 'created'
         and paid_order.verification_status = 'pending'
         and paid_order.provider_order_id is not null
         and paid_order.currency = 'INR'
         and (
           (paid_order.plan_id = 'publish_1_month' and paid_order.amount_minor = 30000 and paid_order.duration_days = 30)
           or (paid_order.plan_id = 'publish_3_months' and paid_order.amount_minor = 70000 and paid_order.duration_days = 90)
           or (paid_order.plan_id = 'publish_6_months' and paid_order.amount_minor = 120000 and paid_order.duration_days = 180)
         )
         and payment_event.provider_payment_id is not null
         and payment_event.processing_status = 'received'
         and payment_event.verification_source in ('webhook', 'checkout_api', 'reconciliation_api')
    ) then
      return new;
    end if;

    select c.claimed_project_id, c.claimed_at, c.trial_ends_at
      into v_claim
      from private.claim_site_account_trial(new.project_id) c;

    if not found
       or v_claim.claimed_project_id is distinct from new.project_id
       or v_claim.claimed_at is null
       or v_claim.trial_ends_at is null then
      raise exception 'account_trial_claim_unavailable' using errcode = '55000';
    end if;
    if v_claim.trial_ends_at <= statement_timestamp() then
      raise exception 'publishing_entitlement_expired' using errcode = '55000';
    end if;

    insert into public.site_billing_accounts (
      project_id, owner_user_id, billing_status, first_published_at, trial_ends_at
    ) values (
      new.project_id, new.owner_user_id, 'trialing', v_claim.claimed_at, v_claim.trial_ends_at
    )
    on conflict (project_id) do nothing;

    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id, b.razorpay_order_id,
           b.razorpay_payment_id
      into v_result_owner, v_result_status, v_result_first_published_at,
           v_result_trial_ends_at, v_result_period_start, v_result_period_end,
           v_result_grace_ends_at, v_result_last_payment_at, v_result_subscription_id,
           v_result_order_id, v_result_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if not found
       or v_result_owner is distinct from new.owner_user_id then
      raise exception 'site_billing_entitlement_unavailable'
        using errcode = '55000';
    end if;

    if not coalesce((
      (
        v_result_status = 'trialing'
        and v_result_first_published_at = v_claim.claimed_at
        and v_result_trial_ends_at = v_claim.trial_ends_at
        and v_result_trial_ends_at = v_result_first_published_at + interval '24 hours'
        and v_result_trial_ends_at > statement_timestamp()
      )
      or (
        v_result_status = 'active'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_period_end > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
      or (
        v_result_status = 'grace'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_grace_ends_at is not null
        and v_result_grace_ends_at > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
    ), false) then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;
  end if;

  return new;
end;
$function$;
drop function private.finance_v2_verified_paid_republish(uuid,uuid,text,timestamptz) restrict;
do $verify$ begin
 if md5(pg_get_functiondef(to_regprocedure('private.publish_site_version_internal(uuid,bigint)'))) is distinct from '0dc44d28ce383a9509ed00210dce881c' then raise exception 'republish_rollback_mismatch';end if;
 if md5(pg_get_functiondef(to_regprocedure('private.create_site_billing_trial_on_first_publication()'))) is distinct from '71df52c9f6ede4bc170ae5abea8404cc' then raise exception 'republish_rollback_mismatch';end if;
end $verify$;
commit;
