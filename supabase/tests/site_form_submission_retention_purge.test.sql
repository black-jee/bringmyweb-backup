-- Database-level regression tests for the bounded form-retention worker RPC.
begin;
select no_plan();

do $setup$
begin
  insert into auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    ('a1a1a1a1-1111-4111-8111-111111111111','authenticated','authenticated',
     'retention-owner-one@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
    ('a2a2a2a2-2222-4222-8222-222222222222','authenticated','authenticated',
     'retention-owner-two@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now());

  insert into public.site_projects(id, owner_user_id, name, slug, status)
  values
    ('b1b1b1b1-1111-4111-8111-111111111111','a1a1a1a1-1111-4111-8111-111111111111','Retention owner one','retention-owner-one','draft'),
    ('b2b2b2b2-2222-4222-8222-222222222222','a2a2a2a2-2222-4222-8222-222222222222','Retention owner two','retention-owner-two','draft');

  insert into public.site_versions(
    id, project_id, owner_user_id, version_number, package_id, package_version, schema_version, document
  ) values
    ('c1c1c1c1-1111-4111-8111-111111111111','b1b1b1b1-1111-4111-8111-111111111111','a1a1a1a1-1111-4111-8111-111111111111',1,'tpl_serene_studio_v1','1.0.0',1,'{}'::jsonb),
    ('c2c2c2c2-2222-4222-8222-222222222222','b2b2b2b2-2222-4222-8222-222222222222','a2a2a2a2-2222-4222-8222-222222222222',1,'tpl_serene_studio_v1','1.0.0',1,'{}'::jsonb);

  insert into public.site_privacy_config_versions(
    id, project_id, site_version_id, owner_user_id, form_id, form_version,
    notice_version, config_snapshot, config_hash
  ) values
    ('d1d1d1d1-1111-4111-8111-111111111111','b1b1b1b1-1111-4111-8111-111111111111','c1c1c1c1-1111-4111-8111-111111111111','a1a1a1a1-1111-4111-8111-111111111111','contact','1.0.0','1.0.0','{}'::jsonb,repeat('a',32)),
    ('d2d2d2d2-2222-4222-8222-222222222222','b2b2b2b2-2222-4222-8222-222222222222','c2c2c2c2-2222-4222-8222-222222222222','a2a2a2a2-2222-4222-8222-222222222222','contact','1.0.0','1.0.0','{}'::jsonb,repeat('b',32));

  -- These rows model already accepted historical submissions. The test is
  -- scoped to retention deletion, so bypass the separate live-publication
  -- admission gate only while constructing rollback-only fixtures.
  alter table public.site_form_submissions disable trigger site_form_submissions_entitlement_gate;

  insert into public.site_form_submissions(
    id, project_id, site_version_id, owner_user_id, privacy_config_version_id,
    form_id, form_version, form_title_snapshot, answers_snapshot, summary_snapshot,
    consent_choices, submission_key, submitted_at, expires_at, retention_anchor_pending
  ) values
    ('e1e1e1e1-1111-4111-8111-111111111111','b1b1b1b1-1111-4111-8111-111111111111','c1c1c1c1-1111-4111-8111-111111111111','a1a1a1a1-1111-4111-8111-111111111111','d1d1d1d1-1111-4111-8111-111111111111','contact','1.0.0','Expired eligible','[]'::jsonb,'{}'::jsonb,'{}'::jsonb,'retention-expired-01','2026-11-01T00:00:00Z'::timestamptz,'2026-11-20T00:00:00Z'::timestamptz,false),
    ('e2e2e2e2-2222-4222-8222-222222222222','b1b1b1b1-1111-4111-8111-111111111111','c1c1c1c1-1111-4111-8111-111111111111','a1a1a1a1-1111-4111-8111-111111111111','d1d1d1d1-1111-4111-8111-111111111111','contact','1.0.0','Future expiry','[]'::jsonb,'{}'::jsonb,'{}'::jsonb,'retention-future-0001','2026-11-30T00:00:00Z'::timestamptz,'2026-12-11T00:00:00Z'::timestamptz,false),
    ('e3e3e3e3-3333-4333-8333-333333333333','b1b1b1b1-1111-4111-8111-111111111111','c1c1c1c1-1111-4111-8111-111111111111','a1a1a1a1-1111-4111-8111-111111111111','d1d1d1d1-1111-4111-8111-111111111111','contact','1.0.0','Manual anchor pending','[]'::jsonb,'{}'::jsonb,'{}'::jsonb,'retention-pending-01','2026-11-01T00:00:00Z'::timestamptz,null,true),
    ('e4e4e4e4-4444-4444-8444-444444444444','b2b2b2b2-2222-4222-8222-222222222222','c2c2c2c2-2222-4222-8222-222222222222','a2a2a2a2-2222-4222-8222-222222222222','d2d2d2d2-2222-4222-8222-222222222222','contact','1.0.0','Deletion-locked owner','[]'::jsonb,'{}'::jsonb,'{}'::jsonb,'retention-deletion-01','2026-11-01T00:00:00Z'::timestamptz,'2026-11-20T00:00:00Z'::timestamptz,false);

  alter table public.site_form_submissions enable trigger site_form_submissions_entitlement_gate;

  insert into private.account_deletion_jobs(user_id)
  values ('a2a2a2a2-2222-4222-8222-222222222222');
end;
$setup$;

select ok(
  has_function_privilege('service_role','public.purge_expired_site_form_submissions(timestamptz,integer)','EXECUTE')
  and not has_function_privilege('anon','public.purge_expired_site_form_submissions(timestamptz,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.purge_expired_site_form_submissions(timestamptz,integer)','EXECUTE'),
  'cleanup RPC is executable only by service_role'
);
select ok(
  (select prosecdef and coalesce(proconfig,array[]::text[]) @> array['search_path=""']
   from pg_proc where oid='public.purge_expired_site_form_submissions(timestamptz,integer)'::regprocedure),
  'cleanup RPC is SECURITY DEFINER with an empty search_path'
);

set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';

select throws_ok(
  $$select public.purge_expired_site_form_submissions('2026-12-01T00:00:00Z',0)$$,
  '22023', 'p_limit must be between 1 and 500',
  'zero-sized batches are rejected'
);
select throws_ok(
  $$select public.purge_expired_site_form_submissions('2026-12-01T00:00:00Z',501)$$,
  '22023', 'p_limit must be between 1 and 500',
  'oversized batches are rejected'
);

select is(
  public.purge_expired_site_form_submissions('2026-12-01T00:00:00Z',1),
  1,
  'first invocation deletes only one expired submission within its batch cap'
);
select ok(not exists(select 1 from public.site_form_submissions where id='e1e1e1e1-1111-4111-8111-111111111111'),
  'elapsed submitted-at retention deadline is enforced');
select ok(exists(select 1 from public.site_form_submissions where id='e2e2e2e2-2222-4222-8222-222222222222'),
  'future expiry is retained');
select ok(exists(select 1 from public.site_form_submissions where id='e3e3e3e3-3333-4333-8333-333333333333' and retention_anchor_pending),
  'manual-anchor pending submission is never auto-deleted');
select ok(exists(select 1 from public.site_form_submissions where id='e4e4e4e4-4444-4444-8444-444444444444'),
  'owner with an active account-deletion job is skipped');

select is(
  public.purge_expired_site_form_submissions('2026-12-01T00:00:00Z',500),
  0,
  'subsequent call does not delete future, pending, or deletion-locked records'
);

select * from finish();
rollback;
