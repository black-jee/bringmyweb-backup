-- BringMyWeb Production database preflight (READ ONLY).
-- Run against the intended Supabase project before any migration.
-- This file contains SELECT statements only. It does not install, repair, or mutate anything.
-- Review every result; zero application objects is an expected pre-install state.

-- 1. Confirm project connection and database engine.
select current_database() as database_name,
       current_user as current_user_name,
       session_user as session_user_name,
       current_setting('server_version') as server_version;

-- 2. Application object inventory. Supabase-managed schemas are excluded.
select n.nspname as schema_name,
       count(*) filter (where c.relkind in ('r','p')) as tables,
       count(*) filter (where c.relkind in ('v','m')) as views,
       count(*) filter (where c.relkind = 'S') as sequences,
       count(*) filter (where c.relkind in ('f','p')) as routines_or_partitions
from pg_namespace n
left join pg_class c on c.relnamespace = n.oid
where n.nspname in ('public','private')
group by n.nspname
order by n.nspname;

-- 3. Migration ledger presence and count without assuming the ledger exists.
select to_regclass('supabase_migrations.schema_migrations') as migration_ledger_relation;
select count(*) as migration_count
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'supabase_migrations'
  and c.relname = 'schema_migrations'
  and c.relkind in ('r','p');

-- 4. RLS posture of every application table.
select n.nspname as schema_name,
       c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced,
       pg_catalog.pg_get_userbyid(c.relowner) as owner
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public','private')
  and c.relkind in ('r','p')
order by n.nspname,c.relname;

-- 5. Effective high-risk table privileges for browser roles.
-- RLS does not restrict TRUNCATE or CREATE TRIGGER.
select n.nspname as schema_name,
       c.relname as table_name,
       has_table_privilege('anon',c.oid,'TRUNCATE') as anon_truncate,
       has_table_privilege('anon',c.oid,'TRIGGER') as anon_trigger,
       has_table_privilege('authenticated',c.oid,'TRUNCATE') as authenticated_truncate,
       has_table_privilege('authenticated',c.oid,'TRIGGER') as authenticated_trigger,
       has_table_privilege('anon',c.oid,'REFERENCES') as anon_references,
       has_table_privilege('authenticated',c.oid,'REFERENCES') as authenticated_references
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public','private')
  and c.relkind in ('r','p')
order by n.nspname,c.relname;

-- 6. Policies currently defined for application tables.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public','private')
order by schemaname,tablename,policyname;

-- 7. Default ACLs for application and Storage schemas.
-- Treat Supabase-managed Storage defaults separately; do not blanket-revoke platform ACLs.
select d.defaclrole::regrole::text as creator_role,
       coalesce(n.nspname,'<global>') as schema_name,
       d.defaclobjtype as object_type,
       d.defaclacl as default_acl
from pg_default_acl d
left join pg_namespace n on n.oid = d.defaclnamespace
where coalesce(n.nspname,'') in ('public','private','storage')
order by 1,2,3;

-- 8. Function security posture and effective browser EXECUTE.
select n.nspname as schema_name,
       p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public','private')
order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid);

-- 9. Non-internal application triggers.
select n.nspname as schema_name,
       c.relname as table_name,
       t.tgname as trigger_name,
       pg_get_triggerdef(t.oid,true) as trigger_definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where not t.tgisinternal
  and n.nspname in ('public','private')
order by n.nspname,c.relname,t.tgname;

-- 10. Auth and Storage baseline counts.
select (select count(*) from auth.users) as auth_users,
       (select count(*) from storage.buckets) as storage_buckets,
       (select count(*) from storage.objects) as storage_objects;

-- 11. Storage bucket visibility and limits.
select id,name,public,file_size_limit,allowed_mime_types
from storage.buckets
order by id;
