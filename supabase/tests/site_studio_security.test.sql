-- Site Studio database security contract.
-- Run only against an isolated local Supabase stack after applying the full Site Studio foundation
-- plus all account-boundary and account-deletion migrations. Never target Production or Testing001.
begin;
select no_plan();

-- Required Site Studio relations.
select has_table('public', 'site_package_releases', 'package releases table exists');
select has_table('public', 'site_projects', 'projects table exists');
select has_table('public', 'site_drafts', 'drafts table exists');
select has_table('public', 'site_versions', 'versions table exists');
select has_table('public', 'site_publications', 'publications table exists');
select has_table('public', 'site_enquiries', 'enquiries table exists');

-- Every Site Studio application table must enforce RLS.
select ok((select relrowsecurity from pg_class where oid = 'public.site_package_releases'::regclass), 'package releases RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.site_projects'::regclass), 'projects RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.site_drafts'::regclass), 'drafts RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.site_versions'::regclass), 'versions RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.site_publications'::regclass), 'publications RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.site_enquiries'::regclass), 'enquiries RLS enabled');

-- Public RPC surface must exist.
select has_function('public', 'create_site_draft', array['text','text','text','integer','jsonb']);
select has_function('public', 'load_site_draft', array['uuid']);
select has_function('public', 'save_site_draft', array['uuid','bigint','text','text','integer','jsonb']);
select has_function('public', 'publish_site_version', array['uuid','bigint']);
select has_function('public', 'unpublish_site', array['uuid']);
select has_function('public', 'get_published_site', array['text']);
select has_function('public', 'submit_site_enquiry', array['text','text','text','text','text']);

-- Only narrow internal routines may run as SECURITY DEFINER.
select ok((select prosecdef from pg_proc where oid = 'private.create_site_draft_internal(text,text,text,integer,jsonb)'::regprocedure), 'internal create routine is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid = 'private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb)'::regprocedure), 'internal save routine is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid = 'private.publish_site_version_internal(uuid,bigint)'::regprocedure), 'internal publish routine is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid = 'private.unpublish_site_internal(uuid)'::regprocedure), 'internal unpublish routine is SECURITY DEFINER');
select ok((select prosecdef from pg_proc where oid = 'private.submit_site_enquiry_internal(text,text,text,text,text)'::regprocedure), 'internal enquiry routine is SECURITY DEFINER');

-- Public wrappers must remain SECURITY INVOKER.
select ok(not (select prosecdef from pg_proc where oid = 'public.create_site_draft(text,text,text,integer,jsonb)'::regprocedure), 'create wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.load_site_draft(uuid)'::regprocedure), 'load wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.save_site_draft(uuid,bigint,text,text,integer,jsonb)'::regprocedure), 'save wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.publish_site_version(uuid,bigint)'::regprocedure), 'publish wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.unpublish_site(uuid)'::regprocedure), 'unpublish wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.get_published_site(text)'::regprocedure), 'published-site wrapper is SECURITY INVOKER');
select ok(not (select prosecdef from pg_proc where oid = 'public.submit_site_enquiry(text,text,text,text,text)'::regprocedure), 'enquiry wrapper is SECURITY INVOKER');

-- Anonymous access is limited to the intended published-site surface.
select ok(has_column_privilege('anon', 'public.site_projects', 'name', 'SELECT'), 'anon can read published project name');
select ok(has_column_privilege('anon', 'public.site_projects', 'slug', 'SELECT'), 'anon can read published project slug');
select ok(not has_column_privilege('anon', 'public.site_projects', 'owner_user_id', 'SELECT'), 'anon cannot read project owner id');
select ok(has_column_privilege('anon', 'public.site_versions', 'document', 'SELECT'), 'anon can read published document column');
select ok(not has_table_privilege('anon', 'public.site_drafts', 'SELECT'), 'anon cannot read draft table');
select ok(not has_table_privilege('anon', 'public.site_enquiries', 'SELECT'), 'anon cannot read enquiry table');
select ok(has_table_privilege('authenticated', 'public.site_enquiries', 'SELECT'), 'authenticated owners can read enquiry table');
select ok(not has_table_privilege('anon', 'public.site_enquiries', 'INSERT'), 'anon cannot directly insert enquiries');
select ok(not has_table_privilege('anon', 'public.site_enquiries', 'UPDATE'), 'anon cannot update enquiries');
select ok(not has_table_privilege('authenticated', 'public.site_drafts', 'INSERT'), 'authenticated clients cannot bypass draft RPC write boundary');
select ok(not has_table_privilege('authenticated', 'public.site_versions', 'INSERT'), 'authenticated clients cannot directly insert immutable versions');

