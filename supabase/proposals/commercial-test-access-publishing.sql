-- Testing001-only complimentary publication integration. Install after all commercial proposals.
-- Existing grants remain valid if the new-activation release switch is closed.
-- BEGIN INSTALLED DEFINITION GUARD
do $$ begin
 if md5(pg_get_functiondef('private.claim_site_account_trial(uuid)'::regprocedure)) is distinct from 'c3b2c6b74e5903a8daeb95bd7ecbfdc8' then raise exception 'access_baseline_changed_claim_site_account_trial';end if;
 if md5(pg_get_functiondef('private.create_site_billing_trial_on_first_publication()'::regprocedure)) is distinct from 'cf0ff5afb039eb35f8be1697c0caee7a' then raise exception 'access_baseline_changed_create_site_billing_trial_on_first_publication';end if;
 if md5(pg_get_functiondef('private.publish_site_version_internal(uuid,bigint)'::regprocedure)) is distinct from '1917832cc93632f504ac2944693c3aac' then raise exception 'access_baseline_changed_publish_site_version_internal';end if;
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure)) is distinct from '388008137ecdbd3dda861d4ca559d6e4' then raise exception 'access_baseline_changed_site_project_has_preview_entitlement';end if;
 if md5(pg_get_functiondef('private.test_checkout_state(uuid,uuid,timestamptz)'::regprocedure)) is distinct from '876ad22d26222a1cab5d3eab7eb826b4' then raise exception 'access_baseline_changed_test_checkout_state';end if;
 if md5(pg_get_functiondef('public.expire_site_publication_entitlements(timestamptz,integer)'::regprocedure)) is distinct from '2c8525a1b59dad7a45066fdc06f65cff' then raise exception 'access_baseline_changed_expire_site_publication_entitlements';end if;
 if md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure)) is distinct from 'e139f804542947fd0fb1e6545b504cd2' then raise exception 'access_baseline_changed_site_project_has_public_entitlement';end if;
end $$;
-- END INSTALLED DEFINITION GUARD
create table private.commercial_test_access_publish_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_access_publish_release values(true,false);
alter table private.commercial_test_access_publish_release enable row level security;
revoke all on private.commercial_test_access_publish_release from public,anon,authenticated,service_role;
create function private.commercial_test_require_access_release()
returns void language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise exception 'access_publication_not_released' using errcode='55000';end if;
 perform 1 from private.commercial_test_access_publish_release where singleton and enabled for share;
 if not found then raise exception 'access_publication_not_released' using errcode='55000';end if;
end $$;
revoke all on function private.commercial_test_require_access_release() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_has_access_pass(p_account uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.commercial_test_access_claims c
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects s on s.id=c.project_id and s.owner_user_id=c.account_id
 join auth.users u on u.id=c.account_id
 where c.account_id=p_account and c.project_id=p_project and c.package_id=p_package
 and (u.banned_until is null or u.banned_until<=p_at) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=c.account_id)
 and t.starts_at<=p_at and t.expires_at>p_at
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id and r.revoked_at<=p_at))
$$;
-- Protect regular and Flex/exception order terms even if another route calls the conversion.
create function private.commercial_test_guard_access_bound_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.account_id and (b.project_id,b.package_id) is distinct from (new.project_id,new.package_id)) then raise exception 'access_account_already_bound';end if;
 return new;
