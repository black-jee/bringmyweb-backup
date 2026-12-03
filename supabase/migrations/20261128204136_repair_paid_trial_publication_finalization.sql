-- Repair paid Test Mode finalization for sites that are already published
-- on the account's 24-hour trial. Preserve the existing publication/version and
-- replace only a trial-only billing row with the verified one-time entitlement.
begin;

do $repair$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  v_definition := pg_get_functiondef(
    'public.complete_site_test_payment_order(text,text,integer,text)'::regprocedure
  );

  -- The first rollout execution may have been applied directly while validating
  -- the live function. Keep migration-ledger registration safely repeatable.
  if strpos(v_definition, 'v_already_published boolean := false;') > 0 then
    return;
  end if;

  v_old := $old$
  v_has_billing boolean := false;
$old$;
  v_new := $new$
  v_has_billing boolean := false;
  v_already_published boolean := false;
  v_entitlement_already_applied boolean := false;
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_declaration_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
    if found then
      return query select false, v_order.id, v_order.project_id, v_slug, v_published_at;
      return;
    end if;
$old$;
  v_new := $new$
    if found then
      -- A successful trial may already have published this exact site. Do not
      -- create a second version or rewrite its publication timestamp.
      v_already_published := true;
    end if;
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_existing_publication_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
    if v_has_billing and (
      v_existing_billing.billing_status <> 'active'
      or v_existing_billing.razorpay_order_id is distinct from v_order.provider_order_id
      or v_existing_billing.razorpay_payment_id is distinct from p_provider_payment_id
      or v_existing_billing.billing_period_end is null
      or v_existing_billing.billing_period_end <= statement_timestamp()
    ) then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
$old$;
  v_new := $new$
    if v_has_billing then
      if v_existing_billing.billing_status = 'active'
         and v_existing_billing.razorpay_order_id = v_order.provider_order_id
         and v_existing_billing.razorpay_payment_id = p_provider_payment_id then
        -- Replays are accepted only when every paid entitlement field is the
        -- exact value derived from the immutable order and original paid_at.
        if v_existing_billing.billing_plan_id is distinct from v_order.plan_id
           or v_existing_billing.amount_minor is distinct from v_order.amount_minor
           or v_existing_billing.currency is distinct from v_order.currency
           or v_existing_billing.billing_period_start is distinct from v_now
           or v_existing_billing.billing_period_end is distinct from
                v_now + make_interval(days => v_order.duration_days)
           or v_existing_billing.last_payment_at is distinct from v_now then
          raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
        end if;
        v_entitlement_already_applied := true;
      elsif v_existing_billing.billing_status = 'trialing'
         and v_existing_billing.first_published_at is not null
         and v_existing_billing.trial_ends_at =
               v_existing_billing.first_published_at + interval '24 hours'
         and v_existing_billing.billing_plan_id is null
         and v_existing_billing.razorpay_order_id is null
         and v_existing_billing.razorpay_payment_id is null
         and v_existing_billing.razorpay_subscription_id is null
         and v_existing_billing.razorpay_plan_id is null
         and v_existing_billing.billing_period_start is null
         and v_existing_billing.billing_period_end is null
         and v_existing_billing.last_payment_at is null then
        -- This is the account's original trial-only row. Preserve its trial
        -- timestamps; the UPDATE below converts it to the paid entitlement.
        null;
      else
        raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
      end if;
    end if;
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_trial_billing_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
  select d.* into v_draft
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id = d.package_id
     and r.package_version = d.package_version
     and r.schema_version = d.schema_version
   where d.project_id = v_order.project_id
     and d.owner_user_id = v_order.owner_user_id
   order by d.updated_at desc, d.id
   limit 1
   for update of d;
  if not found then
    raise exception 'test_payment_registered_draft_required' using errcode = '55000';
  end if;
$old$;
  v_new := $new$
  if not v_already_published then
    select d.* into v_draft
      from public.site_drafts d
      join public.site_package_releases r
        on r.package_id = d.package_id
       and r.package_version = d.package_version
       and r.schema_version = d.schema_version
     where d.project_id = v_order.project_id
       and d.owner_user_id = v_order.owner_user_id
     order by d.updated_at desc, d.id
     limit 1
     for update of d;
    if not found then
      raise exception 'test_payment_registered_draft_required' using errcode = '55000';
    end if;
  end if;
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_draft_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
  select coalesce(max(v.version_number), 0) + 1
    into v_version_number
    from public.site_versions v
   where v.project_id = v_order.project_id
     and v.owner_user_id = v_order.owner_user_id;

  insert into public.site_versions (
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  ) values (
    v_order.project_id, v_order.owner_user_id, v_version_number,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications as publication (
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (v_order.project_id,v_version_id,v_order.owner_user_id,true,v_now,v_now)
  on conflict on constraint site_publications_pkey
  do update set version_id=excluded.version_id,is_published=true,
                published_at=excluded.published_at,updated_at=excluded.updated_at;

  update public.site_projects
     set status = 'published', updated_at = v_now
   where id = v_order.project_id
     and owner_user_id = v_order.owner_user_id;
$old$;
  v_new := $new$
  if not v_already_published then
    select coalesce(max(v.version_number), 0) + 1
      into v_version_number
      from public.site_versions v
     where v.project_id = v_order.project_id
       and v.owner_user_id = v_order.owner_user_id;

    insert into public.site_versions (
      project_id, owner_user_id, version_number,
      package_id, package_version, schema_version, document
    ) values (
      v_order.project_id, v_order.owner_user_id, v_version_number,
      v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
    ) returning id into v_version_id;

    insert into public.site_publications as publication (
      project_id, version_id, owner_user_id, is_published, published_at, updated_at
    ) values (v_order.project_id,v_version_id,v_order.owner_user_id,true,v_now,v_now)
    on conflict on constraint site_publications_pkey
    do update set version_id=excluded.version_id,is_published=true,
                  published_at=excluded.published_at,updated_at=excluded.updated_at;

    update public.site_projects
       set status = 'published', updated_at = v_now
     where id = v_order.project_id
       and owner_user_id = v_order.owner_user_id;
  end if;
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_publication_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
         updated_at = v_now
   where id = v_order.id;
$old$;
  v_new := $new$
         updated_at = statement_timestamp()
   where id = v_order.id;
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_order_timestamp_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $old$
  return query select true, v_order.id, v_order.project_id, v_project.slug, v_now;
$old$;
  v_new := $new$
  return query select true, v_order.id, v_order.project_id, v_project.slug,
    coalesce(v_published_at, v_now);
$new$;
  if strpos(v_definition, v_old) = 0 then
    raise exception 'paid_finalizer_return_anchor_not_found';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  execute v_definition;
end
$repair$;

commit;