-- RPC execution grants must match the intended caller boundary.
select ok(has_function_privilege('anon', 'public.get_published_site(text)', 'EXECUTE'), 'anon can call published-site RPC');
select ok(has_function_privilege('anon', 'public.submit_site_enquiry(text,text,text,text,text)', 'EXECUTE'), 'anon can submit public enquiries');
select ok(not has_function_privilege('anon', 'public.create_site_draft(text,text,text,integer,jsonb)', 'EXECUTE'), 'anon cannot create drafts');
select ok(not has_function_privilege('anon', 'private.create_site_draft_internal(text,text,text,integer,jsonb)', 'EXECUTE'), 'anon cannot call private create routine');
select ok(has_function_privilege('authenticated', 'private.create_site_draft_internal(text,text,text,integer,jsonb)', 'EXECUTE'), 'authenticated can call internal create routine');
select ok(has_function_privilege('authenticated', 'private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb)', 'EXECUTE'), 'authenticated can call internal save routine');
select ok(has_function_privilege('authenticated', 'private.publish_site_version_internal(uuid,bigint)', 'EXECUTE'), 'authenticated can call internal publish routine');
select ok(has_function_privilege('authenticated', 'private.unpublish_site_internal(uuid)', 'EXECUTE'), 'authenticated can call internal unpublish routine');


-- Additional catalog assertions for ownership predicates, privileged routine search_path and rate-limit isolation.
select ok((
  select count(*) = 12
  from pg_policies
  where schemaname = 'public'
    and tablename in ('site_projects','site_drafts','site_versions','site_publications','site_enquiries')
    and policyname like 'owners %'
    and 'authenticated' = any(roles)
    and position('auth.uid' in coalesce(qual, '') || ' ' || coalesce(with_check, '')) > 0
    and position('owner_user_id' in coalesce(qual, '') || ' ' || coalesce(with_check, '')) > 0
), 'all twelve owner policies bind the authenticated identity to owner_user_id');

select ok((
  select count(*) = 5
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private'
    and p.proname in (
      'create_site_draft_internal',
      'save_site_draft_internal',
      'publish_site_version_internal',
      'unpublish_site_internal',
      'submit_site_enquiry_internal'
    )
    and p.prosecdef
    and coalesce(p.proconfig, array[]::text[]) @> array['search_path=""']
), 'all five private SECURITY DEFINER routines pin an empty search_path');

select ok((
  select count(*) = 7
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'create_site_draft','load_site_draft','save_site_draft',
      'publish_site_version','unpublish_site','get_published_site',
      'submit_site_enquiry'
    )
    and not p.prosecdef
    and coalesce(p.proconfig, array[]::text[]) @> array['search_path=public, pg_temp']
), 'all seven public RPC wrappers are invoker functions with a pinned search_path');

select has_table('private', 'site_enquiry_rate_limits', 'private enquiry rate-limit table exists');
select ok((select relrowsecurity from pg_class where oid = 'private.site_enquiry_rate_limits'::regclass), 'private enquiry rate-limit table has RLS enabled');
select ok(not has_table_privilege('anon', 'private.site_enquiry_rate_limits', 'SELECT'), 'anon cannot read private enquiry rate limits');
select ok(not has_table_privilege('authenticated', 'private.site_enquiry_rate_limits', 'SELECT'), 'authenticated cannot read private enquiry rate limits');
select ok(not has_table_privilege('anon', 'private.site_enquiry_rate_limits', 'INSERT'), 'anon cannot directly write private enquiry rate limits');
select ok(not has_table_privilege('authenticated', 'private.site_enquiry_rate_limits', 'INSERT'), 'authenticated cannot directly write private enquiry rate limits');
select ok(has_function_privilege('anon', 'private.submit_site_enquiry_internal(text,text,text,text,text)', 'EXECUTE'), 'anon can reach only the intended internal enquiry routine through its invoker wrapper');
select ok(not has_function_privilege('anon', 'private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb)', 'EXECUTE'), 'anon cannot call internal save routine');
select ok(not has_function_privilege('anon', 'private.publish_site_version_internal(uuid,bigint)', 'EXECUTE'), 'anon cannot call internal publish routine');
select ok(not has_function_privilege('anon', 'private.unpublish_site_internal(uuid)', 'EXECUTE'), 'anon cannot call internal unpublish routine');