end $$;
create trigger commercial_test_guard_access_bound_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_access_bound_terms();
revoke all on function private.commercial_test_guard_access_bound_terms() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
CREATE OR REPLACE FUNCTION private.claim_site_account_trial(p_project_id uuid)
 RETURNS TABLE(claimed_project_id uuid, claimed_at timestamp with time zone, trial_ends_at timestamp with time zone, created_now boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  -- Preserve the existing publishing release gate while moving the owner
  -- barrier ahead of every claim lookup/return path.
  if not coalesce((select private.site_preview_publishing_release_ready()), false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode = '42501';
  end if;

  -- This helper takes the per-owner advisory transaction lock before checking
  -- deletion/suspension state. Keep it before BOTH existing and new claim paths.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  select p.owner_user_id into v_project_owner
    from public.site_projects p
   where p.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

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

  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner) then
    raise exception 'account_trial_unavailable_after_access_pass' using errcode='55000';
  end if;
  if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
  or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid')) then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  -- Any existing billing row OR any other published project means this
  -- account has history that requires explicit reconciliation.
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
  if v_claim.claimed_project_id is distinct from p_project_id then
    raise exception 'account_trial_already_claimed_for_another_site'
      using errcode = '55000';
  end if;

  return query select v_claim.claimed_project_id, v_claim.claimed_at,
                      v_claim.trial_ends_at, (v_inserted = 1);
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
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and p.status='published') then return false;end if;
 -- A pass-associated project must never inherit the unenforced legacy public bypass.
 if exists(select 1 from private.commercial_test_access_bindings b where b.project_id=p_project_id) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
CREATE OR REPLACE FUNCTION public.expire_site_publication_entitlements(p_now timestamp with time zone DEFAULT statement_timestamp(), p_limit integer DEFAULT 500)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_candidate record;
  v_account_exists boolean;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_project public.site_projects%rowtype;
  v_has_publication boolean;
  v_should_expire boolean;
  v_paused integer := 0;
