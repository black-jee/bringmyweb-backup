begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select has_table('private', 'platform_problem_reports', 'private report table exists');
select has_table('private', 'platform_problem_report_events', 'private report audit table exists');
select has_table('private', 'platform_problem_report_rate_limits', 'private rate-limit table exists');

select ok((select relrowsecurity from pg_class where oid = 'private.platform_problem_reports'::regclass), 'report table has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'private.platform_problem_report_events'::regclass), 'report audit table has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'private.platform_problem_report_rate_limits'::regclass), 'rate-limit table has RLS enabled');

select ok(exists(
  select 1 from pg_policies
   where schemaname = 'private'
     and tablename = 'platform_problem_reports'
     and policyname = 'platform_problem_reports_deny_direct_access'
     and cmd = 'ALL'
     and coalesce(qual, '') = 'false'
     and coalesce(with_check, '') = 'false'
), 'report table has an explicit deny-all RLS policy');
select ok(exists(
  select 1 from pg_policies
   where schemaname = 'private'
     and tablename = 'platform_problem_report_events'
     and policyname = 'platform_problem_report_events_deny_direct_access'
     and cmd = 'ALL'
     and coalesce(qual, '') = 'false'
     and coalesce(with_check, '') = 'false'
), 'report audit table has an explicit deny-all RLS policy');
select ok(exists(
  select 1 from pg_policies
   where schemaname = 'private'
     and tablename = 'platform_problem_report_rate_limits'
     and policyname = 'platform_problem_report_rate_limits_deny_direct_access'
     and cmd = 'ALL'
     and coalesce(qual, '') = 'false'
     and coalesce(with_check, '') = 'false'
), 'rate-limit table has an explicit deny-all RLS policy');

select ok(not has_table_privilege('anon', 'private.platform_problem_reports', 'SELECT'), 'anon cannot read reports directly');
select ok(not has_table_privilege('authenticated', 'private.platform_problem_reports', 'SELECT'), 'authenticated cannot read reports directly');
select ok(not has_table_privilege('anon', 'private.platform_problem_reports', 'INSERT'), 'anon cannot insert reports directly');
select ok(not has_table_privilege('anon', 'private.platform_problem_reports', 'UPDATE'), 'anon cannot update reports directly');
select ok(not has_table_privilege('anon', 'private.platform_problem_reports', 'DELETE'), 'anon cannot delete reports directly');
select ok(not has_table_privilege('authenticated', 'private.platform_problem_reports', 'INSERT'), 'authenticated cannot insert reports directly');
select ok(not has_table_privilege('authenticated', 'private.platform_problem_reports', 'UPDATE'), 'authenticated cannot update reports directly');
select ok(not has_table_privilege('authenticated', 'private.platform_problem_reports', 'DELETE'), 'authenticated cannot delete reports directly');
select ok(not has_table_privilege('service_role', 'private.platform_problem_reports', 'INSERT'), 'service role cannot insert through direct table grants');
select ok(not has_table_privilege('service_role', 'private.platform_problem_reports', 'UPDATE'), 'service role cannot update through direct table grants');
select ok(not has_table_privilege('service_role', 'private.platform_problem_reports', 'DELETE'), 'service role cannot delete through direct table grants');
select ok(to_regclass('public.platform_problem_reports') is null, 'no public report table is created');
select ok(to_regclass('public.platform_problem_report_events') is null, 'no public report audit table is created');

select ok(not has_table_privilege('service_role', 'private.platform_problem_reports', 'SELECT'), 'service_role cannot read report table directly');
select ok(not has_table_privilege('anon', 'private.platform_problem_report_events', 'SELECT'), 'anon cannot read report audit directly');
select ok(not has_table_privilege('authenticated', 'private.platform_problem_report_events', 'SELECT'), 'authenticated cannot read report audit directly');
select ok(not has_table_privilege('anon', 'private.platform_problem_report_rate_limits', 'SELECT'), 'anon cannot read rate limits');
select ok(not has_table_privilege('authenticated', 'private.platform_problem_report_rate_limits', 'SELECT'), 'authenticated cannot read rate limits');