-- Storage bucket and owner-scoped mutation policies must be installed.
select has_table('storage', 'buckets', 'Supabase Storage catalog exists');
select ok(exists(select 1 from storage.buckets where id = 'site-studio-assets' and public = true), 'Site Studio image bucket is intentionally public-read');
select ok(exists(select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'site studio owners upload assets for their own sites' and cmd = 'INSERT'), 'owner-scoped asset upload policy exists');
select ok(not exists(select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'site studio owners delete assets for their own sites' and cmd = 'DELETE'), 'browser asset deletion is delegated to the trusted cleanup handler');


select ok(exists(
  select 1 from storage.buckets
  where id = 'site-studio-assets'
    and public = true
    and file_size_limit = 5242880
    and cardinality(allowed_mime_types) = 4
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
), 'Site Studio bucket is public-read with the exact 5 MiB image allowlist');

select ok(exists(
  select 1 from pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'site studio owners upload assets for their own sites'
    and cmd = 'INSERT'
    and position('split_part(objects.name' in with_check) > 0
    and position('owner_user_id' in with_check) > 0
    and position('auth.uid' in with_check) > 0
), 'asset upload policy checks the qualified project path and authenticated owner');

select ok(not exists(
  select 1 from pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'site studio owners delete assets for their own sites'
    and cmd = 'DELETE'
), 'legacy asset bucket has no browser DELETE policy');

-- Suspended/banned accounts must be blocked at every Site Studio write boundary.
select ok((
  select count(*) = 4
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private'
    and p.proname in (
      'create_site_draft_internal',
      'save_site_draft_internal',
      'publish_site_version_internal',
      'unpublish_site_internal'
    )
    and position('private.is_active_account_for_write' in pg_get_functiondef(p.oid)) > 0
), 'all four Site Studio write routines enforce the active-account predicate');

select ok(exists(
  select 1 from pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'site studio owners upload assets for their own sites'
    and cmd = 'INSERT'
    and position('private.is_active_account_for_write' in coalesce(with_check, '')) > 0
    and position('owner_user_id' in coalesce(with_check, '')) > 0
), 'Site Studio asset uploads require an active account and project ownership');

select ok(not exists(
  select 1 from pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and cmd = 'DELETE'
    and coalesce(qual, '') || ' ' || coalesce(with_check, '') ~ 'site-studio-assets'
), 'Site Studio asset deletion cannot bypass the persisted service-role cleanup manifest');

select ok((
  select count(*) = 12
  from pg_policies
  where schemaname = 'public'
    and tablename in ('site_projects','site_drafts','site_versions','site_publications','site_enquiries')
    and policyname like 'owners %'
    and 'authenticated' = any(roles)
    and position('private.is_active_account' in coalesce(qual, '') || ' ' || coalesce(with_check, '')) > 0
), 'all twelve Site Studio owner RLS policies reject inactive accounts');

select ok(has_function_privilege('authenticated', 'private.is_active_account()', 'EXECUTE'), 'authenticated Site Studio callers can evaluate the active-account predicate');
select ok(not has_function_privilege('anon', 'private.is_active_account()', 'EXECUTE'), 'anonymous callers cannot execute the active-account predicate');
select ok((
  select prosecdef
  from pg_proc
  where oid = 'private.is_active_account()'::regprocedure
), 'active-account helper is SECURITY DEFINER');
select ok((
  select coalesce(proconfig, array[]::text[]) @> array['search_path=""']
  from pg_proc
  where oid = 'private.is_active_account()'::regprocedure
), 'active-account helper pins an empty search_path');
select ok((
  select position('banned_until' in pg_get_functiondef('private.is_active_account()'::regprocedure)) > 0
     and position('account_suspended' in pg_get_functiondef('private.is_active_account()'::regprocedure)) > 0
), 'active-account helper checks Auth bans and suspension metadata');

