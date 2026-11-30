begin;

create extension if not exists pgtap with schema extensions;

select plan(93);

-- Entirely synthetic fixture data. This suite runs only against the local Supabase
-- Production-ledger-aligned migrations are replayed before this suite in CI.
-- database created by GitHub Actions; it never connects to the production project.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'privacy-organizer-a@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'privacy-organizer-b@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'privacy-platform-owner@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'provision-organizer@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'provision-suspended-account@example.test', '', now(), '{"provider":"email","providers":["email"],"account_suspended":true}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'provision-suspended-workspace@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, display_name, platform_role) values
  ('10000000-0000-4000-8000-000000000001', 'Privacy Test Organizer A', 'organizer'),
  ('10000000-0000-4000-8000-000000000002', 'Privacy Test Organizer B', 'organizer'),
  ('10000000-0000-4000-8000-000000000003', 'Privacy Test Platform Owner', 'owner'),
  ('10000000-0000-4000-8000-000000000004', 'Provision Test Organizer', 'organizer'),
  ('10000000-0000-4000-8000-000000000005', 'Provision Suspended Account', 'organizer'),
  ('10000000-0000-4000-8000-000000000006', 'Provision Suspended Workspace', 'organizer')
on conflict (id) do update set
  display_name = excluded.display_name,
  platform_role = excluded.platform_role;

insert into public.organizers (id, owner_user_id, display_name, slug, status) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Privacy Organizer A', 'privacy-organizer-a', 'approved'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Privacy Organizer B', 'privacy-organizer-b', 'approved'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006', 'Provision Suspended Workspace', 'provision-suspended-workspace', 'suspended');

-- The production policy allows only the platform owner to publish events.
-- Seed published test events under that owner's simulated JWT identity.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);

insert into public.events (id, organizer_id, title, slug, status) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Privacy Event A', 'privacy-event-a', 'published'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Privacy Event B', 'privacy-event-b', 'published'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'Privacy Draft A', 'privacy-draft-a', 'draft'),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000006', 'Suspended Workspace Draft', 'suspended-workspace-draft', 'draft'),
  ('30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001', 'Privacy Draft A For Deletion', 'privacy-draft-a-delete', 'draft');

-- An approved organiser may publish their own draft directly, without owner review.
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $sql$update public.events set status = 'published' where id = '30000000-0000-4000-8000-000000000003'$sql$,
  'Approved organiser can publish their own draft directly'
);
select is(
  (select status from public.events where id = '30000000-0000-4000-8000-000000000003'),
  'published', 'Directly published event becomes public'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
update public.events set status = 'published' where id = '30000000-0000-4000-8000-000000000004';
reset role;
select is(
  (select status from public.events where id = '30000000-0000-4000-8000-000000000004'),
  'draft', 'Another organiser cannot publish a different organiser draft'
);

insert into public.registrations (
  id, event_id, organizer_id, participant_name, participant_email, payment_status, registration_status
) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Participant A', 'participant-a@example.test', 'under_review', 'received'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Participant B', 'participant-b@example.test', 'under_review', 'received');

insert into public.payment_evidence (id, registration_id, organizer_id, private_object_path, review_status) values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/40000000-0000-4000-8000-000000000001/proof.png', 'pending'),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002/40000000-0000-4000-8000-000000000002/proof.png', 'pending');

