-- Assertions for scripts/test-production-baseline-postgres17.sh.
-- Runs only against the ephemeral PostgreSQL 17 CI database.

insert into auth.users(id, email, raw_user_meta_data)
values (
  '11111111-1111-4111-8111-111111111111',
  'baseline-owner@example.invalid',
  '{"display_name":"Baseline owner","platform_role":"owner"}'::jsonb
);

insert into public.site_projects(id, owner_user_id, name, slug, status)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'Replay fixture',
  'replay-fixture-1234abcd',
  'published'
);

insert into public.site_versions(
  id, project_id, owner_user_id, version_number,
  package_id, package_version, schema_version, document
)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  1,
  'tpl_dimw_universal_business_v1', '1.0.0', 1,
  '{"hero":{"imageAssetId":"ast_12345678"}}'::jsonb
);

insert into public.site_publications(project_id, version_id, owner_user_id, is_published)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '11111111-1111-4111-8111-111111111111',
  true
);

insert into private.site_entitlement_notifications(
  owner_user_id, project_id, event_key, entitlement_expires_at,
  title, message, source
) values (
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'trial_6h', statement_timestamp() + interval '6 hours',
  'Test notification', 'Private owner notification fixture.', 'automatic'
);

insert into private.site_customer_reviews(
  project_id, owner_user_id, site_slug_snapshot, author_name, author_email,
  rating, review_text, status, moderated_at, moderated_by
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'replay-fixture-1234abcd',
  'Approved visitor', 'visitor@example.invalid',
  5, 'A useful public review fixture.', 'approved',
  statement_timestamp(), '11111111-1111-4111-8111-111111111111'
);

insert into private.site_customer_reviews(
  project_id, owner_user_id, site_slug_snapshot, author_name, author_email,
  rating, review_text, status
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'replay-fixture-1234abcd',
  'Pending visitor', 'pending@example.invalid',
  4, 'A review awaiting moderation.', 'pending'
);

do $assertions$
declare
  v_count integer;
  v_enabled boolean;
  v_entitled boolean;
  v_ticket_id uuid;
  v_bucket storage.buckets%rowtype;
