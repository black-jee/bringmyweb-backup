\set ON_ERROR_STOP on
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111');
insert into public.site_projects(id,owner_user_id,status)
values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','published');
insert into public.site_versions(id,project_id,owner_user_id,package_id,package_version,schema_version)
values ('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','tpl_serene_studio_v1','1.0.0',1);
insert into public.site_publications(project_id,owner_user_id,is_published,version_id)
values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',true,'33333333-3333-4333-8333-333333333333');
insert into public.site_billing_accounts(
  project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,
  billing_period_start,billing_period_end,last_payment_at,razorpay_order_id,razorpay_payment_id
) values (
  '22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',
  'active',70000,'INR','dimw-test-one-time-v1','publish_3_months',
  now()-interval '50 days',now()+interval '40 days',now()-interval '50 days',
  'order_source_123','pay_source_123'
);
insert into private.site_test_payment_orders(
  id,project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,
  provider_order_id,provider_payment_id,status,verification_status,paid_at,checkout_verified_at
) values (
  '77777777-7777-4777-8777-777777777777',
  '22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',
  'publish_3_months',70000,'INR',90,'order_source_123','pay_source_123',
  'paid','verified',now()-interval '50 days',now()-interval '50 days'
);
insert into private.site_test_payment_webhook_events(
  provider_event_id,order_id,provider_payment_id,processing_status,processed_at,verification_source
) values (
  'evt_source_paid_123','77777777-7777-4777-8777-777777777777','pay_source_123',
  'processed',now()-interval '50 days','checkout_api'
);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);

do $test$
declare
  v_quote record;
  v_order record;
  v_evidence record;
  v_finalized record;
  v_billing record;
  v_history record;
  v_duplicate record;
