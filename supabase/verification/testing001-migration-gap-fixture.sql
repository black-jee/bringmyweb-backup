-- DISPOSABLE PostgreSQL fixture only. Never run against a hosted project.
\set ON_ERROR_STOP on
do $$ begin if current_database()<>'fixture' or current_setting('server_version_num')::int not between 170000 and 179999 then raise exception 'fixture only'; end if; end $$;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema private;
create table auth.users(id uuid primary key,banned_until timestamptz,raw_app_meta_data jsonb);
create table public.profiles(id uuid primary key,platform_role text);
create table private.account_deletion_jobs(user_id uuid primary key);
create table public.site_form_submissions(id uuid primary key,owner_user_id uuid not null,expires_at timestamptz,retention_anchor_pending boolean not null);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role',true),'') $$;
create function private.is_active_account() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from auth.users u where u.id=(select auth.uid()) and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs job where job.user_id=u.id)) $$;
create function private.is_platform_owner() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.platform_role='owner') $$;
revoke all on function private.is_platform_owner() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_platform_owner() to authenticated;
\ir ../migrations/20261201050000_enforce_active_platform_owner_authorization.sql
\ir ../migrations/20261201100000_site_form_submission_retention_purge.sql
insert into auth.users values ('11111111-1111-4111-8111-111111111111',null,'{}'),('22222222-2222-4222-8222-222222222222',null,'{}');
insert into public.profiles values ('11111111-1111-4111-8111-111111111111','owner'),('22222222-2222-4222-8222-222222222222','member');
set request.jwt.claim.sub='11111111-1111-4111-8111-111111111111';
set role authenticated;
do $$ begin if not private.is_platform_owner() then raise exception 'active owner denied'; end if; end $$;
reset role;
update auth.users set raw_app_meta_data='{"account_suspended":true}' where id='11111111-1111-4111-8111-111111111111';
set role authenticated;
do $$ begin if private.is_platform_owner() then raise exception 'suspended owner allowed'; end if; end $$;
reset role;
update auth.users set raw_app_meta_data='{}',banned_until=now()+interval '1 day' where id='11111111-1111-4111-8111-111111111111';
set role authenticated;
do $$ begin if private.is_platform_owner() then raise exception 'banned owner allowed'; end if; end $$;
reset role;
update auth.users set banned_until=null where id='11111111-1111-4111-8111-111111111111';
insert into private.account_deletion_jobs values ('11111111-1111-4111-8111-111111111111');
set role authenticated;
do $$ begin if private.is_platform_owner() then raise exception 'deletion pending owner allowed'; end if; end $$;
set request.jwt.claim.sub='22222222-2222-4222-8222-222222222222';
do $$ begin if private.is_platform_owner() then raise exception 'member allowed'; end if; end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','private.is_platform_owner()','EXECUTE') or not has_function_privilege('authenticated','private.is_platform_owner()','EXECUTE') then raise exception 'owner ACL changed'; end if;
 if has_function_privilege('anon','public.purge_expired_site_form_submissions(timestamptz,integer)','EXECUTE') or has_function_privilege('authenticated','public.purge_expired_site_form_submissions(timestamptz,integer)','EXECUTE') or not has_function_privilege('service_role','public.purge_expired_site_form_submissions(timestamptz,integer)','EXECUTE') then raise exception 'retention ACL invalid'; end if;
end $$;
insert into public.site_form_submissions values
 ('30000000-0000-4000-8000-000000000001','22222222-2222-4222-8222-222222222222','2026-12-01',false),
 ('30000000-0000-4000-8000-000000000002','22222222-2222-4222-8222-222222222222','2026-12-02',false),
 ('30000000-0000-4000-8000-000000000003','22222222-2222-4222-8222-222222222222','2027-01-01',false),
 ('30000000-0000-4000-8000-000000000004','22222222-2222-4222-8222-222222222222','2026-12-01',true),
 ('30000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','2026-12-01',false);
set role service_role;
set request.jwt.claim.role='authenticated';
do $$ begin begin perform public.purge_expired_site_form_submissions('2026-12-07',1); raise exception 'nonservice JWT accepted'; exception when insufficient_privilege then null; end; end $$;
set request.jwt.claim.role='service_role';
do $$ begin
 begin perform public.purge_expired_site_form_submissions('2026-12-07',501); raise exception 'oversized batch accepted'; exception when invalid_parameter_value then null; end;
 if public.purge_expired_site_form_submissions('2026-12-07',1)<>1 then raise exception 'bounded purge failed'; end if;
 if public.purge_expired_site_form_submissions('2026-12-07',500)<>1 then raise exception 'remaining eligible purge failed'; end if;
 if public.purge_expired_site_form_submissions('2026-12-07',500)<>0 then raise exception 'protected submissions purged'; end if;
end $$;
reset role;
do $$ begin if (select count(*) from public.site_form_submissions)<>3 or exists(select 1 from public.site_form_submissions where id in ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002')) then raise exception 'retention result mismatch'; end if; end $$;
select 'PASS: isolated owner guard and bounded retention SQL';