begin
  select count(*) into v_count
    from public.profiles
   where id = '11111111-1111-4111-8111-111111111111'
     and display_name = 'Baseline owner'
     and platform_role = 'member';
  if v_count <> 1 then
    raise exception 'auth_profile_provisioning_or_role_isolation_failed';
  end if;

  select * into v_bucket from storage.buckets
   where id = 'site-studio-assets-private';
  if not found
     or v_bucket.public is distinct from false
     or v_bucket.file_size_limit is distinct from 3145728
     or v_bucket.allowed_mime_types is distinct from
       array['image/jpeg','image/png','image/webp','image/avif']::text[] then
    raise exception 'private_storage_bucket_configuration_failed';
  end if;

  if exists (select 1 from storage.buckets where id = 'site-studio-assets') then
    raise exception 'legacy_public_bucket_must_not_be_created';
  end if;

  if (select public_enforcement_enabled or private_asset_delivery_enabled or preview_publishing_enabled
        from private.site_asset_release_settings where singleton) then
    raise exception 'release_switches_must_default_off';
  end if;

  select public.site_public_asset_delivery_is_enabled() into v_enabled;
  if v_enabled is distinct from false then
    raise exception 'public_asset_delivery_must_default_off';
  end if;

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from true then
    raise exception 'structurally_published_project_should_pass_when_enforcement_is_disabled';
  end if;

  select count(*) into v_count
    from public.get_published_site('replay-fixture-1234abcd');
  if v_count <> 1 then
    raise exception 'published_site_rpc_should_return_structural_publication_when_enforcement_is_disabled';
  end if;
  select count(*) into v_count
    from public.list_public_site_reviews('replay-fixture-1234abcd', 20);
  if v_count <> 1 then
    raise exception 'public_review_list_should_show_approved_reviews_when_enforcement_is_disabled';
  end if;
  if public.get_public_site_availability('replay-fixture-1234abcd') is distinct from 'unavailable' then
    raise exception 'public_availability_hint_must_not_claim_expiry_while_enforcement_is_disabled';
  end if;

  update private.site_asset_release_settings
     set public_enforcement_enabled = true
   where singleton = true;

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from false then
    raise exception 'missing_billing_row_must_fail_when_enforcement_is_enabled';
  end if;

  select count(*) into v_count
    from public.get_published_site('replay-fixture-1234abcd');
  if v_count <> 0 then
    raise exception 'public_site_rpc_must_deny_missing_billing_when_enforcement_is_enabled';
  end if;
  select count(*) into v_count
    from public.list_public_site_reviews('replay-fixture-1234abcd', 20);
  if v_count <> 0 then
    raise exception 'public_reviews_must_deny_missing_billing_when_enforcement_is_enabled';
  end if;

  insert into public.site_billing_accounts(
    project_id, owner_user_id, billing_status, first_published_at, trial_ends_at
  )
  values (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'trialing', statement_timestamp(), statement_timestamp() + interval '24 hours'
  );

  update private.site_asset_release_settings
     set public_enforcement_enabled = false
   where singleton = true;
  raise notice 'release %, billing %, first %, trial %, equality %, p_now %',
    (select public_enforcement_enabled from private.site_asset_release_settings where singleton),
    (select billing_status from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select first_published_at from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select trial_ends_at from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select trial_ends_at = first_published_at + interval '24 hours' from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select trial_ends_at - interval '5 hours' from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
       and billing_status='trialing'
       and first_published_at is not null
       and trial_ends_at = first_published_at + interval '24 hours'
  ) then
    raise exception 'trial_notification_fixture_not_eligible';
  end if;
  select public.enqueue_site_entitlement_notifications(
    (select trial_ends_at - interval '5 hours'
       from public.site_billing_accounts
      where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    500
  ) into v_count;
  if v_count <> 0 then
    raise exception 'notification_batch_must_remain_inert_before_public_enforcement_release';
  end if;
  select public.expire_site_publication_entitlements(
    (select trial_ends_at + interval '1 second'
       from public.site_billing_accounts
      where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    500
  ) into v_count;
  if v_count <> 0 or not exists (
    select 1 from public.site_billing_accounts
     where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
       and billing_status = 'trialing'
  ) then
    raise exception 'expiry_batch_must_remain_inert_before_public_enforcement_release';
  end if;
  update private.site_asset_release_settings
     set public_enforcement_enabled = true
   where singleton = true;

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from true then
    raise exception 'valid_24_hour_trial_should_pass';
  end if;

  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  select count(*) into v_count from public.get_my_site_billing_statuses();
  if v_count <> 1 then
    raise exception 'owner_billing_status_rpc_should_return_only_owner_rows';
  end if;
  select count(*) into v_count from public.get_my_site_entitlement_notifications(30);
  if v_count <> 1 then
    raise exception 'owner_notification_feed_should_return_unread_owner_rows';
  end if;
  if public.mark_my_site_entitlement_notification_read(
       (select id from private.site_entitlement_notifications
         where owner_user_id = '11111111-1111-4111-8111-111111111111')
     ) is distinct from true then
    raise exception 'owner_notification_mark_read_should_update_own_row';
  end if;
  if public.mark_my_site_entitlement_notification_read(
       (select id from private.site_entitlement_notifications
         where owner_user_id = '11111111-1111-4111-8111-111111111111')
     ) is distinct from false then
    raise exception 'owner_notification_mark_read_should_be_idempotent';
  end if;
  select count(*) into v_count from public.get_my_site_entitlement_notifications(30);
  if v_count <> 0 then
    raise exception 'read_notifications_should_not_remain_in_unread_feed';
  end if;
  perform set_config('request.jwt.claim.sub', '', true);
  select count(*) into v_count
    from public.list_public_site_reviews('replay-fixture-1234abcd', 20);
  if v_count <> 1 then
    raise exception 'public_reviews_should_be_visible_for_valid_trial';
  end if;

  update public.site_billing_accounts
     set first_published_at = statement_timestamp() - interval '48 hours',
         trial_ends_at = statement_timestamp() - interval '24 hours'
   where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from false then
    raise exception 'expired_trial_must_fail';
  end if;

  select count(*) into v_count
    from public.get_published_site('replay-fixture-1234abcd');
  if v_count <> 0 then
    raise exception 'public_site_rpc_must_deny_expired_trial';
  end if;
  select count(*) into v_count
    from public.list_public_site_reviews('replay-fixture-1234abcd', 20);
  if v_count <> 0 then
    raise exception 'public_reviews_must_deny_expired_trial';
  end if;
  if public.get_public_site_availability('replay-fixture-1234abcd') is distinct from 'expired' then
    raise exception 'public_availability_hint_must_report_expired_trial';
  end if;

  update public.site_billing_accounts
     set billing_status = 'active',
         first_published_at = null,
         trial_ends_at = null,
         last_payment_at = statement_timestamp(),
         billing_period_start = statement_timestamp(),
         billing_period_end = statement_timestamp() + interval '30 days',
         razorpay_order_id = 'order_replay_fixture',
         razorpay_payment_id = 'pay_replay_fixture'
   where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from true then
    raise exception 'valid_paid_period_and_payment_evidence_should_pass';
  end if;

  update public.site_billing_accounts
     set razorpay_payment_id = null
   where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from false then
    raise exception 'missing_payment_evidence_must_fail';
  end if;

  update public.site_billing_accounts
     set billing_status = 'grace',
         first_published_at = statement_timestamp(),
         trial_ends_at = statement_timestamp() + interval '24 hours',
         razorpay_payment_id = 'pay_replay_fixture',
         grace_ends_at = statement_timestamp() + interval '3 days'
   where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from true then
    raise exception 'valid_grace_period_should_pass';
  end if;

  update public.site_billing_accounts
     set billing_status = 'paused'
   where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  select public.site_project_has_public_entitlement(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) into v_entitled;
  if v_entitled is distinct from false then
    raise exception 'paused_billing_must_fail';
  end if;

  select count(*) into v_count
    from public.get_published_site('replay-fixture-1234abcd');
  if v_count <> 0 then
    raise exception 'public_site_rpc_must_deny_paused_billing';
  end if;

  if not has_function_privilege('authenticated', 'public.admin_list_site_entitlement_monitor(text)', 'execute')
     or has_function_privilege('anon', 'public.admin_list_site_entitlement_monitor(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.admin_send_site_expiry_reminder(uuid)', 'execute')
     or has_function_privilege('anon', 'public.admin_send_site_expiry_reminder(uuid)', 'execute')
     or not has_function_privilege('service_role', 'public.enqueue_site_entitlement_notifications(timestamptz,integer)', 'execute')
     or has_function_privilege('anon', 'public.enqueue_site_entitlement_notifications(timestamptz,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.enqueue_site_entitlement_notifications(timestamptz,integer)', 'execute')
     or not has_function_privilege('service_role', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'execute')
     or has_function_privilege('anon', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'execute') then
    raise exception 'entitlement_lifecycle_rpc_acl_invalid';
  end if;

  if not has_function_privilege('authenticated', 'public.list_site_customer_reviews(text,integer)', 'execute')
     or has_function_privilege('anon', 'public.list_site_customer_reviews(text,integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.moderate_site_customer_review(uuid,text)', 'execute')
     or has_function_privilege('anon', 'public.moderate_site_customer_review(uuid,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.list_site_customer_support_tickets(text,integer,timestamptz)', 'execute')
     or has_function_privilege('anon', 'public.list_site_customer_support_tickets(text,integer,timestamptz)', 'execute')
     or not has_function_privilege('authenticated', 'public.get_site_customer_support_ticket(uuid)', 'execute')
     or has_function_privilege('anon', 'public.get_site_customer_support_ticket(uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.list_site_customer_support_internal_notes(uuid)', 'execute')
     or has_function_privilege('anon', 'public.list_site_customer_support_internal_notes(uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.add_site_customer_support_internal_note(uuid,text)', 'execute')
     or has_function_privilege('anon', 'public.add_site_customer_support_internal_note(uuid,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.update_site_customer_support_ticket_status(uuid,text)', 'execute')
     or has_function_privilege('anon', 'public.update_site_customer_support_ticket_status(uuid,text)', 'execute')
     or not has_function_privilege('authenticated', 'private.is_platform_owner_aal2()', 'execute')
     or has_function_privilege('anon', 'private.is_platform_owner_aal2()', 'execute') then
    raise exception 'platform_owner_aal2_operator_rpc_acl_invalid';
  end if;

  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  update public.profiles set platform_role = 'owner'
   where id = '11111111-1111-4111-8111-111111111111';
  perform set_config('request.jwt.claims', '{"aal":"aal1"}', true);
  if private.is_platform_owner_aal2() then
    raise exception 'aal1_must_not_be_platform_owner';
  end if;

  begin
    perform public.moderate_site_customer_review(
      (select id from private.site_customer_reviews where author_email='pending@example.invalid'),
      'approved'
    );
    raise exception 'aal1_review_moderation_must_be_denied';
  exception when sqlstate '42501' then
    null;
  end;

  perform set_config('request.jwt.claims', '{"aal":"aal2"}', true);
  if not private.is_platform_owner_aal2() then
    raise exception 'owner_aal2_claim_should_authorize_platform_owner';
  end if;

  if not public.moderate_site_customer_review(
       (select id from private.site_customer_reviews where author_email='pending@example.invalid'),
       'approved'
     ) then
    raise exception 'owner_aal2_should_moderate_review';
  end if;

  update private.site_customer_support_settings set enabled = true where singleton;
  perform public.create_my_support_ticket(null, 'other', 'Replay support ticket', 'Support ticket for the isolated baseline.');
  select ticket_id into v_ticket_id
    from public.list_site_customer_support_tickets(null, 50, null)
   limit 1;
  if v_ticket_id is null then
    raise exception 'owner_aal2_support_inbox_should_list_ticket';
  end if;
  if not exists (select 1 from public.get_site_customer_support_ticket(v_ticket_id)) then
    raise exception 'owner_aal2_should_read_support_ticket';
  end if;
  perform public.add_site_customer_support_internal_note(v_ticket_id, 'Private operator note fixture.');
  select count(*) into v_count from public.list_site_customer_support_internal_notes(v_ticket_id);
  if v_count <> 1 then
    raise exception 'owner_aal2_should_read_internal_support_note';
  end if;
  perform public.update_site_customer_support_ticket_status(v_ticket_id, 'in_progress');
  if not exists (
    select 1 from private.site_customer_support_tickets
     where id = v_ticket_id and status = 'in_progress'
  ) then
    raise exception 'owner_aal2_should_update_support_ticket_status';
  end if;

  -- AAL1 cannot send manual reminders or inspect private entitlement monitoring.
  perform set_config('request.jwt.claims', '{"aal":"aal1"}', true);
  begin
    perform public.admin_send_site_expiry_reminder('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    raise exception 'aal1_manual_expiry_reminder_must_be_denied';
  exception when sqlstate '42501' then
    null;
  end;

  perform set_config('request.jwt.claims', '{"aal":"aal2"}', true);
  if not public.admin_send_site_expiry_reminder('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then
    raise exception 'aal2_owner_should_create_manual_expiry_reminder';
  end if;
  select count(*) into v_count
    from public.admin_list_site_entitlement_monitor('all');
  if v_count <> 1 then
    raise exception 'aal2_owner_should_read_entitlement_monitor';
  end if;

  raise notice 'before automatic enqueue: release %, status %, first %, trial %, equality %, p_now %',
    (select public_enforcement_enabled from private.site_asset_release_settings where singleton),
    (select billing_status from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select first_published_at from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select trial_ends_at from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select trial_ends_at = first_published_at + interval '24 hours' from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    (select trial_ends_at - interval '5 hours' from public.site_billing_accounts where project_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  select public.enqueue_site_entitlement_notifications(
    (select trial_ends_at - interval '5 hours'
       from public.site_billing_accounts
      where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    500
  ) into v_count;
  if v_count <> 1 then
    raise exception 'service_role_notification_batch_should_enqueue_six_hour_milestone';
  end if;

  select public.expire_site_publication_entitlements(
    (select trial_ends_at + interval '1 second'
       from public.site_billing_accounts
      where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    500
  ) into v_count;
  if v_count <> 1 then
    raise exception 'service_role_expiry_batch_should_pause_one_expired_trial';
  end if;
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
       and billing_status = 'paused'
  ) or not exists (
    select 1 from public.site_projects
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
       and status = 'draft'
  ) or exists (
    select 1 from public.site_publications
     where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
       and is_published is true
  ) then
    raise exception 'expiry_batch_must_pause_and_unpublish_without_deleting_content';
  end if;

  update private.site_customer_support_settings set enabled = false where singleton;
  update public.profiles set platform_role = 'member'
   where id = '11111111-1111-4111-8111-111111111111';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);

  if has_table_privilege('anon', 'private.site_entitlement_notifications', 'select')
     or has_table_privilege('authenticated', 'private.site_entitlement_notifications', 'select')
     or has_table_privilege('service_role', 'private.site_entitlement_notifications', 'select')
     or not has_function_privilege('authenticated', 'public.get_my_site_billing_statuses()', 'execute')
     or has_function_privilege('anon', 'public.get_my_site_billing_statuses()', 'execute')
     or not has_function_privilege('authenticated', 'public.get_my_site_entitlement_notifications(integer)', 'execute')
     or has_function_privilege('anon', 'public.get_my_site_entitlement_notifications(integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.mark_my_site_entitlement_notification_read(bigint)', 'execute')
     or has_function_privilege('anon', 'public.mark_my_site_entitlement_notification_read(bigint)', 'execute') then
    raise exception 'owner_billing_and_notification_read_acl_invalid';
  end if;

  if not exists (
    select 1 from pg_class
     where oid = 'private.site_entitlement_notifications'::regclass
       and relrowsecurity and relforcerowsecurity
  ) then
    raise exception 'owner_notification_table_must_force_rls';
  end if;

  if has_table_privilege('anon', 'private.site_customer_reviews', 'select')
     or has_table_privilege('authenticated', 'private.site_customer_reviews', 'select')
     or has_table_privilege('service_role', 'private.site_customer_reviews', 'select')
     or has_table_privilege('anon', 'private.site_customer_review_rate_limits', 'select')
     or has_table_privilege('authenticated', 'private.site_customer_review_rate_limits', 'select')
     or has_table_privilege('service_role', 'private.site_customer_review_rate_limits', 'select') then
    raise exception 'private_review_tables_must_have_no_direct_role_grants';
  end if;

  if not has_function_privilege('anon', 'public.submit_site_review(text,text,text,integer,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.submit_site_review(text,text,text,integer,text)', 'execute')
     or not has_function_privilege('anon', 'public.list_public_site_reviews(text,integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.list_public_site_reviews(text,integer)', 'execute')
     or has_function_privilege('service_role', 'public.list_public_site_reviews(text,integer)', 'execute') then
    raise exception 'public_review_rpc_acl_invalid';
  end if;

  if not exists (
    select 1 from pg_trigger
     where tgname = 'site_customer_reviews_entitlement_gate'
       and not tgisinternal
  ) then
    raise exception 'public_review_entitlement_trigger_missing';
  end if;

  if not exists (
    select 1 from pg_class
     where oid = 'private.site_customer_reviews'::regclass
       and relrowsecurity and relforcerowsecurity
  ) or not exists (
    select 1 from pg_class
     where oid = 'private.site_customer_review_rate_limits'::regclass
       and relrowsecurity and relforcerowsecurity
  ) then
    raise exception 'private_review_tables_must_force_rls';
  end if;

  if not has_function_privilege('anon', 'public.get_published_site(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.get_published_site(text)', 'execute')
     or has_function_privilege('service_role', 'public.get_published_site(text)', 'execute') then
    raise exception 'published_site_rpc_acl_must_be_public_anon_and_authenticated_only';
  end if;

  if not has_function_privilege('anon', 'public.get_public_site_availability(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.get_public_site_availability(text)', 'execute')
     or has_function_privilege('service_role', 'public.get_public_site_availability(text)', 'execute') then
    raise exception 'public_availability_rpc_acl_must_be_anon_and_authenticated_only';
  end if;

  if has_function_privilege('anon', 'public.site_project_has_public_entitlement(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.site_project_has_public_entitlement(uuid)', 'execute')
     or not has_function_privilege('service_role', 'public.site_project_has_public_entitlement(uuid)', 'execute') then
    raise exception 'public_entitlement_rpc_acl_must_be_service_role_only';
  end if;

  if has_function_privilege('anon', 'public.site_public_asset_delivery_is_enabled()', 'execute')
     or has_function_privilege('authenticated', 'public.site_public_asset_delivery_is_enabled()', 'execute')
     or not has_function_privilege('service_role', 'public.site_public_asset_delivery_is_enabled()', 'execute') then
    raise exception 'asset_release_rpc_acl_must_be_service_role_only';
  end if;

  if has_table_privilege('anon', 'private.site_asset_release_settings', 'select')
     or has_table_privilege('authenticated', 'private.site_asset_release_settings', 'select')
     or has_table_privilege('service_role', 'private.site_asset_release_settings', 'select') then
    raise exception 'release_settings_must_have_no_direct_role_grants';
  end if;

  if has_table_privilege('anon', 'public.site_billing_accounts', 'select')
     or not has_table_privilege('authenticated', 'public.site_billing_accounts', 'select')
     or has_table_privilege('authenticated', 'public.site_billing_accounts', 'insert')
     or has_table_privilege('authenticated', 'public.site_billing_accounts', 'update')
     or has_table_privilege('authenticated', 'public.site_billing_accounts', 'delete') then
    raise exception 'billing_table_acl_must_be_owner_read_only';
  end if;

  if (select enabled from private.site_customer_support_settings where singleton) is distinct from false then
    raise exception 'customer_support_feature_must_default_off';
  end if;

  if has_table_privilege('anon', 'private.site_customer_support_tickets', 'select')
     or has_table_privilege('authenticated', 'private.site_customer_support_tickets', 'select')
     or has_table_privilege('service_role', 'private.site_customer_support_tickets', 'select')
     or has_table_privilege('anon', 'private.site_customer_support_internal_notes', 'select')
     or has_table_privilege('authenticated', 'private.site_customer_support_internal_notes', 'select')
     or has_table_privilege('service_role', 'private.site_customer_support_internal_notes', 'select')
     or has_table_privilege('anon', 'private.site_customer_support_settings', 'select')
     or has_table_privilege('authenticated', 'private.site_customer_support_settings', 'select')
     or has_table_privilege('service_role', 'private.site_customer_support_settings', 'select') then
    raise exception 'private_customer_support_tables_must_have_no_direct_role_grants';
  end if;

  if not has_function_privilege('authenticated', 'public.create_my_support_ticket(uuid,text,text,text)', 'execute')
     or has_function_privilege('anon', 'public.create_my_support_ticket(uuid,text,text,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.list_my_support_tickets(integer)', 'execute')
     or has_function_privilege('anon', 'public.list_my_support_tickets(integer)', 'execute') then
    raise exception 'customer_support_rpc_acl_invalid';
  end if;

  if exists (
    select 1 from pg_class
     where oid in (
       'private.site_customer_support_tickets'::regclass,
       'private.site_customer_support_ticket_events'::regclass,
       'private.site_customer_support_internal_notes'::regclass,
       'private.site_customer_support_rate_limits'::regclass,
       'private.site_customer_support_settings'::regclass
     )
       and (not relrowsecurity or not relforcerowsecurity)
  ) then
    raise exception 'all_private_customer_support_tables_must_force_rls';
  end if;

  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  begin
    perform public.create_my_support_ticket(
      null, 'other', 'Replay support fixture', 'This should remain disabled.'
    );
    raise exception 'customer_support_must_remain_disabled_by_default';
  exception when sqlstate '55000' then
    if sqlerrm <> 'support_feature_disabled' then
      raise;
    end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);

  if not has_table_privilege('authenticated', 'public.site_form_submissions', 'select')
     or has_table_privilege('anon', 'public.site_form_submissions', 'select')
     or not has_column_privilege('authenticated', 'public.site_form_submissions', 'status', 'update')
     or has_column_privilege('authenticated', 'public.site_form_submissions', 'answers_snapshot', 'update')
     or has_column_privilege('authenticated', 'public.site_form_submissions', 'consent_choices', 'update')
     or has_table_privilege('anon', 'public.site_privacy_draft_configs', 'select')
     or not has_table_privilege('authenticated', 'public.site_privacy_draft_configs', 'select')
     or not has_table_privilege('anon', 'public.site_privacy_config_versions', 'select')
     or has_table_privilege('anon', 'private.site_form_rate_limits', 'select')
     or has_table_privilege('authenticated', 'private.site_form_rate_limits', 'select')
     or has_table_privilege('service_role', 'private.site_form_rate_limits', 'select') then
    raise exception 'unified_form_table_acl_contract_invalid';
  end if;

  if not has_function_privilege('anon', 'public.submit_site_form(text,jsonb)', 'execute')
     or not has_function_privilege('authenticated', 'public.submit_site_form(text,jsonb)', 'execute')
     or not has_function_privilege('anon', 'public.submit_site_enquiry(text,text,text,text,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.submit_site_enquiry(text,text,text,text,text)', 'execute') then
    raise exception 'public_form_submission_rpc_acl_invalid';
  end if;

  if not exists (
    select 1 from pg_trigger
     where tgname = 'site_form_submissions_entitlement_gate'
       and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
     where tgname = 'site_enquiries_entitlement_gate'
       and not tgisinternal
  ) then
    raise exception 'public_submission_entitlement_triggers_missing';
  end if;

  if not exists (
    select 1 from pg_class
     where oid = 'public.site_form_submissions'::regclass
       and relrowsecurity and relforcerowsecurity
  ) or not exists (
    select 1 from pg_class
     where oid = 'public.site_privacy_config_versions'::regclass
       and relrowsecurity and relforcerowsecurity
  ) or not exists (
    select 1 from pg_class
     where oid = 'private.site_form_rate_limits'::regclass
       and relrowsecurity and relforcerowsecurity
  ) then
    raise exception 'unified_form_tables_must_force_rls';
  end if;

  if exists (
    select 1
      from pg_class as relation
     where relation.oid in (
       'public.profiles'::regclass,
       'private.account_deletion_jobs'::regclass,
       'public.site_projects'::regclass,
       'public.site_drafts'::regclass,
       'public.site_versions'::regclass,
       'public.site_publications'::regclass,
       'public.site_enquiries'::regclass,
       'public.site_billing_accounts'::regclass,
       'private.site_asset_release_settings'::regclass,
       'private.site_public_asset_budget_windows'::regclass
     )
       and (not relation.relrowsecurity or not relation.relforcerowsecurity)
  ) then
    raise exception 'every_baseline_table_must_enable_and_force_rls';
  end if;
end;
$assertions$;

-- Explicitly prove the browser role cannot execute the service-only entitlement RPC.
