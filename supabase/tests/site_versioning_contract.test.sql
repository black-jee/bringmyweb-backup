-- Site Studio-only database contract tests.
-- No legacy event, organizer, registration, or payment-evidence dependencies.
-- Run against the disposable local Supabase stack after the canonical migrations.
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

select ok(to_regclass('public.site_package_releases') is not null,'Site Studio package release registry exists');
select ok(to_regclass('public.site_projects') is not null,'Site Studio project table exists');
select ok(to_regclass('public.site_drafts') is not null,'Site Studio draft table exists');
select ok(to_regclass('public.site_versions') is not null,'Site Studio immutable version table exists');
select ok(to_regclass('public.site_publications') is not null,'Site Studio publication pointer exists');
select ok(to_regclass('public.site_enquiries') is not null,'Site Studio private enquiry inbox exists');

select ok((
  select bool_and(c.relrowsecurity)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname in
    ('site_package_releases','site_projects','site_drafts','site_versions','site_publications','site_enquiries')
), 'RLS is enabled on every Site Studio table');

select ok(not exists (
  select 1 from pg_constraint c
  where c.contype='f'
    and c.conrelid in ('public.site_projects'::regclass,'public.site_drafts'::regclass,
      'public.site_versions'::regclass,'public.site_publications'::regclass,'public.site_enquiries'::regclass)
    and c.confrelid in ('public.events'::regclass,'public.organizers'::regclass,'public.registrations'::regclass)
), 'Site Studio has no foreign keys to legacy event, organizer, or registration tables');

select ok(has_table_privilege('authenticated','public.site_projects','select'),'authenticated users can read their own projects through RLS');
select ok(has_table_privilege('authenticated','public.site_drafts','select'),'authenticated users can read their own drafts through RLS');
select ok(has_table_privilege('authenticated','public.site_versions','select'),'authenticated users can read their own version history through RLS');
select ok(has_table_privilege('authenticated','public.site_publications','select'),'authenticated users can read their own publication state through RLS');
select ok(has_table_privilege('authenticated','public.site_enquiries','select'),'authenticated users can read their own enquiries through RLS');

select ok(not has_table_privilege('authenticated','public.site_projects','insert')
  and not has_table_privilege('authenticated','public.site_projects','update')
  and not has_table_privilege('authenticated','public.site_projects','delete'),
  'project writes are available only through the validated RPC boundary');
select ok(not has_table_privilege('authenticated','public.site_drafts','insert')
  and not has_table_privilege('authenticated','public.site_drafts','update')
  and not has_table_privilege('authenticated','public.site_drafts','delete'),
  'draft writes are available only through the revision-checked RPC boundary');
select ok(not has_table_privilege('authenticated','public.site_versions','insert')
  and not has_table_privilege('authenticated','public.site_versions','update')
  and not has_table_privilege('authenticated','public.site_versions','delete'),
  'immutable version rows cannot be directly mutated by clients');
select ok(not has_table_privilege('authenticated','public.site_publications','insert')
  and not has_table_privilege('authenticated','public.site_publications','update')
  and not has_table_privilege('authenticated','public.site_publications','delete'),
  'publication pointer writes are available only through the publish RPC');
select ok(not has_table_privilege('authenticated','public.site_enquiries','insert')
  and not has_table_privilege('authenticated','public.site_enquiries','update')
  and not has_table_privilege('authenticated','public.site_enquiries','delete'),
  'enquiry records cannot be directly written or altered by browser clients');

select ok(not has_table_privilege('anon','public.site_drafts','select')
  and not has_table_privilege('anon','public.site_enquiries','select'),
  'anonymous visitors cannot query private drafts or enquiries');
select ok(not has_column_privilege('anon','public.site_projects','owner_user_id','select')
  and not has_column_privilege('anon','public.site_publications','owner_user_id','select')
  and not has_column_privilege('anon','public.site_versions','owner_user_id','select'),
  'anonymous visitors cannot read owner identifiers');
select ok(has_column_privilege('anon','public.site_projects','name','select')
  and has_column_privilege('anon','public.site_versions','document','select'),
  'anonymous visitors can read only the public fields needed for published rendering');
select ok(not has_table_privilege('anon','public.site_projects','insert')
  and not has_table_privilege('anon','public.site_versions','insert')
  and not has_table_privilege('anon','public.site_publications','insert'),
  'anonymous visitors cannot create or mutate Site Studio records');