select ok(has_function_privilege('service_role', 'public.submit_platform_problem_report(text,text,text,text,text,text)', 'EXECUTE'), 'service role can submit through the dedicated intake RPC');
select ok(not has_function_privilege('anon', 'public.submit_platform_problem_report(text,text,text,text,text,text)', 'EXECUTE'), 'anon cannot call the database intake RPC directly');
select ok(not has_function_privilege('authenticated', 'public.submit_platform_problem_report(text,text,text,text,text,text)', 'EXECUTE'), 'authenticated cannot call the service intake RPC');
select ok(not has_function_privilege('anon', 'private.submit_platform_problem_report_internal(text,text,text,text,text,text)', 'EXECUTE'), 'anon cannot call the private intake routine');
select ok(has_function_privilege('service_role', 'private.submit_platform_problem_report_internal(text,text,text,text,text,text)', 'EXECUTE'), 'service role can reach the private intake routine only through its server credential');

select ok(has_function_privilege('authenticated', 'public.list_platform_problem_reports(text,text,integer,timestamp with time zone)', 'EXECUTE'), 'authenticated can call owner list wrapper');
select ok(has_function_privilege('authenticated', 'public.get_platform_problem_report(uuid)', 'EXECUTE'), 'authenticated can call owner detail wrapper');
select ok(has_function_privilege('authenticated', 'public.update_platform_problem_report_status(uuid,text)', 'EXECUTE'), 'authenticated can call owner status wrapper');
select ok(has_function_privilege('authenticated', 'public.delete_platform_problem_report(uuid)', 'EXECUTE'), 'authenticated can call owner delete wrapper');
select ok(not has_function_privilege('anon', 'public.list_platform_problem_reports(text,text,integer,timestamp with time zone)', 'EXECUTE'), 'anon cannot list reports');
select ok(not has_function_privilege('anon', 'public.get_platform_problem_report(uuid)', 'EXECUTE'), 'anon cannot read report details');
select ok(not has_function_privilege('anon', 'public.update_platform_problem_report_status(uuid,text)', 'EXECUTE'), 'anon cannot change report status');
select ok(not has_function_privilege('anon', 'public.delete_platform_problem_report(uuid)', 'EXECUTE'), 'anon cannot delete reports');

select ok(not (select prosecdef from pg_proc where oid = 'public.list_platform_problem_reports(text,text,integer,timestamp with time zone)'::regprocedure), 'owner list wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.get_platform_problem_report(uuid)'::regprocedure), 'owner detail wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.update_platform_problem_report_status(uuid,text)'::regprocedure), 'owner status wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.delete_platform_problem_report(uuid)'::regprocedure), 'owner delete wrapper is SECURITY INVOKER');

select ok((
  select count(*) = 8
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private'
     and p.proname in (
       'require_platform_problem_report_owner',
       'consume_platform_problem_report_limits',
       'submit_platform_problem_report_internal',
       'list_platform_problem_reports',
       'get_platform_problem_report',
       'update_platform_problem_report_status',
       'delete_platform_problem_report',
       'cleanup_platform_problem_reports'
     )
     and p.prosecdef
     and coalesce(p.proconfig, array[]::text[]) @> array['search_path=""']
), 'all eight privileged private routines are SECURITY DEFINER with an empty search_path');

select ok(exists(
  select 1 from pg_constraint
   where conrelid = 'private.platform_problem_reports'::regclass
     and confrelid = 'public.site_projects'::regclass
     and confdeltype = 'c'
), 'deleting a Site Studio project cascades its support reports');
select ok(exists(
  select 1 from pg_constraint
   where conrelid = 'private.platform_problem_reports'::regclass
     and confrelid = 'public.site_versions'::regclass
     and confdeltype = 'c'
), 'deleting a published version cascades its support reports');
select ok(exists(
  select 1 from pg_constraint
   where conrelid = 'private.platform_problem_report_events'::regclass
     and confrelid = 'public.site_versions'::regclass
     and confdeltype = 'c'
), 'deleting a published version cascades its content-free report audit events');
select ok(not exists(
  select 1 from information_schema.columns
   where table_schema = 'private'
     and table_name = 'platform_problem_report_events'
     and column_name in ('description','contact_email','raw_ip','user_agent','fingerprint')
), 'audit events contain no report content, contact email, or visitor identifiers');
select ok(exists(
  select 1 from cron.job where jobname = 'platform-problem-reports-retention' and active
), 'bounded daily retention cleanup is scheduled');