begin
  if p_now is null or p_limit is null or p_limit not between 1 and 2000 then
    raise exception 'invalid_expiry_batch' using errcode = '22023';
  end if;

  -- Candidate discovery is deliberately non-locking. Each project is then
  -- serialized with checkout, publication and finalization before row locks.
  for v_candidate in
    select billing.project_id, billing.owner_user_id
      from public.site_billing_accounts billing
      join auth.users account on account.id = billing.owner_user_id
     where not exists (
       select 1 from private.account_deletion_jobs deletion_job
        where deletion_job.user_id = billing.owner_user_id
     )
       and (
       (billing.billing_status = 'trialing'
        and billing.first_published_at is not null
        and billing.trial_ends_at = billing.first_published_at + interval '24 hours'
        and billing.trial_ends_at <= p_now)
       or (billing.billing_status in ('active', 'cancelled', 'completed')
           and billing.last_payment_at is not null
           and billing.billing_period_end is not null
           and billing.billing_period_end <= p_now)
       or (billing.billing_status = 'grace'
           and billing.last_payment_at is not null
           and billing.grace_ends_at is not null
           and billing.grace_ends_at <= p_now)
       or (billing.billing_status = 'paused'
           and exists (
             select 1
               from public.site_projects candidate_project
               left join public.site_publications candidate_publication
                 on candidate_publication.project_id = candidate_project.id
              where candidate_project.id = billing.project_id
                and (coalesce(candidate_publication.is_published, false) = true
                     or candidate_project.status <> 'draft')
           )
           and (
             (billing.grace_ends_at is not null and billing.grace_ends_at <= p_now)
             or (billing.billing_plan_id is null
                 and billing.razorpay_subscription_id is null
                 and billing.trial_ends_at is not null
                 and billing.trial_ends_at <= p_now)
             or ((billing.billing_plan_id is not null or billing.razorpay_subscription_id is not null)
                 and billing.billing_period_end is not null
                 and billing.billing_period_end <= p_now)
           ))
     )
       and not exists(select 1 from public.site_publications s join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id where s.project_id=billing.project_id and s.owner_user_id=billing.owner_user_id
         and private.commercial_test_has_access_pass(billing.owner_user_id,billing.project_id,v.package_id,clock_timestamp()))
     order by billing.owner_user_id, billing.project_id
     limit p_limit
  loop
    -- Account deletion takes the per-user advisory lock before creating
    -- its durable deletion job. Acquire that same lock first, then the
    -- project mutex, so Auth cascade deletion cannot race this worker.
    perform pg_advisory_xact_lock(
      hashtextextended(v_candidate.owner_user_id::text, 0)
    );
    select exists (
      select 1 from auth.users account
       where account.id = v_candidate.owner_user_id
         and not exists (
           select 1 from private.account_deletion_jobs deletion_job
            where deletion_job.user_id = account.id
         )
    ) into v_account_exists;
    if not coalesce(v_account_exists, false) then
      continue;
    end if;

    perform pg_advisory_xact_lock(
      hashtextextended('site-test-payment:' || v_candidate.project_id::text, 0)
    );

    -- The publication trigger takes the billing lock after the publication
    -- row is already held. Match that order for every expiry worker.
    select publication.* into v_publication
      from public.site_publications publication
     where publication.project_id = v_candidate.project_id
     for update;
    v_has_publication := found;

    select billing.* into v_billing
      from public.site_billing_accounts billing
     where billing.project_id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

    select project.* into v_project
      from public.site_projects project
     where project.id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

    -- Recheck the due condition only after all locks have been acquired.
    v_should_expire :=
      (v_billing.billing_status = 'trialing'
       and v_billing.first_published_at is not null
       and v_billing.trial_ends_at = v_billing.first_published_at + interval '24 hours'
       and v_billing.trial_ends_at <= p_now)
      or (v_billing.billing_status in ('active', 'cancelled', 'completed')
          and v_billing.last_payment_at is not null
          and v_billing.billing_period_end is not null
          and v_billing.billing_period_end <= p_now)
      or (v_billing.billing_status = 'grace'
          and v_billing.last_payment_at is not null
          and v_billing.grace_ends_at is not null
          and v_billing.grace_ends_at <= p_now)
      or (v_billing.billing_status = 'paused'
          and ((v_has_publication and v_publication.is_published = true)
               or v_project.status <> 'draft')
          and (
            (v_billing.grace_ends_at is not null and v_billing.grace_ends_at <= p_now)
            or (v_billing.billing_plan_id is null
                and v_billing.razorpay_subscription_id is null
                and v_billing.trial_ends_at is not null
                and v_billing.trial_ends_at <= p_now)
            or ((v_billing.billing_plan_id is not null or v_billing.razorpay_subscription_id is not null)
                and v_billing.billing_period_end is not null
                and v_billing.billing_period_end <= p_now)
          ));

    if not coalesce(v_should_expire, false) then
      continue;
    end if;

    -- Do not pause publication during independently granted active coverage.
    if v_has_publication and exists(select 1 from public.site_versions v where v.id=v_publication.version_id and v.project_id=v_candidate.project_id and v.owner_user_id=v_candidate.owner_user_id
      and private.commercial_test_has_access_pass(v_candidate.owner_user_id,v_candidate.project_id,v.package_id,clock_timestamp())) then continue;end if;
    update public.site_billing_accounts billing
       set billing_status = 'paused',
           updated_at = p_now
     where billing.project_id = v_candidate.project_id;

    if v_has_publication and v_publication.is_published = true then
      update public.site_publications publication
         set is_published = false,
             updated_at = p_now
       where publication.project_id = v_candidate.project_id;
    end if;

    if v_project.status <> 'draft' then
      update public.site_projects project
         set status = 'draft',
             updated_at = p_now
       where project.id = v_candidate.project_id;
    end if;

    v_paused := v_paused + 1;
  end loop;

  if v_paused<p_limit then v_paused:=v_paused+private.commercial_test_expire_access_publications_internal(p_limit-v_paused);end if;
  return v_paused;
