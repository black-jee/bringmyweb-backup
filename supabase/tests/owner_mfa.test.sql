-- Legacy filename retained; this suite now verifies password-only owner access.
begin;

create extension if not exists pgtap with schema extensions;

select plan(29);

-- CREATE OR REPLACE must preserve the reviewed RPC execution boundary.
select is(
  (select p.prosecdef from pg_proc p where p.oid = 'public.review_event_publication(uuid,text,text)'::regprocedure),
  true,
  'event publication review remains SECURITY DEFINER'
);
select is(
  (select p.proconfig @> array['search_path=""'] from pg_proc p where p.oid = 'public.review_event_publication(uuid,text,text)'::regprocedure),
  true,
  'event publication review keeps an empty search_path'
);
select is(has_function_privilege('authenticated', 'public.review_event_publication(uuid,text,text)', 'EXECUTE'), true,
  'authenticated retains the event publication review grant');
select is(has_function_privilege('service_role', 'public.review_event_publication(uuid,text,text)', 'EXECUTE'), true,
  'service_role retains the existing event publication review grant');
select is(has_function_privilege('anon', 'public.review_event_publication(uuid,text,text)', 'EXECUTE'), false,
  'anon cannot execute event publication review');

select is(
  (select p.prosecdef from pg_proc p where p.oid = 'public.review_organizer_application(uuid,text,text,text)'::regprocedure),
  true,
  'organizer application review remains SECURITY DEFINER'
);
select is(
  (select p.proconfig @> array['search_path=""'] from pg_proc p where p.oid = 'public.review_organizer_application(uuid,text,text,text)'::regprocedure),
  true,
  'organizer application review keeps an empty search_path'
);
select is(has_function_privilege('authenticated', 'public.review_organizer_application(uuid,text,text,text)', 'EXECUTE'), true,
  'authenticated retains the organizer application review grant');
select is(has_function_privilege('service_role', 'public.review_organizer_application(uuid,text,text,text)', 'EXECUTE'), true,
  'service_role retains the existing organizer application review grant');
select is(has_function_privilege('anon', 'public.review_organizer_application(uuid,text,text,text)', 'EXECUTE'), false,
  'anon cannot execute organizer application review');

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '10000000-0000-4000-8000-000000000003',
    'authenticated', 'authenticated', 'owner-password-test@example.test', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    'authenticated', 'authenticated', 'organizer-password-test@example.test', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '10000000-0000-4000-8000-000000000005',
    'authenticated', 'authenticated', 'owner-suspended-test@example.test', '', now(),
    '{"provider":"email","providers":["email"],"account_suspended":true}', '{}', now(), now()
  ),
  (
    '10000000-0000-4000-8000-000000000006',
    'authenticated', 'authenticated', 'owner-pending-deletion-test@example.test', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '10000000-0000-4000-8000-000000000007',
    'authenticated', 'authenticated', 'owner-banned-test@example.test', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  )
on conflict (id) do update set
  email = excluded.email,
  raw_app_meta_data = excluded.raw_app_meta_data,
  banned_until = null,
  updated_at = excluded.updated_at;

insert into private.account_deletion_jobs (user_id, object_paths)
values ('10000000-0000-4000-8000-000000000006', '{}'::text[])
on conflict (user_id) do update set object_paths = excluded.object_paths;

update auth.users
set banned_until = now() + interval '1 hour'
where id = '10000000-0000-4000-8000-000000000007';

insert into public.profiles (id, display_name, platform_role)
values
  ('10000000-0000-4000-8000-000000000003', 'Password Test Owner', 'owner'),
  ('10000000-0000-4000-8000-000000000004', 'Password Test Organizer', 'organizer'),
  ('10000000-0000-4000-8000-000000000005', 'Suspended Test Owner', 'owner'),
  ('10000000-0000-4000-8000-000000000006', 'Pending Deletion Test Owner', 'owner'),
  ('10000000-0000-4000-8000-000000000007', 'Banned Test Owner', 'owner')