-- Disposable identities prove the database authorization boundary without creating a live owner.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000023', 'authenticated', 'authenticated', 'report-owner@example.test', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000024', 'authenticated', 'authenticated', 'report-organizer@example.test', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000025', 'authenticated', 'authenticated', 'report-suspended@example.test', '', now(),
   '{"provider":"email","providers":["email"],"account_suspended":true}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000026', 'authenticated', 'authenticated', 'report-pending-delete@example.test', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now())
on conflict (id) do update set
  email = excluded.email,
  raw_app_meta_data = excluded.raw_app_meta_data,
  banned_until = null,
  updated_at = excluded.updated_at;

insert into public.profiles (id, display_name, platform_role)
values
  ('10000000-0000-4000-8000-000000000023', 'Report Test Owner', 'owner'),
  ('10000000-0000-4000-8000-000000000024', 'Report Test Organizer', 'organizer'),
  ('10000000-0000-4000-8000-000000000025', 'Report Suspended Owner', 'owner')
on conflict (id) do update set
  display_name = excluded.display_name,
  platform_role = excluded.platform_role;

insert into private.account_deletion_jobs (user_id, object_paths)
values ('10000000-0000-4000-8000-000000000026', '{}'::text[])
on conflict (user_id) do update set object_paths = excluded.object_paths;

set local role authenticated;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000024', true);
select set_config('request.jwt.claim', '{"sub":"10000000-0000-4000-8000-000000000024","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000024","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select * from public.list_platform_problem_reports(null, null, 25, null)$$,
  '42501', 'Owner access required', 'organizer is denied'
);

-- BHAVISHYA's approved owner model is password-only. The legacy helper
-- name is retained for policy compatibility and does not imply an AAL2 requirement.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000023', true);
select set_config('request.jwt.claim', '{"sub":"10000000-0000-4000-8000-000000000023","role":"authenticated","aal":"aal1"}', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000023","role":"authenticated","aal":"aal1"}', true);
select is(private.is_platform_owner_aal2(), true, 'AAL1 owner is authorized under the password-only owner policy');
select is(
  (select count(*) from public.list_platform_problem_reports(null, null, 25, null)),
  0::bigint,
  'AAL1 owner can list reports under the password-only owner policy'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000025', true);
select set_config('request.jwt.claim', '{"sub":"10000000-0000-4000-8000-000000000025","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000025","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select * from public.list_platform_problem_reports(null, null, 25, null)$$,
  '42501', 'Owner access required', 'suspended owner is denied'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000026', true);
select set_config('request.jwt.claim', '{"sub":"10000000-0000-4000-8000-000000000026","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000026","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select * from public.list_platform_problem_reports(null, null, 25, null)$$,
  '42501', 'Owner access required', 'pending-deletion owner is denied'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000023', true);
select set_config('request.jwt.claim', '{"sub":"10000000-0000-4000-8000-000000000023","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000023","role":"authenticated","aal":"aal2"}', true);
select is(private.is_platform_owner_aal2(), true, 'AAL2 owner JWT is elevated');
select is(
  (select count(*) from public.list_platform_problem_reports(null, null, 25, null)),
  0::bigint,
  'AAL2 owner can list reports'
);
select throws_ok(
  $$select * from public.update_platform_problem_report_status('90000000-0000-4000-8000-000000000001'::uuid, 'invalid')$$,
  '22023', 'Invalid report status', 'AAL2 owner still cannot set an unapproved status'
);

reset role;
select * from finish();
rollback;
