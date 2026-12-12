create role anon;create role authenticated;create role service_role;create schema auth;create schema private;
create table auth.users(id uuid primary key,email text,banned_until timestamptz,raw_app_meta_data jsonb);
create table private.account_deletion_jobs(user_id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function private.is_active_account() returns boolean language sql stable security definer as $$select exists(select 1 from auth.users u where u.id=auth.uid() and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))$$;
create function private.is_active_account_for_write() returns boolean language sql stable security definer as $$select private.is_active_account()$$;
create function private.is_platform_owner_aal2() returns boolean language sql stable as $$select auth.uid()='10000000-0000-4000-8000-000000000003'::uuid and current_setting('request.jwt.claim.aal',true)='aal2'$$;
create table public.site_projects(id uuid primary key,owner_user_id uuid references auth.users(id),name text,slug text);
insert into auth.users(id,email) values('10000000-0000-4000-8000-000000000001','a@example.test'),('10000000-0000-4000-8000-000000000002','b@example.test'),('10000000-0000-4000-8000-000000000003','o@example.test');