end;
$function$;
CREATE OR REPLACE FUNCTION public.get_my_site_publishing_entitlement(p_project_id uuid)
 RETURNS TABLE(entitlement_status text, entitlement_type text, starts_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); b public.site_billing_accounts%rowtype; state text;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 state:=private.test_checkout_state(p_project_id,v_owner,v_now);
 select x.* into b from public.site_billing_accounts x where x.project_id=p_project_id and x.owner_user_id=v_owner;
 if state='active' then
   if b.pricing_version='bmw-commercial-test-v1' then
     return query select 'active'::text,'paid'::text,s.coverage_starts_at,b.billing_period_end
      from private.commercial_test_settlements s where s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id;
   else
     return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end;
   end if;
   return;
 end if;
 if exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner and x.project_id=p_project_id) then
   return query select 'active'::text,'complimentary'::text,min(t.starts_at),(select max(z.expires_at) from private.commercial_test_access_periods z where z.pass_id=c.pass_id)
    from private.commercial_test_access_claims c join private.commercial_test_access_periods t on t.pass_id=c.pass_id
    where c.account_id=v_owner and c.project_id=p_project_id and t.starts_at<=v_now and t.expires_at>v_now
    and private.commercial_test_has_access_pass(v_owner,p_project_id,c.package_id,v_now) group by c.pass_id having count(*)>0;
   if found then return;end if;
   if exists(select 1 from private.commercial_test_access_claims c where c.account_id=v_owner and c.project_id=p_project_id
     and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
     and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id))
    and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
     return query select 'eligible'::text,'complimentary'::text,null::timestamptz,null::timestamptz;return;
   end if;
 end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner) and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;

-- Invitation discovery exposes only the intended account's pass, not recipient email or owner notes.
create function public.commercial_test_my_access_pass(p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); email text; d record; p record; release_enabled boolean;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published');
 if not found then raise exception 'access_site_not_eligible' using errcode='42501';end if;
 select exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) and coalesce(private.site_preview_publishing_release_ready(),false) and coalesce(private.site_studio_schema_installation_ready(),false) into release_enabled;
 select c.pass_id,c.claimed_at,a.duration_hours,a.claim_by,
 (select min(t.starts_at) from private.commercial_test_access_periods t where t.pass_id=c.pass_id and t.starts_at<=statement_timestamp() and t.expires_at>statement_timestamp()) as starts_at,
 (select max(t.expires_at) from private.commercial_test_access_periods t where t.pass_id=c.pass_id) as expires_at,
 exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id) as revoked
 into p from private.commercial_test_access_claims c join private.commercial_test_access_passes a on a.id=c.pass_id
 where c.account_id=actor and c.project_id=d.project_id and c.package_id=d.package_id
 order by c.claimed_at desc,c.pass_id limit 1;
 if found and not p.revoked and (p.expires_at is null or p.expires_at>statement_timestamp()) then
 return jsonb_build_object('enabled',release_enabled,'project_id',d.project_id,'draft_id',p_draft,'pass_id',p.pass_id,'duration_hours',p.duration_hours,'status',case when p.expires_at is null then 'claimed' else 'active' end,'starts_at',p.starts_at,'expires_at',p.expires_at);
 end if;
 if release_enabled and not exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then
 select lower(btrim(u.email)) into email from auth.users u where u.id=actor and u.email_confirmed_at is not null;
 select a.id as pass_id,a.duration_hours,a.claim_by into p from private.commercial_test_access_passes a where a.recipient_email=email and (a.allowed_package is null or a.allowed_package=d.package_id)
 and (a.claim_by is null or a.claim_by>statement_timestamp())
 and not exists(select 1 from private.commercial_test_access_claims c where c.pass_id=a.id)
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=a.id)
 order by a.created_at desc,a.id limit 1;
 if found then return jsonb_build_object('enabled',release_enabled,'project_id',d.project_id,'draft_id',p_draft,'pass_id',p.pass_id,'duration_hours',p.duration_hours,'status','invited','claim_by',p.claim_by,'starts_at',null,'expires_at',null);end if;
 end if;
 return jsonb_build_object('enabled',release_enabled,'project_id',d.project_id,'draft_id',p_draft,'status','none');