-- Organizer B is deliberately granted delegated access to Organizer A's event.
-- The grant must not extend to participant records, evidence metadata, or screenshots.
insert into public.organizer_event_access (user_id, event_id, access_level, granted_by) values
  ('10000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'editor', '10000000-0000-4000-8000-000000000003');

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('payment-evidence', '20000000-0000-4000-8000-000000000001/40000000-0000-4000-8000-000000000001/proof.png', '10000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":128}'),
  ('payment-evidence', '20000000-0000-4000-8000-000000000002/40000000-0000-4000-8000-000000000002/proof.png', '10000000-0000-4000-8000-000000000002', '{"mimetype":"image/png","size":128}');

-- Simulate an orphaned screenshot object: upload succeeded, but evidence metadata was never written.
insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('payment-evidence', '20000000-0000-4000-8000-000000000002/orphan-upload/proof.png', '10000000-0000-4000-8000-000000000002', '{"mimetype":"image/png","size":128}');

-- First-time self-service provisioning is atomic, owner-bound and retry-safe.
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select throws_ok(
  $$select public.provision_organizer_template_draft('Unsupported Workspace','not-approved-template','reqidunsupported1','{"title":"Blocked Draft"}'::jsonb)$$,
  '42501', null,
  'The server rejects templates that are not approved for self-service provisioning'
);
select lives_ok(
  $$select public.provision_organizer_template_draft(
    'Provision Test Workspace', 'esports-001', 'reqid12345678',
    '{"title":"Private Provisioned Draft","category":"general","description":"Private draft test","branding":{}}'::jsonb
  )$$,
  'A signed-in organizer can provision a private workspace and template draft'
);
select is((select count(*)::integer from public.organizers where owner_user_id = '10000000-0000-4000-8000-000000000004'), 1, 'Provisioning creates exactly one organizer workspace');
select is((select status from public.organizers where owner_user_id = '10000000-0000-4000-8000-000000000004'), 'approved', 'New self-service workspace is active without changing existing workspace statuses');
select is((select count(*)::integer from public.events e join public.organizers o on o.id=e.organizer_id where o.owner_user_id='10000000-0000-4000-8000-000000000004' and e.status='draft'), 1, 'Provisioning creates exactly one private draft');
select is((select e.status from public.events e join public.organizers o on o.id=e.organizer_id where o.owner_user_id='10000000-0000-4000-8000-000000000004'), 'draft', 'Provisioning cannot publish a site');
select lives_ok(
  $$select public.provision_organizer_template_draft(
    'Provision Test Workspace', 'esports-001', 'reqid12345678',
    '{"title":"Private Provisioned Draft","category":"general","description":"Private draft test","branding":{}}'::jsonb
  )$$,
  'Retrying the same provisioning request succeeds idempotently'
);
select is((select count(*)::integer from public.events e join public.organizers o on o.id=e.organizer_id where o.owner_user_id='10000000-0000-4000-8000-000000000004'), 1, 'A provisioning retry does not create a duplicate draft');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select throws_ok(
 $$select public.provision_organizer_template_draft('Owner Workspace','esports-001','reqidowner1234','{"title":"Owner Draft"}'::jsonb )$$,
  '42501', null,
  'Platform-owner accounts cannot self-provision organizer workspaces'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select throws_ok(
 $$select public.provision_organizer_template_draft('Suspended Account','esports-001','reqidsuspend123','{"title":"Blocked Draft"}'::jsonb )$$,
  '42501', null,
  'Suspended accounts cannot self-provision workspaces or drafts'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000006', true);
select throws_ok(
 $$select public.provision_organizer_template_draft('Suspended Workspace','esports-001','reqidsuspend456','{"title":"Blocked Draft"}'::jsonb )$$,
  '42501', null,
  'A suspended organizer workspace cannot be reactivated by self-service provisioning'
);
select lives_ok(
  $$delete from public.events where id = '30000000-0000-4000-8000-000000000004'::uuid$$,
  'A suspended organizer cannot delete its own draft; RLS blocks without exposing the row'
);
reset role;
select is(
  (select count(*)::integer from public.events where id = '30000000-0000-4000-8000-000000000004'::uuid),
  1,
  'Suspended workspace draft remains unchanged after the denied deletion'
);

reset role;

-- Organizer A: can read only its own registration, evidence row, and Storage object.
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.registrations), 1, 'Organizer A sees only its own participant registration');
select lives_ok(
  $$delete from public.events where id = '30000000-0000-4000-8000-000000000005'::uuid and status = 'draft'$$,
  'Organizer A can delete its own draft'
);
select is((select count(*)::integer from public.events where id = '30000000-0000-4000-8000-000000000005'), 0, 'Deleted draft is no longer present');
select is((select count(*)::integer from public.payment_evidence), 1, 'Organizer A sees only its own payment-evidence metadata');
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-evidence'), 1, 'Organizer A sees only its own private screenshot object');

-- Organizer B has a valid delegated event grant, but that grant must not expose A's data.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is(private.can_access_event('30000000-0000-4000-8000-000000000001'::uuid), true, 'Delegated event access is present for the test');
select is((select count(*)::integer from public.registrations where organizer_id = '20000000-0000-4000-8000-000000000001'), 0, 'Delegated organizer cannot read A participant records');
select is((select count(*)::integer from public.payment_evidence where organizer_id = '20000000-0000-4000-8000-000000000001'), 0, 'Delegated organizer cannot read A payment-evidence metadata');
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-evidence' and name like '20000000-0000-4000-8000-000000000001/%'), 0, 'Delegated organizer cannot read A private screenshot objects');
select is((select count(*)::integer from public.registrations), 1, 'Organizer B can still read its own participant registration');
select throws_ok(
  $$select public.review_registration_payment('40000000-0000-4000-8000-000000000001'::uuid, 'approved', 'delegated attempt')$$,
  '42501', null,
  'Delegated organizer cannot review A payment'
);

-- Platform owner must not see participant or evidence data and cannot review payments.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is((select count(*)::integer from public.registrations), 0, 'Platform owner cannot read participant registrations');
select is((select count(*)::integer from public.payment_evidence), 0, 'Platform owner cannot read payment-evidence metadata');
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-evidence'), 0, 'Platform owner cannot read private screenshot objects');
select throws_ok(
  $$select public.review_registration_payment('40000000-0000-4000-8000-000000000001'::uuid, 'approved', 'owner attempt')$$,
  '42501', 'Platform owner accounts cannot review participant payments',
  'Platform owner cannot review participant payments'
);

-- Anonymous visitors must not receive direct table grants or private screenshot access.
reset role;
select ok(
  not has_table_privilege('anon', 'public.registrations', 'SELECT'),
  'Anonymous visitors have no direct SELECT grant on participant registrations'
);
select ok(
  not has_table_privilege('anon', 'public.payment_evidence', 'SELECT'),
  'Anonymous visitors have no direct SELECT grant on payment-evidence metadata'
);
select ok(
  not has_table_privilege('anon', 'public.organizer_event_access', 'SELECT'),
  'Anonymous visitors have no direct SELECT grant on organizer delegation records'
);
select ok(
  not has_table_privilege('anon', 'public.organizer_event_access', 'INSERT'),
  'Anonymous visitors cannot create organizer delegation records'
);
select ok(
  not has_table_privilege('anon', 'public.organizer_event_access', 'UPDATE'),
  'Anonymous visitors cannot modify organizer delegation records'
);
select ok(
  not has_table_privilege('anon', 'public.organizer_event_access', 'DELETE'),
  'Anonymous visitors cannot delete organizer delegation records'
);
set local role anon;
select is(
  (select count(*)::integer from storage.objects where bucket_id = 'payment-evidence'),
  0,
  'Anonymous visitors cannot list or read private payment screenshot objects'
);

-- Only the owning approved organizer may review payment through the audited RPC.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select ok(
  not has_column_privilege('authenticated', 'public.registrations', 'payment_status', 'UPDATE'),
  'Authenticated clients have no direct payment-status update privilege'
);
select throws_ok(
  $stmt$update public.registrations set payment_status = 'rejected' where id = '40000000-0000-4000-8000-000000000001'::uuid$stmt$,
  '42501', null,
  'Direct payment status updates are denied'
);
select lives_ok(
  $$select public.review_registration_payment('40000000-0000-4000-8000-000000000001'::uuid, 'approved', 'local privacy integration test')$$,
  'Owning approved organizer can review its own payment'
);
select is((select payment_status from public.registrations where id = '40000000-0000-4000-8000-000000000001'), 'approved', 'Owning organizer payment review updates registration status');
select is((select review_status from public.payment_evidence where id = '50000000-0000-4000-8000-000000000001'), 'approved', 'Owning organizer payment review updates evidence status');

reset role;
select is((
  select count(*)::integer
  from public.audit_logs
  where actor_user_id = '10000000-0000-4000-8000-000000000001'
    and organizer_id = '20000000-0000-4000-8000-000000000001'
    and target_type = 'registration_payment_review'
    and target_id is null
    and action = 'registration_payment_approved'
    and not (metadata ? 'confirmation_reference')
), 1, 'Owner audit log records payment review without participant identifiers');


-- Suspensions must be enforced by RLS even when an access token has not expired.
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is(private.is_active_account(), true, 'An unsuspended organizer account is active');
select is(public.is_account_active_for_user('10000000-0000-4000-8000-000000000001'::uuid), true, 'Trusted server lookup confirms an active organizer account');

update auth.users
set banned_until = now() + interval '1 day'
where id = '10000000-0000-4000-8000-000000000001';

set local role service_role;
select is(public.is_account_active_for_user('10000000-0000-4000-8000-000000000001'::uuid), false, 'Trusted server lookup detects an Auth ban');
reset role;
set local role authenticated;
select is(private.is_active_account(), false, 'A banned account is inactive immediately');
select is((select count(*)::integer from public.registrations), 0, 'A banned organizer cannot read participant registrations with an existing token');
select is((select count(*)::integer from public.payment_evidence), 0, 'A banned organizer cannot read payment evidence with an existing token');
select is((select count(*)::integer from storage.objects where bucket_id = 'payment-evidence'), 0, 'A banned organizer cannot read private screenshots with an existing token');
select throws_ok(
  $stmt$select public.review_registration_payment('40000000-0000-4000-8000-000000000001'::uuid, 'approved', 'suspended account attempt')$stmt$,
  '42501', null,
  'A banned organizer cannot use the privileged payment-review RPC'
);

reset role;
update auth.users
set banned_until = null,
    raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"account_suspended":true}'::jsonb
