-- End-to-end SQL recovery test for the two Site Studio Storage buckets.
-- All rows are synthetic and the test transaction is rolled back.
begin;
select no_plan();

do $setup$
begin
  -- This rollback-only disposable fixture must seed already-paid orders.
  -- Satisfy the independent fail-closed creation barrier only inside this
  -- test transaction; this is not a Production readiness procedure.
  update private.site_studio_schema_installation_state
     set ready = true,
         verified_at = statement_timestamp(),
         verification_reference = 'rollback-only pgTAP recovery fixture',
         updated_at = statement_timestamp()
   where singleton = true;

  if not found then
    raise exception 'account_deletion_fixture_schema_state_missing';
  end if;

  if not private.site_studio_schema_installation_ready() then
    raise exception 'account_deletion_fixture_schema_readiness_not_effective';
  end if;

  insert into auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'authenticated', 'authenticated',
    'storage-recovery-fixture@example.invalid', '', now(),
    '{}'::jsonb, '{}'::jsonb, now(), now()
  );

  insert into public.site_projects(id, owner_user_id, name, slug, status)
  values (
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'Storage recovery fixture', 'storage-recovery-fixture', 'draft'
  );

  insert into storage.objects(bucket_id, name)
  values
    ('site-studio-assets', 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp'),
    ('site-studio-assets-private', 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp');

  insert into private.site_account_trial_claims(
    owner_user_id, claimed_project_id, claimed_at, trial_ends_at
  ) values (
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
    now(), now() + interval '24 hours'
  );

  insert into private.site_test_payment_orders(
    id, project_id, owner_user_id, client_request_id, plan_id,
    amount_minor, currency, duration_days, receipt,
    provider_order_id, provider_payment_id, status, verification_status,
    webhook_status, provider_order_created_at, checkout_verified_at,
    webhook_received_at, paid_at
  ) values (
    'c8d5e6f7-1234-4a56-8b90-1234567890ab',
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'd9e6f708-2345-4b67-9c01-2345678901bc',
    'publish_1_month', 30000, 'INR', 30, 'test-recovery-receipt',
    'order_test_recovery', 'pay_test_recovery', 'paid', 'verified',
    'received', now(), now(), now(), now()
  );

  insert into private.site_test_payment_webhook_events(
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at
  ) values (
    'evt_test_payment_recovery',
    'c8d5e6f7-1234-4a56-8b90-1234567890ab',
    'pay_test_recovery',
    repeat('a',64),
    now()
  );

  insert into private.site_publishing_orders(
    id, project_id, owner_user_id, plan_id, amount_minor, currency,
    duration_days, receipt, provider_order_id, provider_payment_id,
    status, provider_order_created_at, paid_at
  ) values (
    'e0f70819-3456-4c78-ad12-3456789012cd',
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'publish_1_month', 30000, 'INR', 30, 'publish-recovery-receipt',
    'order_publish_recovery', 'pay_publish_recovery',
    'paid', now(), now()
  );

  insert into private.site_publishing_payment_evidence(
    provider_event_id, order_id, provider_order_id, provider_payment_id,
    amount_minor, currency, event_created_at, payload_sha256, verification_source
  ) values (
    'evt_publishing_payment_recovery',
    'e0f70819-3456-4c78-ad12-3456789012cd',
    'order_publish_recovery', 'pay_publish_recovery',
    30000, 'INR', now(), repeat('b',64), 'webhook'
  );

  insert into private.site_billing_agreements(
    project_id, owner_user_id, agreement_version, agreement_sha256,
    pricing_version, amount_minor, currency, tax_treatment,
    representative_role, representative_confirmation
  ) values (
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'terms-v1', repeat('c',64), 'pricing-v1', 30000, 'INR', 'inclusive',
    'adult_authorized_business_representative', true
  );

  update private.site_test_payment_lane_settings
     set enabled=true,
         fixture_project_id='b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
         fixture_owner_user_id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'
   where singleton=true;
end;
$setup$;

set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';
select is(
  public.prepare_account_deletion('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  '{}'::text[],
  'deletion preparation persists the private payment-evidence manifest'
);

select is(
  public.prepare_site_asset_deletion('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  array[
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp',
    'private:b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp'
  ]::text[],
  'preparation returns owner-scoped objects from both Site Studio buckets'
);

select is(
  (select site_asset_paths from private.account_deletion_jobs
   where user_id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  array[
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp',
    'private:b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp'
  ]::text[],
  'both Storage manifests are durably stored before Auth deletion'
);

-- Auth deletion is separate from Storage cleanup. The SQL fixture simulates
-- successful removal of its two synthetic objects and records the exact-manifest
-- receipt; the separate Storage API integration test verifies real HTTP deletes.
delete from auth.users where id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1';

select ok(not exists(
  select 1 from public.site_projects
  where id='b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2'
), 'Auth deletion cascades the ordinary Site Studio project row');

select ok(exists(
  select 1 from private.site_account_trial_claims
  where owner_user_id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'
    and claimed_project_id='b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2'
), 'one-time trial claim remains as historical account-continuity evidence');

select ok(exists(
  select 1 from private.site_test_payment_orders
  where id='c8d5e6f7-1234-4a56-8b90-1234567890ab'
    and status='paid' and provider_payment_id='pay_test_recovery'
), 'verified-paid Test Mode order survives Auth and project deletion');

select ok(exists(
  select 1 from private.site_test_payment_webhook_events
  where provider_event_id='evt_test_payment_recovery'
    and order_id='c8d5e6f7-1234-4a56-8b90-1234567890ab'
), 'Test Mode webhook evidence remains linked to the retained order');

select ok(exists(
  select 1 from private.site_publishing_orders
  where id='e0f70819-3456-4c78-ad12-3456789012cd'
    and status='paid' and provider_payment_id='pay_publish_recovery'
), 'paid publishing order survives Auth and project deletion');

select ok(exists(
  select 1 from private.site_publishing_payment_evidence
  where provider_event_id='evt_publishing_payment_recovery'
    and order_id='e0f70819-3456-4c78-ad12-3456789012cd'
), 'publishing payment evidence remains linked to the retained order');

select ok(exists(
  select 1 from private.site_billing_agreements
  where project_id='b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2'
    and agreement_version='terms-v1'
    and agreement_sha256=repeat('c',64)
), 'immutable billing agreement audit survives project and Auth deletion');

select ok(exists(
  select 1 from private.site_test_payment_lane_settings
  where singleton=true and enabled=true
    and fixture_owner_user_id is null and fixture_project_id is null
), 'paired Test Mode fixture pointers are detached while the lane enabled flag is preserved');

select throws_ok(
  $$select public.complete_account_deletion_storage('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1')$$,
  '55000',
  'Storage cleanup is not confirmed for the current manifests',
  'completion refuses to clear the deletion barrier without a cleanup receipt'
);

delete from storage.objects
 where (bucket_id = 'site-studio-assets'
        and name = 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp')
    or (bucket_id = 'site-studio-assets-private'
        and name = 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp');

select is(
  (select count(*) from storage.objects
    where (bucket_id = 'site-studio-assets'
           and name = 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp')
       or (bucket_id = 'site-studio-assets-private'
           and name = 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp')),
  0::bigint,
  'both synthetic Storage objects are removed before the cleanup receipt is recorded'
);

select is(
  public.mark_account_deletion_storage_cleanup_complete('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  true,
  'service-role cleanup receipt is recorded for the persisted manifests'
);

select is(
  public.resume_account_deletion_storage('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1')->'site_asset_paths',
  to_jsonb(array[
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp',
    'private:b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp'
  ]::text[]),
  'retry after Auth removal resumes the persisted Storage manifest without project rows'
);

select is(
  public.complete_account_deletion_storage('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  true,
  'completion barrier clears only after Auth identity absence is confirmed'
);

select ok(not exists(
  select 1 from private.account_deletion_jobs
  where user_id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'
), 'successful completion removes the durable deletion job');

select * from finish();
rollback;