end $$;
revoke all on function public.commercial_test_my_access_pass(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_access_pass(uuid) to authenticated;

create function public.commercial_test_claim_my_access_pass(p_pass uuid,p_draft uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform private.commercial_test_require_access_release();
 select x.project_id,x.package_id,x.package_version,x.schema_version into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found then raise exception 'access_site_not_eligible';end if;
 if exists(select 1 from public.site_publications p join public.site_versions v on v.id=p.version_id where p.project_id=d.project_id and (v.package_id,v.package_version,v.schema_version) is distinct from (d.package_id,d.package_version,d.schema_version)) then raise exception 'access_site_not_eligible';end if;
 return private.commercial_test_claim_access_pass(p_pass,p_draft);
end $$;
revoke all on function public.commercial_test_claim_my_access_pass(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_claim_my_access_pass(uuid,uuid) to authenticated;

-- Expired/revoked pass-only publications have no ordinary billing row. Public
-- reads deny access immediately; this bounded service job only reconciles flags.
create function private.commercial_test_expire_access_publications_internal(p_limit integer)
returns integer language plpgsql security definer set search_path='' as $$
declare c record; n integer:=0;
begin
 if p_limit is null or p_limit not between 1 and 2000 then raise exception 'invalid_expiry_batch';end if;
 for c in select b.account_id,b.project_id from private.commercial_test_access_bindings b join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.account_id
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 where p.status='published' and not exists(select 1 from public.site_billing_accounts x where x.project_id=p.id)
 and not private.commercial_test_has_access_pass(b.account_id,b.project_id,b.package_id,clock_timestamp())
 order by b.account_id,b.project_id limit p_limit
 loop
 perform pg_advisory_xact_lock(hashtextextended(c.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||c.project_id::text,0));
 if not exists(select 1 from auth.users u where u.id=c.account_id) or exists(select 1 from private.account_deletion_jobs j where j.user_id=c.account_id) then continue;end if;
 if exists(select 1 from public.site_billing_accounts x where x.project_id=c.project_id) or exists(select 1 from private.commercial_test_access_bindings b where b.account_id=c.account_id and b.project_id=c.project_id and private.commercial_test_has_access_pass(b.account_id,b.project_id,b.package_id,clock_timestamp())) then continue;end if;
 update public.site_publications s set is_published=false,updated_at=clock_timestamp() where s.project_id=c.project_id and s.owner_user_id=c.account_id and s.is_published;
 if found then update public.site_projects p set status='draft',updated_at=clock_timestamp() where p.id=c.project_id and p.owner_user_id=c.account_id and p.status='published';n:=n+1;end if;
 end loop;
 return n;
end $$;
revoke all on function private.commercial_test_expire_access_publications_internal(integer) from public,anon,authenticated,service_role;
create function public.commercial_test_expire_access_publications(p_limit integer default 100)
returns integer language plpgsql security definer set search_path='' as $$
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 500 then raise exception 'invalid_expiry_batch';end if;
 return private.commercial_test_expire_access_publications_internal(p_limit);
end $$;
revoke all on function public.commercial_test_expire_access_publications(integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_expire_access_publications(integer) to service_role;

CREATE OR REPLACE FUNCTION private.test_checkout_state(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare b public.site_billing_accounts%rowtype; p public.site_projects%rowtype;
begin
 select * into p from public.site_projects s where s.id=p_project and s.owner_user_id=p_owner;
 if not found or p.status not in ('draft','published') then return 'review'; end if;
 if not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.project_id=p_project and d.owner_user_id=p_owner and r.is_active) then return 'review'; end if;
 if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project and o.status in ('pending','requesting','provider_unknown','created','paid')) then return 'review'; end if;
 select * into b from public.site_billing_accounts s where s.project_id=p_project and s.owner_user_id=p_owner;
 if not found then
 if p.status='draft' and not exists(select 1 from public.site_publications s where s.project_id=p_project)
 and not exists(select 1 from public.site_billing_accounts s where s.project_id=p_project)
 and not exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project and o.status='paid') then return 'new'; end if;
 -- A published or paused complimentary-only site is not an orphaned billing record.
 if exists(select 1 from private.commercial_test_access_bindings bnd join private.commercial_test_access_claims c on c.account_id=bnd.account_id and c.project_id=bnd.project_id and c.package_id=bnd.package_id
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id and t.kind='activation'
 join public.site_publications s on s.project_id=c.project_id and s.owner_user_id=c.account_id
 join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id and v.package_id=c.package_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 where c.account_id=p_owner and c.project_id=p_project and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published)))
 and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner) then return 'complimentary';end if;
 return 'review'; end if;
 if not exists(select 1 from public.site_publications s join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id
 where s.project_id=p_project and s.owner_user_id=p_owner and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published))) then return 'review'; end if;
 if private.test_billing_has_trial_proof(p_project,p_owner,p_at) then return 'trial'; end if;
 if private.test_billing_has_verified_capture(p_project,p_owner,p_at) then
 if b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>p_at then return 'active'; end if;
 if b.billing_status in ('active','paused','cancelled','completed') and b.billing_period_end<=p_at then return 'renewal'; end if;
 end if;
 return 'review';
