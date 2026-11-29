-- Storage isolation, trusted cleanup and retained-history contract.
-- Runs only against the clean local Supabase database created by manual validation.
begin;
select no_plan();

select has_table('storage','buckets','Supabase bucket catalog is present');
select has_table('storage','objects','Supabase object catalog is present');

select ok(exists(
  select 1 from storage.buckets
  where id='site-studio-assets' and public=true
    and file_size_limit=5242880
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
), 'legacy Site Studio bucket remains intentionally public with a strict image allowlist');

select ok(exists(
  select 1 from storage.buckets
  where id='site-studio-assets-private' and public=false
    and file_size_limit=3145728
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
), 'Preview Site Studio bucket is private with a 3 MiB image limit');

select ok(exists(
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and policyname='site studio owners upload assets for their own sites'
    and cmd='INSERT'
    and position('owner_user_id' in coalesce(with_check,''))>0
    and position('auth.uid' in coalesce(with_check,''))>0
    and position('private.is_active_account_for_write' in coalesce(with_check,''))>0
), 'legacy uploads require owner identity and the serialized active-account write guard');

select ok(exists(
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and policyname='site studio owners upload private assets for their own sites'
    and cmd='INSERT'
    and position('owner_user_id' in coalesce(with_check,''))>0
    and position('auth.uid' in coalesce(with_check,''))>0
    and position('private.is_active_account_for_write' in coalesce(with_check,''))>0
), 'private Preview uploads require owner identity and the serialized active-account write guard');

select ok(exists(
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and policyname='site studio owners read private assets for their own sites'
    and cmd='SELECT'
    and position('owner_user_id' in coalesce(qual,''))>0
    and position('auth.uid' in coalesce(qual,''))>0
), 'private Preview object reads are owner-scoped');

select ok(not exists(
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and cmd='DELETE'
    and (
      coalesce(qual,'') || ' ' || coalesce(with_check,'')
    ) ~ 'site-studio-assets(-private)?'
), 'browser Storage DELETE policies are absent for both Site Studio buckets');

select ok(not exists(
  select 1 from pg_policies
  where schemaname='storage' and tablename='objects'
    and cmd='UPDATE'
    and (
      coalesce(qual,'') || ' ' || coalesce(with_check,'')
    ) ~ 'site-studio-assets(-private)?'
), 'browser Storage UPDATE policies are absent; uploads must not depend on upsert');

select ok(not has_table_privilege('anon','storage.objects','INSERT'), 'anon cannot directly insert Storage objects');
select ok(not has_table_privilege('anon','storage.objects','UPDATE'), 'anon cannot directly update Storage objects');
select ok(not has_table_privilege('anon','storage.objects','DELETE'), 'anon cannot directly delete Storage objects');
select ok(not has_table_privilege('authenticated','storage.objects','DELETE'), 'authenticated owners cannot bypass the trusted Storage cleanup path');

select has_function('public','prepare_site_asset_deletion',array['uuid']);
select has_function('public','prepare_account_deletion',array['uuid']);
select has_function('public','resume_account_deletion_storage',array['uuid']);
select has_function('public','complete_account_deletion_storage',array['uuid']);

select ok(
  position('site-studio-assets' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure))>0
  and position('site-studio-assets-private' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure))>0
  and position('private:' in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure))>0,
  'deletion manifest includes both public and private buckets with an explicit private-bucket marker'
);

select ok(
  has_function_privilege('service_role','public.prepare_site_asset_deletion(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.prepare_site_asset_deletion(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.prepare_site_asset_deletion(uuid)','EXECUTE'),
  'only service_role can prepare Site Studio Storage cleanup'
);

select ok(
  has_function_privilege('service_role','public.resume_account_deletion_storage(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.resume_account_deletion_storage(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.resume_account_deletion_storage(uuid)','EXECUTE'),
  'only service_role can resume persisted cleanup after Auth removal'
);

select ok(
  has_function_privilege('service_role','public.complete_account_deletion_storage(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.complete_account_deletion_storage(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.complete_account_deletion_storage(uuid)','EXECUTE'),
  'only service_role can clear the deletion barrier'
);

select ok(
  position('auth.users' in pg_get_functiondef('public.complete_account_deletion_storage(uuid)'::regprocedure))>0
  and position('pg_advisory_xact_lock' in pg_get_functiondef('public.complete_account_deletion_storage(uuid)'::regprocedure))>0,
  'deletion barrier can be cleared only after Auth identity absence under the owner lock'
);

select ok(not exists(
  select 1 from pg_constraint
  where contype='f'
    and conrelid in (
      'private.site_account_trial_claims'::regclass,
      'private.site_publishing_orders'::regclass,
      'private.site_test_payment_orders'::regclass,
      'public.platform_finance_entries'::regclass
    )
    and confrelid in ('auth.users'::regclass,'public.site_projects'::regclass)
), 'historical payment and trial rows do not cascade away with Auth users or Site Studio projects');

select ok(exists(
  select 1 from pg_constraint
  where conrelid='private.site_test_payment_webhook_events'::regclass
    and conname='site_test_payment_webhook_events_order_id_fkey'
    and confdeltype='r'
), 'Test Mode webhook evidence retains its order reference with ON DELETE RESTRICT');

select ok(exists(
  select 1 from pg_trigger
  where tgrelid='public.site_projects'::regclass
    and tgname='detach_site_test_payment_fixture_before_project_delete'
    and not tgisinternal
), 'fixture owner/project pointers are detached by a project-delete trigger');

select ok(
  position('fixture_owner_user_id' in pg_get_functiondef('private.detach_site_test_payment_fixture_before_project_delete()'::regprocedure))>0
  and position('fixture_project_id' in pg_get_functiondef('private.detach_site_test_payment_fixture_before_project_delete()'::regprocedure))>0,
  'fixture detach trigger clears both paired references atomically'
);

select * from finish();
rollback;
