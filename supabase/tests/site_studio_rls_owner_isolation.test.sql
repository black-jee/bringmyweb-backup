-- Runtime owner isolation across two authenticated Site Studio owners.
-- Uses only synthetic rows in a transaction; pgTAP rolls the fixture back.
begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('f1f4b3c0-8d11-4e32-9b1e-000000000001', 'authenticated', 'authenticated',
   'rls-owner-one@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('f1f4b3c0-8d11-4e32-9b1e-000000000002', 'authenticated', 'authenticated',
   'rls-owner-two@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.site_projects (id, owner_user_id, name, slug, status) values
  ('f1f4b3c0-8d11-4e32-9b1e-000000000011',
   'f1f4b3c0-8d11-4e32-9b1e-000000000001',
   'Owner One Fixture', 'rls-owner-one-fixture', 'draft'),
  ('f1f4b3c0-8d11-4e32-9b1e-000000000022',
   'f1f4b3c0-8d11-4e32-9b1e-000000000002',
   'Owner Two Fixture', 'rls-owner-two-fixture', 'draft');

insert into public.site_drafts (
  id, project_id, owner_user_id, revision,
  package_id, package_version, schema_version, document
) values
  ('f1f4b3c0-8d11-4e32-9b1e-000000000111',
   'f1f4b3c0-8d11-4e32-9b1e-000000000011',
   'f1f4b3c0-8d11-4e32-9b1e-000000000001',
   1, 'tpl_serene_studio_v1', '1.0.0', 1, '{"fixture":"owner-one"}'::jsonb),
  ('f1f4b3c0-8d11-4e32-9b1e-000000000222',
   'f1f4b3c0-8d11-4e32-9b1e-000000000022',
   'f1f4b3c0-8d11-4e32-9b1e-000000000002',
   1, 'tpl_serene_studio_v1', '1.0.0', 1, '{"fixture":"owner-two"}'::jsonb);

set local role anon;
select set_config('request.jwt.claim.role', 'anon', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select count(name) from public.site_projects
   where id in (
     'f1f4b3c0-8d11-4e32-9b1e-000000000011',
     'f1f4b3c0-8d11-4e32-9b1e-000000000022'
   )),
  0::bigint,
  'anonymous visitors cannot enumerate unpublished owner projects'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f1f4b3c0-8d11-4e32-9b1e-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims',
  '{"sub":"f1f4b3c0-8d11-4e32-9b1e-000000000001","role":"authenticated"}', true);

select is(
  (select count(*) from public.site_projects
   where id in (
     'f1f4b3c0-8d11-4e32-9b1e-000000000011',
     'f1f4b3c0-8d11-4e32-9b1e-000000000022'
   )),
  1::bigint,
  'owner one sees only owner one project'
);
select is(
  (select count(*) from public.site_drafts
   where id in (
     'f1f4b3c0-8d11-4e32-9b1e-000000000111',
     'f1f4b3c0-8d11-4e32-9b1e-000000000222'
   )),
  1::bigint,
  'owner one sees only owner one draft'
);

select set_config('request.jwt.claim.sub', 'f1f4b3c0-8d11-4e32-9b1e-000000000002', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims',
  '{"sub":"f1f4b3c0-8d11-4e32-9b1e-000000000002","role":"authenticated"}', true);

select is(
  (select count(*) from public.site_projects
   where id in (
     'f1f4b3c0-8d11-4e32-9b1e-000000000011',
     'f1f4b3c0-8d11-4e32-9b1e-000000000022'
   )),
  1::bigint,
  'owner two sees only owner two project'
);
select is(
  (select count(*) from public.site_drafts
   where id in (
     'f1f4b3c0-8d11-4e32-9b1e-000000000111',
     'f1f4b3c0-8d11-4e32-9b1e-000000000222'
   )),
  1::bigint,
  'owner two sees only owner two draft'
);
select ok(
  not has_table_privilege('authenticated', 'public.site_projects', 'UPDATE'),
  'authenticated clients cannot bypass the owner-scoped project mutation RPC with direct UPDATE'
);
select throws_ok(
  $call$select * from public.rename_site_project(
    'f1f4b3c0-8d11-4e32-9b1e-000000000011'::uuid,
    'Cross-owner tamper'
  )$call$,
  '42501',
  'site_operation_not_authorized',
  'owner two cannot rename owner one project through the owner-scoped RPC'
);

reset role;
select is(
  (select name from public.site_projects
   where id = 'f1f4b3c0-8d11-4e32-9b1e-000000000011'),
  'Owner One Fixture',
  'cross-owner update attempt left owner one project unchanged'
);

select * from finish();
rollback;