end;
$function$
;
create or replace function private.commercial_test_checkout_state_allowed(p_project uuid,p_owner uuid,p_at timestamptz,p_commercial boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare state text;
begin
 state:=private.test_checkout_state(p_project,p_owner,p_at);
 if not p_commercial then return state in ('new','trial','renewal'); end if;
 if state in ('new','trial','complimentary') then return true; end if;
 if state in ('active','renewal') then
   return exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner);
 end if;
 return false;
end $$;
CREATE OR REPLACE FUNCTION public.complete_site_test_payment_order(p_provider_order_id text, p_provider_payment_id text, p_amount_minor integer, p_currency text)
 RETURNS TABLE(applied boolean, order_id uuid, project_id uuid, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.site_test_payment_orders%rowtype; b public.site_billing_accounts%rowtype; p public.site_projects%rowtype; pub public.site_publications%rowtype; d public.site_drafts%rowtype;
 t private.commercial_test_order_terms%rowtype; settled private.commercial_test_settlements%rowtype;
 v_commercial boolean; v_pricing text;
 v_coverage_start timestamptz; v_prior_order text; v_prior_end timestamptz;
 v_owner uuid; v_project uuid; v_at timestamptz; v_start timestamptz; v_end timestamptz; v_state text; v_version uuid; v_number integer;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 if p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_provider_payment_id is null or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_amount_minor is null or p_currency is distinct from 'INR' then raise exception 'invalid_test_payment_reference' using errcode='22023'; end if;
 select x.owner_user_id,x.project_id into v_owner,v_project from private.site_test_payment_orders x where x.provider_order_id=p_provider_order_id;
 if not found or v_owner is null or v_project is null then raise exception 'test_payment_order_not_found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true') or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner) then raise exception 'account_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 select x.* into o from private.site_test_payment_orders x where x.provider_order_id=p_provider_order_id and x.owner_user_id=v_owner and x.project_id=v_project for update;
 if not found or o.amount_minor is distinct from p_amount_minor or o.currency is distinct from p_currency or o.replaced_by is not null
 then raise exception 'test_payment_amount_or_reference_collision' using errcode='23514'; end if;
 v_commercial:=o.commercial_terms_id is not null;
 v_pricing:='dimw-test-one-time-v1';
 if v_commercial then
   select * into strict t from private.commercial_test_order_terms ct where ct.order_id=o.id;
   if t.payment_mode<>'test' or t.account_id is distinct from v_owner or t.project_id is distinct from v_project
      or t.request_id is distinct from o.client_request_id or t.amount_minor is distinct from o.amount_minor
      or t.currency is distinct from o.currency or t.plan_id is distinct from o.plan_id
      or t.duration_days is distinct from o.duration_days or o.commercial_terms_id is distinct from t.order_id then
       raise exception 'commercial_order_terms_mismatch' using errcode='23514';
   end if;
   v_pricing:='bmw-commercial-test-v1';
 elsif not ((o.plan_id='publish_1_month' and o.amount_minor=30000 and o.duration_days=30) or (o.plan_id='publish_3_months' and o.amount_minor=70000 and o.duration_days=90) or (o.plan_id='publish_6_months' and o.amount_minor=120000 and o.duration_days=180)) then
   raise exception 'test_payment_amount_or_reference_collision' using errcode='23514';
 end if;
 select x.* into p from public.site_projects x where x.id=v_project and x.owner_user_id=v_owner for update;
 if not found or p.status not in ('draft','published') then raise exception 'test_payment_site_not_publishable' using errcode='42501'; end if;
 select x.* into pub from public.site_publications x where x.project_id=v_project for update;
 select x.* into b from public.site_billing_accounts x where x.project_id=v_project and x.owner_user_id=v_owner for update;
 v_at:=clock_timestamp();
 if not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id and e.provider_payment_id=p_provider_payment_id and e.processing_status in ('received','processed') and e.event_created_at<=v_at and e.verification_source in ('webhook','checkout_api','reconciliation_api')) then raise exception 'test_payment_verified_evidence_required' using errcode='55000'; end if;
 if o.status='paid' then
  if o.provider_payment_id is distinct from p_provider_payment_id or o.verification_status is distinct from 'verified' or o.paid_at is null then raise exception 'test_payment_payment_id_collision' using errcode='23514'; end if;
  if v_commercial then
    select * into settled from private.commercial_test_settlements ct where ct.order_id=o.id;
    if found and settled.provider_order_id=o.provider_order_id and settled.provider_payment_id=o.provider_payment_id
       and settled.paid_at=o.paid_at and settled.version_id=o.finalized_version_id and o.finalized_published_at is not null then
       -- A replay confirms historical fulfillment; it never extends current access.
       return query select false,o.id,v_project,p.slug,o.finalized_published_at; return;
    end if;
  else
  if o.finalized_version_id is not null and o.finalized_published_at is not null and b.razorpay_order_id=o.provider_order_id and b.razorpay_payment_id=o.provider_payment_id and private.test_checkout_state(v_project,v_owner,v_at)='active' and p.status='published' and pub.is_published then return query select false,o.id,v_project,p.slug,pub.published_at; return; end if;
  end if;
  raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
 end if;
 if o.status<>'created' or o.verification_status<>'pending' or o.provider_payment_id is not null or o.paid_at is not null or o.checkout_verified_at is not null then raise exception 'test_payment_order_not_created' using errcode='55000'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
 if exists(select 1 from private.site_test_payment_upgrade_orders x where x.project_id=v_project and x.status in ('reserved','provider_unknown','created')) then raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000'; end if;
 v_state:=private.test_checkout_state(v_project,v_owner,v_at);
 if not coalesce(private.commercial_test_checkout_state_allowed(v_project,v_owner,v_at,v_commercial),false) then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
 v_start:=case when v_state='trial' then greatest(v_at,b.trial_ends_at)
               when v_commercial and v_state='active' then greatest(v_at,b.billing_period_end)
               else v_at end;
 v_coverage_start:=v_at;
 if v_commercial and v_state='active' then
   v_prior_order:=b.razorpay_order_id;
   v_prior_end:=b.billing_period_end;
   if v_prior_order is null or v_prior_end is null or v_prior_end<=v_at then raise exception 'commercial_renewal_prior_period_unavailable'; end if;
   if b.pricing_version='bmw-commercial-test-v1' then
     select ct.coverage_starts_at into strict v_coverage_start from private.commercial_test_settlements ct where ct.provider_order_id=v_prior_order and ct.provider_payment_id=b.razorpay_payment_id;
   else
     v_coverage_start:=least(v_at,b.billing_period_start);
   end if;
 end if;
 v_end:=case when v_commercial then v_start+make_interval(hours=>o.duration_days*24) else v_start+make_interval(days=>o.duration_days) end;
 if v_commercial then
   select x.* into d from public.site_drafts x join public.site_package_releases r
    on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
    where x.id=t.draft_id and x.project_id=v_project and x.owner_user_id=v_owner
      and x.package_id=t.package_id and r.is_active for update of x;
   if not found then raise exception 'commercial_frozen_draft_unavailable' using errcode='55000'; end if;
   if v_state<>'new' and not exists(select 1 from public.site_versions x where x.id=pub.version_id
      and x.project_id=v_project and x.owner_user_id=v_owner and x.package_id=t.package_id
      and x.package_version=d.package_version and x.schema_version=d.schema_version) then
      raise exception 'commercial_frozen_template_mismatch' using errcode='55000';
   end if;
 end if;
 if v_state='new' then
 if not v_commercial then
 select x.* into d from public.site_drafts x join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version) where x.project_id=v_project and x.owner_user_id=v_owner and r.is_active order by x.updated_at desc,x.id limit 1 for update of x;
 if not found then raise exception 'test_payment_registered_draft_required' using errcode='55000'; end if;
 end if;
 select coalesce(max(x.version_number),0)+1 into v_number from public.site_versions x where x.project_id=v_project and x.owner_user_id=v_owner;
 insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(v_project,v_owner,v_number,d.package_id,d.package_version,d.schema_version,d.document) returning id into v_version;
 if v_commercial then
   insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
     values(o.id,o.provider_order_id,p_provider_payment_id,v_version,o.duration_days,v_start,v_end,v_at,v_coverage_start,v_prior_order,v_prior_end);
 end if;
 insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
 values(v_project,v_owner,'active',null,null,o.amount_minor,'INR',v_pricing,o.plan_id,o.provider_order_id,p_provider_payment_id,v_start,v_end,v_at);
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(v_project,v_owner,v_version,true,v_at,v_at);
 elsif v_state='complimentary' then
 -- No fabricated trial or legacy billing row. Paid time begins at verified capture.
 -- Keep the same published version and retain independently granted free coverage.
 if not v_commercial or b.project_id is not null or pub.version_id is null then raise exception 'access_paid_conversion_conflict';end if;
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
 values(o.id,o.provider_order_id,p_provider_payment_id,pub.version_id,o.duration_days,v_start,v_end,v_at,v_coverage_start,null,null);
 insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
 values(v_project,v_owner,'active',null,null,o.amount_minor,'INR',v_pricing,o.plan_id,o.provider_order_id,p_provider_payment_id,v_start,v_end,v_at);
 update public.site_publications x set is_published=true,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner and x.version_id=pub.version_id;
 if not found then raise exception 'access_paid_publication_restore_conflict';end if;
 else
 if v_commercial then
   insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
     values(o.id,o.provider_order_id,p_provider_payment_id,pub.version_id,o.duration_days,v_start,v_end,v_at,v_coverage_start,v_prior_order,v_prior_end);
 end if;
 update public.site_billing_accounts x set billing_status='active',amount_minor=o.amount_minor,currency='INR',pricing_version=v_pricing,billing_plan_id=o.plan_id,razorpay_order_id=o.provider_order_id,razorpay_payment_id=p_provider_payment_id,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,billing_period_start=v_start,billing_period_end=v_end,grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,last_payment_at=v_at,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner;
 if not found then raise exception 'test_payment_billing_restore_conflict' using errcode='55000'; end if;
 update public.site_publications x set is_published=true,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner and x.version_id=pub.version_id;
 if not found then raise exception 'test_payment_publication_restore_conflict' using errcode='55000'; end if;
 end if;
 update public.site_projects x set status='published',updated_at=v_at where x.id=v_project and x.owner_user_id=v_owner;
 select x.* into pub from public.site_publications x where x.project_id=v_project and x.owner_user_id=v_owner and x.is_published;
 if not found or pub.version_id is null or pub.published_at is null then raise exception 'test_payment_final_publication_missing' using errcode='55000'; end if;
 update private.site_test_payment_orders x set status='paid',provider_payment_id=p_provider_payment_id,verification_status='verified',checkout_verified_at=v_at,paid_at=v_at,finalized_version_id=pub.version_id,finalized_published_at=pub.published_at,updated_at=v_at where x.id=o.id;
 return query select true,o.id,v_project,p.slug,pub.published_at;
end;$function$;