on conflict (id) do update set platform_role = excluded.platform_role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000006', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal1"}',
  true
);
select is(
  private.is_active_account(),
  false,
  'an account with a pending deletion job is inactive until Auth deletion is confirmed'
);
select is(
  private.is_platform_owner(),
  false,
  'owner with a pending deletion job is denied platform-owner authorization'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);

select is(
  private.is_platform_owner_aal2(),
  true,
  'platform owner with AAL1 is authorized through password-only owner access'
);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);
select is(
  private.is_platform_owner_aal2(),
  true,
  'owner authorization does not depend on an aal claim'
);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);
select throws_ok(
  $call$select public.review_event_publication('30000000-0000-4000-8000-000000000099'::uuid, 'approved', '')$call$,
  'P0002',
  'Event not found',
  'AAL1 owner passes event publication authorization'
);
select throws_ok(
  $call$select public.review_organizer_application('30000000-0000-4000-8000-000000000099'::uuid, 'rejected', '', '')$call$,
  'P0002',
  'Application not found',
  'AAL1 owner passes organiser application authorization'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',
  true
);
select is(
  private.is_platform_owner_aal2(),
  false,
  'organizer account remains excluded from platform-owner authorization'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',
  true
);
select is(
  private.is_platform_owner_aal2(),
  true,
  'platform owner with AAL2 is authorized for sensitive review'
);
select throws_ok(
  $$select public.review_event_publication('30000000-0000-4000-8000-000000000099'::uuid, 'approved', '')$$,
  'P0002',
  'Event not found',
  'AAL2 owner passes event publication authorization'
);
select throws_ok(
  $$select public.review_organizer_application('30000000-0000-4000-8000-000000000099'::uuid, 'rejected', '', '')$$,
  'P0002',
  'Application not found',
  'AAL2 owner passes organiser application authorization'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}',
  true
);
select is(
  private.is_active_account(),
  false,
  'suspended owner is not an active account'
);
select is(
  private.is_platform_owner(),
  false,
  'suspended profile with owner role is not a platform owner'
);
select is(
  private.is_platform_owner_aal2(),
  false,
  'suspended owner is rejected by the legacy owner authorization helper'
);
select ok(
  position('private.is_active_account' in pg_get_functiondef('private.is_platform_owner()'::regprocedure)) > 0
  and (
    select count(*) = 24
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'is_platform_owner(_aal2)?'
  )
  and (
    select count(*) = 4
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc p on p.oid = t.tgfoid
    where not t.tgisinternal
      and n.nspname = 'public'
      and p.proname in (
        'enforce_owner_only_organizer_status',
        'guard_organizer_access_status',
        'enforce_event_publication_owner',
        'guard_delegated_event_update'
      )
      and pg_get_functiondef(p.oid) ~ 'is_platform_owner(_aal2)?'
  ),
  'all owner RLS branches and owner-only trigger paths use the centralized active-owner helper'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);
select is(
  private.is_platform_owner(),
  true,
  'active password-only owner retains platform-owner authorization'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}',
  true
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000007', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000007","role":"authenticated","aal":"aal1"}',
  true
);
select is(
  private.is_active_account(),
  false,
  'banned owner is not an active account'
);
select is(
  private.is_platform_owner(),
  false,
  'banned owner is denied platform-owner authorization'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}',
  true
);
select throws_ok(
  $call$select public.review_event_publication('30000000-0000-4000-8000-000000000099'::uuid, 'approved', '')$call$,
  '42501',
  'Owner access required',
  'suspended platform owner cannot review event publication'
);
select throws_ok(
  $call$select public.review_organizer_application('30000000-0000-4000-8000-000000000099'::uuid, 'rejected', '', '')$call$,
  '42501',
  'Owner access required',
  'suspended platform owner cannot review organiser applications'
);

select * from finish();
rollback;