select ok(to_regprocedure('public.create_site_draft(text,text,text,integer,jsonb)') is not null,'create-site-draft RPC exists');
select ok(to_regprocedure('public.load_site_draft(uuid)') is not null,'load-site-draft RPC exists');
select ok(to_regprocedure('public.save_site_draft(uuid,bigint,text,text,integer,jsonb)') is not null,'save-site-draft RPC exists');
select ok(to_regprocedure('public.publish_site_version(uuid,bigint)') is not null,'publish-site-version RPC exists');
select ok(to_regprocedure('public.unpublish_site(uuid)') is not null,'unpublish-site RPC exists');
select ok(to_regprocedure('public.get_published_site(text)') is not null,'public published-site renderer RPC exists');
select ok(to_regprocedure('public.submit_site_enquiry(text,text,text,text,text)') is not null,'public site-enquiry submission RPC exists');
select ok(has_function_privilege('anon','public.submit_site_enquiry(text,text,text,text,text)','execute')
  and has_function_privilege('authenticated','public.submit_site_enquiry(text,text,text,text,text)','execute')
  and not exists (
    select 1 from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    where p.oid='public.submit_site_enquiry(text,text,text,text,text)'::regprocedure
      and acl.grantee=0 and acl.privilege_type='EXECUTE'
  ),
  'visitors can submit enquiries only through the bounded public RPC');
select ok(exists (
  select 1 from storage.buckets
  where id='site-studio-assets' and public=true and file_size_limit=5242880
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
), 'Site Studio image bucket is public-read with a 5 MB allow-listed image policy');
select ok(exists (
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and policyname='site studio owners upload assets for their own sites'
    and cmd='INSERT'
    and position('split_part(objects.name' in coalesce(with_check,''))>0
), 'asset upload policy scopes paths to the owning Site Studio project');
select ok(not exists (
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and policyname='site studio owners delete assets for their own sites'
    and cmd='DELETE'
), 'browser deletion is denied; managed assets are removed through the trusted Storage API');

select ok(not has_table_privilege('anon','private.site_enquiry_rate_limits','select')
  and not has_table_privilege('authenticated','private.site_enquiry_rate_limits','select')
  and not has_table_privilege('anon','public.site_enquiries','insert'),
  'rate-limit state and enquiry writes remain inaccessible to browser table clients');

select ok(has_function_privilege('authenticated','public.create_site_draft(text,text,text,integer,jsonb)','execute')
  and not has_function_privilege('anon','public.create_site_draft(text,text,text,integer,jsonb)','execute'),
  'only authenticated users can create private drafts');
select ok(has_function_privilege('authenticated','public.load_site_draft(uuid)','execute')
  and not has_function_privilege('anon','public.load_site_draft(uuid)','execute'),
  'only authenticated users can load private drafts');
select ok(has_function_privilege('authenticated','public.save_site_draft(uuid,bigint,text,text,integer,jsonb)','execute')
  and not has_function_privilege('anon','public.save_site_draft(uuid,bigint,text,text,integer,jsonb)','execute'),
  'only authenticated users can save private drafts');
select ok(has_function_privilege('authenticated','public.publish_site_version(uuid,bigint)','execute')
  and not has_function_privilege('anon','public.publish_site_version(uuid,bigint)','execute'),
  'only authenticated users can publish their sites');
select ok(has_function_privilege('authenticated','public.unpublish_site(uuid)','execute')
  and not has_function_privilege('anon','public.unpublish_site(uuid)','execute'),
  'only authenticated users can unpublish their sites');
select ok(has_function_privilege('anon','public.get_published_site(text)','execute')
  and has_function_privilege('authenticated','public.get_published_site(text)','execute'),
  'published-site renderer is available to visitors and signed-in owners');

select ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in
    ('create_site_draft','save_site_draft','publish_site_version','unpublish_site','get_published_site','submit_site_enquiry')
    and p.prosecdef
), 'public Site Studio API wrappers are SECURITY INVOKER');

select ok((
  select count(*)=4
    and bool_and(p.prosecdef)
    and bool_and(coalesce(p.proconfig,array[]::text[]) @> array['search_path=""'])
    and bool_and(not exists (
      select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
      where acl.grantee=0 and acl.privilege_type='EXECUTE'
    ))
    and bool_and(has_function_privilege('authenticated',p.oid,'execute'))
    and bool_and(not has_function_privilege('anon',p.oid,'execute'))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='private' and p.proname in
    ('create_site_draft_internal','save_site_draft_internal','publish_site_version_internal','unpublish_site_internal')
), 'private write routines use empty search_path, explicit authenticated grants and no PUBLIC execution');

select ok((
  select position('on conflict on constraint site_publications_pkey' in lower(pg_get_functiondef(
    'private.publish_site_version_internal(uuid,bigint)'::regprocedure
  ))) > 0
    and position('on conflict (project_id)' in lower(pg_get_functiondef(
      'private.publish_site_version_internal(uuid,bigint)'::regprocedure
    ))) = 0
), 'publication upsert avoids ambiguity with the project_id output parameter');

select * from finish();
rollback;