-- Authenticated writes and account-deletion preparation share one transaction lock.
select has_function('private', 'is_active_account_for_write', array[]::text[]);
select ok(has_function_privilege('authenticated', 'private.is_active_account_for_write()', 'EXECUTE'), 'authenticated write policies can evaluate the serialized active-account guard');
select ok(not has_function_privilege('anon', 'private.is_active_account_for_write()', 'EXECUTE'), 'anonymous callers cannot execute the serialized active-account guard');
select ok((
  select p.provolatile = 'v'
     and p.prosecdef
     and coalesce(p.proconfig, array[]::text[]) @> array['search_path=""']
     and position('pg_advisory_xact_lock' in pg_get_functiondef(p.oid)) > 0
     and position('hashtextextended' in pg_get_functiondef(p.oid)) > 0
     and position('private.is_active_account' in pg_get_functiondef(p.oid)) > 0
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname = 'is_active_account_for_write'
), 'write guard takes the per-user transaction lock before checking account status');
select ok((
  select position('pg_advisory_xact_lock' in pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure)) > 0
     and position('hashtextextended' in pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure)) > 0
), 'account deletion preparation uses the same advisory-lock mechanism');

-- Account deletion must clean both private payment evidence and public Site Studio assets.
select has_table('private', 'account_deletion_jobs', 'private account-deletion job table exists');
select has_column('private', 'account_deletion_jobs', 'site_asset_paths', 'account-deletion jobs retain Site Studio asset paths');
select has_function('public', 'prepare_site_asset_deletion', array['uuid']);
select ok(has_function_privilege('service_role', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE'), 'only service_role can prepare Site Studio asset cleanup');
select ok(not has_function_privilege('anon', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE'), 'anon cannot prepare Site Studio asset cleanup');
select ok(not has_function_privilege('authenticated', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE'), 'authenticated cannot prepare Site Studio asset cleanup');
select ok((select prosecdef from pg_proc where oid = 'public.prepare_site_asset_deletion(uuid)'::regprocedure), 'Site Studio asset cleanup routine is SECURITY DEFINER');
select ok((select coalesce(proconfig, array[]::text[]) @> array['search_path=""'] from pg_proc where oid = 'public.prepare_site_asset_deletion(uuid)'::regprocedure), 'Site Studio asset cleanup routine pins an empty search_path');
select ok((
  select position('site-studio-assets' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure)) > 0
     and position('site-studio-assets-private' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure)) > 0
     and position('site_projects' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure)) > 0
     and position('private:' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure)) > 0
), 'Site Studio account deletion collects owner-scoped paths from both public and private buckets');

-- Post-Auth-removal retry must read the durable manifests and stay service-role-only.
select ok(has_function_privilege('service_role', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE'),
  'service_role can resume account deletion after Auth removal');
select ok(not has_function_privilege('authenticated', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE'),
  'authenticated users cannot resume account deletion');
select ok(not has_function_privilege('anon', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE'),
  'anonymous users cannot resume account deletion');
select ok((select prosecdef from pg_proc where oid = 'public.resume_account_deletion_storage(uuid)'::regprocedure),
  'post-Auth deletion resume function is SECURITY DEFINER');
select ok((select coalesce(proconfig, array[]::text[]) @> array['search_path=""']
  from pg_proc where oid = 'public.resume_account_deletion_storage(uuid)'::regprocedure),
  'post-Auth deletion resume function pins an empty search_path');
select ok((
  select position('auth.users' in pg_get_functiondef('public.resume_account_deletion_storage(uuid)'::regprocedure)) > 0
     and position('account_deletion_jobs' in pg_get_functiondef('public.resume_account_deletion_storage(uuid)'::regprocedure)) > 0
     and position('object_paths' in pg_get_functiondef('public.resume_account_deletion_storage(uuid)'::regprocedure)) > 0
     and position('site_asset_paths' in pg_get_functiondef('public.resume_account_deletion_storage(uuid)'::regprocedure)) > 0
     and position('auth.jwt' in pg_get_functiondef('public.resume_account_deletion_storage(uuid)'::regprocedure)) > 0
), 'post-Auth deletion resume reads both persisted Storage manifests only after Auth removal');

select * from finish();
rollback;