begin
  if has_function_privilege('authenticated','private.calculate_site_upgrade_proration(bigint,bigint,bigint,bigint)','EXECUTE')
     or has_function_privilege('service_role','private.calculate_site_upgrade_proration(bigint,bigint,bigint,bigint)','EXECUTE') then
    raise exception 'internal_proration_helper_acl_not_restricted';
  end if;

  select * into v_quote
    from public.get_site_test_payment_upgrade_quote(
      '22222222-2222-4222-8222-222222222222','publish_6_months'
    );
  if v_quote.unused_credit_minor <> 31111 or v_quote.amount_due_minor <> 88889 then
    raise exception 'proration_quote_mismatch: credit %, due %',v_quote.unused_credit_minor,v_quote.amount_due_minor;
  end if;

  select * into v_order
    from public.reserve_site_test_payment_upgrade_order(
      '22222222-2222-4222-8222-222222222222','publish_6_months',
      '44444444-4444-4444-8444-444444444444'
    );
  if v_order.amount_minor <> 88889 or v_order.order_status <> 'reserved' then
    raise exception 'upgrade_reservation_mismatch';
  end if;

  update private.site_studio_schema_installation_state set ready=false,verified_at=null;
  begin
    perform * from public.reserve_site_test_payment_upgrade_order(
      '22222222-2222-4222-8222-222222222222','publish_6_months',
      '55555555-5555-4555-8555-555555555555'
    );
    raise exception 'schema_readiness_gate_missing';
  exception when others then
    if sqlerrm <> 'site_studio_schema_not_ready' then raise; end if;
  end;
  select * into v_order
    from public.reserve_site_test_payment_upgrade_order(
      '22222222-2222-4222-8222-222222222222','publish_6_months',
      '44444444-4444-4444-8444-444444444444'
    );
  if v_order.order_status <> 'reserved' then raise exception 'reserved_retry_blocked_by_schema_gate'; end if;
  update private.site_studio_schema_installation_state set ready=true,verified_at=now();

  begin
    perform * from public.reserve_site_test_payment_upgrade_order(
      '22222222-2222-4222-8222-222222222222','publish_3_months',
      '44444444-4444-4444-8444-444444444444'
    );
    raise exception 'cross_plan_idempotency_conflict_missing';
  exception when unique_violation then
    null;
  end;

  if not public.record_site_test_payment_upgrade_provider_order(
    v_order.upgrade_order_id,'order_upgrade_123',88889,'INR'
  ) then
    raise exception 'provider_order_record_failed';
  end if;

  select * into v_evidence
    from public.record_site_test_payment_upgrade_evidence(
      v_order.upgrade_order_id,'evt_upgrade_paid_001','order_upgrade_123',
      'pay_upgrade_123',88889,'INR',now(),repeat('a',64),'webhook'
    );
  if not v_evidence.recorded then raise exception 'capture_evidence_not_recorded'; end if;

  -- A same-template content republish and checkout-lane shutdown must not
  -- prevent fulfillment of an already-captured payment.
  insert into public.site_versions(id,project_id,owner_user_id,package_id,package_version,schema_version)
  values ('99999999-9999-4999-8999-999999999999',
    '22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',
    'tpl_serene_studio_v1','1.1.0',2);
  update public.site_publications
     set version_id='99999999-9999-4999-8999-999999999999'
   where project_id='22222222-2222-4222-8222-222222222222';
  update private.site_test_payment_lane_settings set enabled=false;
  update private.site_studio_schema_installation_state set ready=false,verified_at=null;

  select * into v_finalized
    from public.fulfill_site_test_payment_upgrade_evidence('evt_upgrade_paid_001');
  if not v_finalized.applied or v_finalized.target_plan_id <> 'publish_6_months' then
    raise exception 'captured_upgrade_not_fulfilled';
  end if;

  select * into v_billing from public.site_billing_accounts
   where project_id='22222222-2222-4222-8222-222222222222';
  if v_billing.billing_plan_id <> 'publish_6_months'
     or v_billing.amount_minor <> 120000
     or v_billing.razorpay_payment_id <> 'pay_upgrade_123'
     or v_billing.billing_period_end - v_billing.billing_period_start < interval '179 days 23 hours' then
    raise exception 'billing_entitlement_not_updated';
  end if;

  -- Existing idempotency keys remain readable after new checkout is disabled.
  select * into v_order
    from public.reserve_site_test_payment_upgrade_order(
      '22222222-2222-4222-8222-222222222222','publish_6_months',
      '44444444-4444-4444-8444-444444444444'
    );
  if v_order.order_status <> 'paid' then raise exception 'paid_retry_not_recovered'; end if;

  -- Duplicate evidence for the same payment is consumed idempotently.
  select * into v_duplicate
    from public.record_site_test_payment_upgrade_evidence(
      v_order.upgrade_order_id,'evt_upgrade_checkout_duplicate','order_upgrade_123',
      'pay_upgrade_123',88889,'INR',now(),repeat('b',64),'checkout_api'
    );
  if not v_duplicate.recorded then raise exception 'duplicate_capture_evidence_not_recorded'; end if;
  select * into v_finalized
    from public.fulfill_site_test_payment_upgrade_evidence('evt_upgrade_checkout_duplicate');
  if v_finalized.applied then raise exception 'duplicate_payment_applied_twice'; end if;

  if (select count(*) from public.get_my_site_publishing_payment_history(
    '22222222-2222-4222-8222-222222222222',50)
    where order_kind='publishing' and customer_payment_status='paid'
      and amount_minor=70000 and provider_payment_reference_masked <> 'pay_source_123') <> 1 then
    raise exception 'test_first_purchase_history_missing';
  end if;
  select * into v_history
    from public.get_my_site_publishing_payment_history(
      '22222222-2222-4222-8222-222222222222',50
    )
   where order_kind='upgrade' and customer_payment_status='paid';
  if v_history.order_id is null or v_history.amount_minor <> 88889
     or v_history.provider_payment_reference_masked = 'pay_upgrade_123' then
    raise exception 'upgrade_payment_history_invalid';
  end if;
end
$test$;

select 'PostgreSQL 17 upgrade SQL validation passed' as result;