where id = '10000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(private.is_active_account(), false, 'The server-managed suspension flag also disables an account');

reset role;
update auth.users
set banned_until = null,
    raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'account_suspended'
where id = '10000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(private.is_active_account(), true, 'Restoring the account re-enables access');

-- The privileged account-removal RPC must never be callable by browser roles.
reset role;
select ok(
  not has_function_privilege('anon', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE'),
  'Anonymous visitors cannot execute either privileged account-deletion RPC'
);
select ok(
  not has_function_privilege('authenticated', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE'),
  'Authenticated users cannot execute either privileged account-deletion RPC'
);
select ok(
  has_function_privilege('service_role', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE'),
  'Service role can execute both account-deletion RPCs'
);
select ok(
  not has_function_privilege('anon', 'public.is_account_active_for_user(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.is_account_active_for_user(uuid)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.is_account_active_for_user(uuid)', 'EXECUTE'),
  'Only trusted service-role functions can query account suspension status'
);


-- Exercise account deletion against the two-organizer fixtures. This runs
-- inside the isolated CI database and is rolled back at the end of the suite.
-- The SECURITY DEFINER RPCs must fail closed when the JWT role is absent or not privileged.
reset role;
select set_config('request.jwt.claim.role', '', true);
select throws_ok(
  $$select public.prepare_account_deletion('10000000-0000-4000-8000-000000000002'::uuid)$$,
  '42501', 'service role required',
  'Deletion preparation rejects a missing JWT role claim'
);
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
  $$select public.prepare_account_deletion('10000000-0000-4000-8000-000000000002'::uuid)$$,
  '42501', 'service role required',
  'Deletion preparation rejects a non-service JWT role'
);
select set_config('request.jwt.claim.role', 'service_role', true);
set local role service_role;
select is(
  cardinality(public.prepare_account_deletion('10000000-0000-4000-8000-000000000002'::uuid)),
  2,
  'Deletion preparation records metadata-linked and orphaned screenshot paths'
);
select is(
  cardinality(public.prepare_account_deletion('10000000-0000-4000-8000-000000000002'::uuid)),
  2,
  'A retry receives the same metadata-linked and orphaned screenshot paths'
);
select is(
  (select count(*)::integer from public.registrations where organizer_id = '20000000-0000-4000-8000-000000000002'),
  0,
  'Deletion removes the target organizer registrations'
);
select is(
  (select count(*)::integer from public.registrations where organizer_id = '20000000-0000-4000-8000-000000000001'),
  1,
  'Deletion preserves the other organizer registrations'
);
select is(
  (select count(*)::integer from public.payment_evidence where organizer_id = '20000000-0000-4000-8000-000000000002'),
  0,
  'Deletion removes the target organizer evidence metadata'
);
select is(
  (select count(*)::integer from public.payment_evidence where organizer_id = '20000000-0000-4000-8000-000000000001'),
  1,
  'Deletion preserves the other organizer evidence metadata'
);
select is(
  (select count(*)::integer from public.events where organizer_id = '20000000-0000-4000-8000-000000000002'),
  0,
  'Deletion removes the target organizer event'
);
select is(
  (select count(*)::integer from public.organizers where id = '20000000-0000-4000-8000-000000000002'),
  0,
  'Deletion removes the target organizer workspace'
);
select is(
  (select count(*)::integer from public.organizer_event_access where user_id = '10000000-0000-4000-8000-000000000002'),
  0,
  'Deletion removes delegated event-access grants owned by the deleted user'
);
select throws_ok(
  $stmt$select public.prepare_account_deletion('10000000-0000-4000-8000-000000000003'::uuid)$stmt$,
  '42501', 'platform owner accounts are protected',
  'Deletion preparation refuses to remove the platform owner'
);
-- The production Edge Function removes Storage objects through the Storage API,
-- then deletes the Auth identity before acknowledging completion. This SQL suite
-- verifies the Auth-deletion barrier and durable-job cleanup, not direct table deletes.
-- Auth owns auth.users in the disposable Supabase stack. Grant the test's
-- service-role fixture only the Auth table access used by the simulated
-- account-deletion Edge Function; the surrounding transaction rolls it back.
set local role supabase_auth_admin;
grant select, delete on auth.users to service_role;
reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
delete from auth.users
where id = '10000000-0000-4000-8000-000000000002'::uuid;
select is(
  (select count(*)::integer from auth.users where id = '10000000-0000-4000-8000-000000000002'::uuid),
  0,
  'the Auth identity is removed before Storage completion is acknowledged'
);
select is(
  public.complete_account_deletion_storage('10000000-0000-4000-8000-000000000002'::uuid),
  true,
  'Service-side completion clears the deletion job only after Auth deletion'
);
select is(
  public.complete_account_deletion_storage('10000000-0000-4000-8000-000000000002'::uuid),
  false,
  'Repeating Storage completion confirms the temporary deletion job was already purged'
);
reset role;

-- Production-only plan, finance and storage-quota migrations are tracked locally.
select is(
  (select count(*)::integer
   from information_schema.columns
   where table_schema = 'public'
     and table_name = 'organizers'
     and column_name in (
       'plan_key', 'storage_quota_bytes', 'max_screenshot_bytes',
       'max_screenshots', 'max_forms', 'max_responses_per_form', 'plan_activated_at'
     )),
  7,
  'Organizer plan and quota columns are present'
);
select is(
  (select count(*)::integer
   from pg_constraint
   where conrelid = 'public.organizers'::regclass
     and conname in ('organizers_plan_key_check', 'organizers_plan_limits_positive')),
  2,
  'Organizer plan and quota constraints are present'
);
select is(
  (select count(*)::integer
   from pg_trigger
   where tgrelid = 'public.organizers'::regclass
     and tgname = 'organizers_enforce_free_pilot_limit'
     and not tgisinternal),
  1,
  'Free pilot organiser limit trigger is installed'
);
select is(
  (select count(*)::integer
   from pg_trigger
   where tgrelid = 'public.organizers'::regclass
     and tgname = 'organizers_guard_plan_fields'
     and not tgisinternal),
  1,
  'Owner-only organiser plan-field guard is installed'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.platform_finance_entries'::regclass),
  true,
  'Platform finance ledger has row-level security enabled'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname = 'public' and tablename = 'platform_finance_entries'),
  4,
  'Platform finance ledger has four owner-only policies'
);
select is(
  has_table_privilege('anon', 'public.platform_finance_entries', 'select'),
  false,
  'Anonymous users have no direct finance-ledger SELECT grant'
);
select is(
  (select count(*)::integer from public.platform_storage_settings
   where id = 1 and screenshot_quota_bytes = 500000000),
  1,
  'Platform screenshot storage quota has its 500 MB singleton setting'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.platform_storage_settings'::regclass),
  true,
  'Platform storage settings have row-level security enabled'
);
select is(
  (select count(*)::integer from pg_policies
   where schemaname = 'public' and tablename = 'platform_storage_settings'),
  2,
  'Platform storage settings have owner-only read and update policies'
);
select is(
  has_table_privilege('anon', 'public.platform_storage_settings', 'select'),
  false,
  'Anonymous users have no direct platform storage settings access'
);
select is(
  (select count(*)::integer
   from pg_trigger
   where tgrelid = 'public.payment_evidence'::regclass
     and tgname = 'payment_evidence_enforce_storage_quota'
     and not tgisinternal),
  1,
  'Payment evidence inserts are guarded by organiser and platform storage quotas'
);
select is(
  (select has_function_privilege('anon', p.oid, 'EXECUTE') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'enforce_payment_evidence_storage_quota'),
  false,
  'Anonymous users cannot directly execute the private storage-quota trigger function'
);
select is(
  (select has_function_privilege('authenticated', p.oid, 'EXECUTE') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'enforce_payment_evidence_storage_quota'),
  false,
  'Authenticated users cannot directly execute the private storage-quota trigger function'
);
select is(
  (select has_function_privilege('anon', p.oid, 'EXECUTE') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'enforce_free_organizer_pilot_limit'),
  false,
  'Anonymous users cannot directly execute the private free-pilot trigger function'
);
select is(
  (select has_function_privilege('authenticated', p.oid, 'EXECUTE') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'guard_organizer_plan_fields'),
  false,
  'Authenticated users cannot directly execute the private plan-field trigger function'
);

-- Trigger-only plan and storage routines must still work through their
-- attached triggers after direct EXECUTE grants are removed.
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $sql$update public.organizers set plan_key = 'starter' where id = '20000000-0000-4000-8000-000000000001'$sql$,
  'P0001',
  'Only the platform owner can change organiser plan limits.',
  'A normal organiser cannot change plan limits'
);
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok(
  $sql$update public.organizers set plan_key = 'starter', storage_quota_bytes = 80000000 where id = '20000000-0000-4000-8000-000000000001'$sql$,
  'The platform owner can change organiser plan limits through the protected trigger'
);
reset role;
select set_config('request.jwt.claim.role', 'service_role', true);
set local role service_role;
select lives_ok(
  $sql$insert into public.payment_evidence (id, registration_id, organizer_id, private_object_path, review_status, file_size_bytes)
    values ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/quota-test/proof.png', 'pending', 500000)$sql$,
  'The service role can insert evidence through the protected storage quota trigger'
);
select throws_ok(
  $sql$insert into public.payment_evidence (id, registration_id, organizer_id, private_object_path, review_status, file_size_bytes)
    values ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/quota-test/oversized.png', 'pending', 1000001)$sql$,
  'P0001',
  'Screenshot exceeds the organiser plan file-size limit.',
  'The storage quota trigger rejects screenshots above the plan file-size limit'
);
delete from public.payment_evidence where id = '50000000-0000-4000-8000-000000000003';
reset role;

select * from finish();
rollback;
