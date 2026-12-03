-- WEBSITE PROBLEM REPORTS — READ-ONLY TESTING001 PREFLIGHT
-- Safe to execute with the Supabase SQL read-only tool. This file contains SELECTs only.
-- It does not install extensions, create objects, schedule jobs, or modify data.

with checks as (
  select
    'site_projects table exists'::text as check_name,
    to_regclass('public.site_projects') is not null as passed,
    'Required published-site lookup source'::text as detail
  union all
  select
    'site_publications table exists',
    to_regclass('public.site_publications') is not null,
    'Required published-site lookup source'
  union all
  select
    'site_versions table exists',
    to_regclass('public.site_versions') is not null,
    'Required published version lookup source'
  union all
  select
    'published lookup columns exist',
    (
      select count(*) = 6
      from information_schema.columns
      where (table_schema, table_name, column_name) in (
        ('public','site_projects','id'),
        ('public','site_projects','slug'),
        ('public','site_projects','status'),
        ('public','site_publications','project_id'),
        ('public','site_publications','version_id'),
        ('public','site_versions','project_id')
      )
    )
    and exists (
      select 1 from information_schema.columns
      where table_schema='public' and table_name='site_publications' and column_name='is_published'
    )
    and exists (
      select 1 from information_schema.columns
      where table_schema='public' and table_name='site_versions' and column_name='id'
    ),
    'Confirms exact columns used by the draft intake lookup'
  union all
  select
    'legacy platform-owner helper exists',
    to_regprocedure('private.is_platform_owner_aal2()') is not null,
    'Required owner-role authorization helper; the legacy function name does not require AAL2'
  union all
  select
    'active account helper exists',
    to_regprocedure('private.is_active_account()') is not null,
    'Required account-state authorization helper'
  union all
  select
    'private schema exists',
    exists(select 1 from information_schema.schemata where schema_name='private'),
    'Storage remains outside the exposed public schema'
  union all
  select
    'pg_cron is installed',
    exists(select 1 from pg_extension where extname='pg_cron'),
    'Required for the proposed scheduled retention cleanup'
  union all
  select
    'cron job catalog is readable',
    to_regclass('cron.job') is not null,
    'Required to make the cleanup schedule idempotent'
  union all
  select
    'pgcrypto is installed',
    exists(select 1 from pg_extension where extname='pgcrypto'),
    'Required for UUID/crypto functions already used by the project'
  union all
  select
    'pgTAP is available in extension catalogue',
    exists(select 1 from pg_available_extensions where name='pgtap'),
    'Local test runner can install pgTAP in its disposable test database'
  union all
  select
    'pg_cron schedule signature exists',
    to_regprocedure('cron.schedule(text,text,text)') is not null,
    'The migration calls the named three-argument cron.schedule overload'
  union all
  select
    'auth user fixture columns exist',
    (
      select count(*) = 11
      from information_schema.columns
      where table_schema = 'auth' and table_name = 'users'
        and column_name in (
          'id','aud','role','email','encrypted_password','email_confirmed_at',
          'raw_app_meta_data','raw_user_meta_data','created_at','updated_at','banned_until'
        )
    ),
    'Confirms every auth.users field used by disposable pgTAP fixtures'
  union all
  select
    'owner profile fixture shape is compatible',
    (
      select count(*) = 3
      from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles'
        and column_name in ('id','display_name','platform_role')
    )
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles'
        and column_name = 'created_at' and column_default is not null
    )
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles'
        and column_name = 'updated_at' and column_default is not null
    )
    and exists (
      select 1 from pg_constraint
      where conrelid = 'public.profiles'::regclass
        and conname = 'profiles_platform_role_check'
        and pg_get_constraintdef(oid) like '%organizer%'
        and pg_get_constraintdef(oid) like '%owner%'
    ),
    'Confirms pgTAP can create owner and organizer fixtures using the supplied profile columns'
  union all
  select
    'pending deletion fixture shape is compatible',
    (
      select count(*) = 2
      from information_schema.columns
      where table_schema = 'private' and table_name = 'account_deletion_jobs'
        and column_name in ('user_id','object_paths')
    )
    and exists (
      select 1 from pg_constraint
      where conrelid = 'private.account_deletion_jobs'::regclass
        and contype = 'p'
        and pg_get_constraintdef(oid) = 'PRIMARY KEY (user_id)'
    )
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'private' and table_name = 'account_deletion_jobs'
        and column_name = 'object_paths' and udt_name = '_text'
    ),
    'Confirms the pending-deletion fixture can use ON CONFLICT (user_id) and a text array'
  union all
  select
    'report tables are not already present',
    to_regclass('private.platform_problem_reports') is null
      and to_regclass('private.platform_problem_report_events') is null
      and to_regclass('private.platform_problem_report_rate_limits') is null,
    'Prevents an accidental duplicate-object migration'
  union all
  select
    'report RPC names are unused',
    to_regprocedure('public.submit_platform_problem_report(text,text,text,text,text,text)') is null
      and to_regprocedure('public.list_platform_problem_reports(text,text,integer,timestamp with time zone)') is null
      and to_regprocedure('public.get_platform_problem_report(uuid)') is null
      and to_regprocedure('public.update_platform_problem_report_status(uuid,text)') is null
      and to_regprocedure('public.delete_platform_problem_report(uuid)') is null,
    'Prevents replacing an existing API function'
  union all
  select
    'report retention job name is unused',
    not exists(select 1 from cron.job where jobname='platform-problem-reports-retention'),
    'The migration can create this named schedule without replacing an unrelated job'
)
select check_name, passed, detail
from checks
order by passed asc, check_name asc;
