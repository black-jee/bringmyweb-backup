-- PROPOSAL TESTS — run only on a disposable local Supabase stack after
-- applying the Site Studio foundation and public entitlement proposal.
-- Never run this file against Testing001 or Production as a shortcut.
begin;
select no_plan();

select has_table('private', 'site_billing_enforcement_settings', 'private entitlement rollout settings exist');
select ok(
  (select relrowsecurity from pg_class where oid = 'private.site_billing_enforcement_settings'::regclass),
  'rollout settings RLS is enabled'
);
select is(
  (select public_enforcement_enabled from private.site_billing_enforcement_settings where singleton = true),
  true,
  'public enforcement is enabled by the final activation migration'
);
select ok(not has_table_privilege('anon', 'private.site_billing_enforcement_settings', 'SELECT'), 'anon cannot inspect rollout settings');
select ok(not has_table_privilege('authenticated', 'private.site_billing_enforcement_settings', 'SELECT'), 'authenticated cannot inspect rollout settings');
select ok(not has_table_privilege('service_role', 'private.site_billing_enforcement_settings', 'SELECT'), 'service role has no direct settings-table grant');

select has_function('public', 'site_project_has_public_entitlement', array['uuid']);
select ok(
  (select prosecdef and coalesce(proconfig, array[]::text[]) @> array['search_path=""']
     from pg_proc where oid = 'public.site_project_has_public_entitlement(uuid)'::regprocedure),
  'public entitlement predicate is SECURITY DEFINER with empty search_path'
);
select ok(has_function_privilege('anon', 'public.site_project_has_public_entitlement(uuid)', 'EXECUTE'), 'anon can use the boolean entitlement predicate in public RLS');
select ok(has_function_privilege('authenticated', 'public.site_project_has_public_entitlement(uuid)', 'EXECUTE'), 'authenticated can use the boolean entitlement predicate');
select ok(has_function_privilege('service_role', 'public.site_project_has_public_entitlement(uuid)', 'EXECUTE'), 'service role can use the entitlement predicate for the private asset proxy');
select ok(
  not exists (
    select 1
      from pg_proc p
      cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
     where p.oid = 'public.site_project_has_public_entitlement(uuid)'::regprocedure
       and acl.grantee = 0
       and acl.privilege_type = 'EXECUTE'
  ),
  'PUBLIC has no implicit predicate execution grant'
);

select ok(
  (select not prosecdef from pg_proc where oid = 'public.get_published_site(text)'::regprocedure),
  'published-site RPC remains SECURITY INVOKER'
);
select ok(
  exists (select 1 from pg_policies where schemaname='public' and tablename='site_projects'
    and policyname='public reads published site projects'
    and coalesce(qual,'') like '%site_project_has_public_entitlement%'),
  'public project RLS policy uses canonical entitlement predicate'
);
select ok(
  exists (select 1 from pg_policies where schemaname='public' and tablename='site_publications'
    and policyname='public reads published site publications'
    and coalesce(qual,'') like '%site_project_has_public_entitlement%'),
  'public publication RLS policy uses canonical entitlement predicate'
);
select ok(
  exists (select 1 from pg_policies where schemaname='public' and tablename='site_versions'
    and policyname='public reads only published site versions'
    and coalesce(qual,'') like '%site_project_has_public_entitlement%'),
  'public version RLS policy uses canonical entitlement predicate'
);
select ok(
  exists (select 1 from pg_policies where schemaname='public' and tablename='site_privacy_config_versions'
    and policyname='public reads only active publication privacy snapshots'
    and coalesce(qual,'') like '%site_project_has_public_entitlement%'),
  'public privacy snapshot RLS policy uses canonical entitlement predicate'
);

select has_function('private', 'enforce_site_submission_entitlement', array[]::text[]);
select ok(not has_function_privilege('anon', 'private.enforce_site_submission_entitlement()', 'EXECUTE'), 'anon cannot invoke submission trigger function');
select ok(not has_function_privilege('authenticated', 'private.enforce_site_submission_entitlement()', 'EXECUTE'), 'authenticated cannot invoke submission trigger function');
select ok(
  exists (select 1 from pg_trigger where tgrelid='public.site_enquiries'::regclass
    and tgname='site_enquiries_entitlement_gate' and not tgisinternal),
  'legacy enquiry inserts have the entitlement trigger'
);
select ok(
  exists (select 1 from pg_trigger where tgrelid='public.site_form_submissions'::regclass
    and tgname='site_form_submissions_entitlement_gate' and not tgisinternal),
  'unified form inserts have the entitlement trigger'
);

select has_function('public', 'expire_site_publication_entitlements', array['timestamptz','integer']);
select ok(
  (select prosecdef and coalesce(proconfig, array[]::text[]) @> array['search_path=""']
     from pg_proc where oid = 'public.expire_site_publication_entitlements(timestamptz,integer)'::regprocedure),
  'expiry worker is SECURITY DEFINER with empty search_path'
);
select ok(
  (select prorettype = 'integer'::regtype
     from pg_proc where oid = 'public.expire_site_publication_entitlements(timestamptz,integer)'::regprocedure),
  'expiry worker preserves its integer return contract for the existing cron schedule'
);
select ok(not has_function_privilege('anon', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'EXECUTE'), 'anon cannot run expiry worker');
select ok(not has_function_privilege('authenticated', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'EXECUTE'), 'authenticated cannot run expiry worker');
select ok(has_function_privilege('service_role', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'EXECUTE'), 'only service role can run expiry worker');

select * from finish();
rollback;
