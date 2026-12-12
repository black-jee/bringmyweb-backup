-- DISPOSABLE POSTGRESQL ONLY; never run on any hosted database.
begin;
do $guard$ begin
 if current_database() <> 'bringmyweb_acl_fixture' then raise exception 'Disposable database required'; end if;
end $guard$;
create role authenticated nologin nosuperuser nobypassrls;
create role anon nologin nosuperuser nobypassrls;
create role service_role nologin nosuperuser nobypassrls;
create schema auth;
create schema private;
grant usage on schema public,auth,private to authenticated,anon,service_role;
-- Synthetic JWT functions: only for test roles and invented identities.
create function auth.uid() returns uuid language sql stable set search_path='' as $$
 select nullif(current_setting('fixture.actor',true),'')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('aal',nullif(current_setting('fixture.aal',true),''))
$$;
create table public.profiles(id uuid primary key,platform_role text not null);
insert into public.profiles values ('10000000-0000-4000-8000-000000000001','owner'),('10000000-0000-4000-8000-000000000002','organizer'),('10000000-0000-4000-8000-000000000003','owner');
create table private.fixture_active(id uuid primary key,active boolean not null);
insert into private.fixture_active values ('10000000-0000-4000-8000-000000000001',true),('10000000-0000-4000-8000-000000000002',true),('10000000-0000-4000-8000-000000000003',false);
create function private.is_active_account() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select active from private.fixture_active where id=auth.uid()),false)
$$;
-- Reproduce installed legacy helper definitions.
create function private.is_platform_owner() returns boolean language sql stable security definer set search_path='' as $$
 select (select private.is_active_account()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.platform_role='owner')
$$;
create function private.is_platform_owner_aal2() returns boolean language sql stable security definer set search_path='' as $$
 select (select private.is_platform_owner())
$$;
create function private.require_site_customer_support_enabled() returns void language plpgsql security definer set search_path='' as $$begin return; end;$$;
create function private.require_site_customer_support_owner() returns void language plpgsql security definer set search_path='' as $function$
begin
 perform private.require_site_customer_support_enabled();
 if auth.uid() is null
 or not coalesce((select private.is_platform_owner_aal2()),false)
 or not coalesce((select private.is_active_account()),false) then
  raise exception 'Owner access required' using errcode='42501';
 end if;
end;
$function$;
create function private.finance_v2_require_owner() returns uuid language plpgsql security definer set search_path='' as $function$
declare actor uuid:=auth.uid();
begin
 if actor is null or not coalesce(private.is_platform_owner(),false) or (auth.jwt()->>'aal') is distinct from 'aal2' then
  raise exception 'finance_v2_owner_mfa_required' using errcode='42501';
 end if;
 return actor;
end;
$function$;
revoke all on function private.require_site_customer_support_owner() from public;
grant execute on function private.require_site_customer_support_owner() to authenticated;
-- Three synthetic tables with matching grant shape; no real data or schema replay.
create table public.organizer_event_access(id int primary key, user_id uuid not null);
create table public.platform_finance_entries(id int primary key, recorded_by uuid not null);
create table public.platform_storage_settings(id int primary key, updated_by uuid not null);
alter table public.organizer_event_access enable row level security;
alter table public.platform_finance_entries enable row level security;
alter table public.platform_storage_settings enable row level security;
grant all on public.organizer_event_access,public.platform_finance_entries,public.platform_storage_settings to authenticated,service_role;
create policy event_read on public.organizer_event_access for select to authenticated using (private.is_platform_owner_aal2() or user_id=auth.uid());
create policy event_insert on public.organizer_event_access for insert to authenticated with check (private.is_platform_owner_aal2());
create policy event_update on public.organizer_event_access for update to authenticated using (private.is_platform_owner_aal2()) with check (private.is_platform_owner_aal2());
create policy event_delete on public.organizer_event_access for delete to authenticated using (private.is_platform_owner_aal2());
create policy finance_read on public.platform_finance_entries for select to authenticated using (private.is_platform_owner());
create policy finance_insert on public.platform_finance_entries for insert to authenticated with check (private.is_platform_owner() and recorded_by=auth.uid());
create policy finance_update on public.platform_finance_entries for update to authenticated using (private.is_platform_owner()) with check (private.is_platform_owner() and recorded_by=auth.uid());
create policy finance_delete on public.platform_finance_entries for delete to authenticated using (private.is_platform_owner());
create policy storage_read on public.platform_storage_settings for select to authenticated using (private.is_platform_owner());
create policy storage_update on public.platform_storage_settings for update to authenticated using (private.is_platform_owner()) with check (private.is_platform_owner() and updated_by=auth.uid());
insert into public.organizer_event_access values (1,'10000000-0000-4000-8000-000000000001');
insert into public.platform_finance_entries values (1,'10000000-0000-4000-8000-000000000001');
insert into public.platform_storage_settings values (1,'10000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000002',true);
select set_config('fixture.aal','aal1',true);
do $before_acl$ begin
 if exists(select 1 from public.organizer_event_access) or exists(select 1 from public.platform_finance_entries) or exists(select 1 from public.platform_storage_settings) then raise exception 'Expected RLS isolation';end if;
 truncate public.organizer_event_access,public.platform_finance_entries,public.platform_storage_settings;
end $before_acl$;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000001',true);
do $before_mfa$ begin
 perform private.require_site_customer_support_owner();
 begin perform private.finance_v2_require_owner();raise exception 'Finance AAL1 should fail';exception when insufficient_privilege then null;end;
end $before_mfa$;
reset role;
do $confirm$ begin
 if exists(select 1 from public.organizer_event_access) or exists(select 1 from public.platform_finance_entries) or exists(select 1 from public.platform_storage_settings) then raise exception 'TRUNCATE reproduction failed';end if;
end $confirm$;
\echo PRE_CHANGE_REPRODUCED
insert into public.organizer_event_access values (1,'10000000-0000-4000-8000-000000000001');
insert into public.platform_finance_entries values (1,'10000000-0000-4000-8000-000000000001');
insert into public.platform_storage_settings values (1,'10000000-0000-4000-8000-000000000001');

\ir perfection-09-security-candidate.sql

do $acl$ declare t text;p text;begin
 foreach t in array array['public.organizer_event_access','public.platform_finance_entries','public.platform_storage_settings'] loop
  if has_table_privilege('authenticated',t,'TRUNCATE') or has_table_privilege('anon',t,'TRUNCATE') or not has_table_privilege('service_role',t,'TRUNCATE') then raise exception 'ACL mismatch %',t;end if;
  foreach p in array array['SELECT','INSERT','UPDATE','DELETE','REFERENCES','TRIGGER'] loop
   if not has_table_privilege('authenticated',t,p) then raise exception 'Existing grant changed % %',t,p;end if;
  end loop;
 end loop;
 if has_function_privilege('anon','private.require_site_customer_support_owner()','EXECUTE') or not has_function_privilege('authenticated','private.require_site_customer_support_owner()','EXECUTE') then raise exception 'Guard ACL changed';end if;
end $acl$;
set local role authenticated;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000002',true);
select set_config('fixture.aal','aal2',true);
do $nonowner$ declare t text;begin
 foreach t in array array['organizer_event_access','platform_finance_entries','platform_storage_settings'] loop
  begin execute format('truncate public.%I',t);raise exception 'Unexpected truncate %',t;exception when insufficient_privilege then null;end;
 end loop;
 if exists(select 1 from public.organizer_event_access) or exists(select 1 from public.platform_finance_entries) or exists(select 1 from public.platform_storage_settings) then raise exception 'RLS regression';end if;
 begin perform private.require_site_customer_support_owner();raise exception 'Non-owner accepted';exception when insufficient_privilege then null;end;
end $nonowner$;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000001',true);
select set_config('fixture.aal','aal1',true);
do $aal1$ begin
 if not private.is_platform_owner_aal2() then raise exception 'Legacy helper changed';end if;
 begin perform private.require_site_customer_support_owner();raise exception 'AAL1 support accepted';exception when insufficient_privilege then null;end;
 begin perform private.finance_v2_require_owner();raise exception 'AAL1 finance accepted';exception when insufficient_privilege then null;end;
end $aal1$;
select set_config('fixture.aal','',true);
do $missing$ begin
 begin perform private.require_site_customer_support_owner();raise exception 'Missing AAL accepted';exception when insufficient_privilege then null;end;
end $missing$;
select set_config('fixture.aal','aal2',true);
do $aal2$ begin
 perform private.require_site_customer_support_owner();
 if private.finance_v2_require_owner()<>auth.uid() then raise exception 'Finance identity regression';end if;
 insert into public.organizer_event_access values (2,auth.uid());
 update public.organizer_event_access set user_id=auth.uid() where id=2;
 delete from public.organizer_event_access where id=2;
 insert into public.platform_finance_entries values (2,auth.uid());
 update public.platform_finance_entries set recorded_by=auth.uid() where id=2;
 delete from public.platform_finance_entries where id=2;
 update public.platform_storage_settings set updated_by=auth.uid() where id=1;
 if not found then raise exception 'Storage owner update failed';end if;
end $aal2$;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000003',true);
do $inactive$ begin
 begin perform private.require_site_customer_support_owner();raise exception 'Inactive owner accepted';exception when insufficient_privilege then null;end;
end $inactive$;
select set_config('fixture.actor','',true);
do $missing_actor$ begin
 begin perform private.require_site_customer_support_owner();raise exception 'Missing actor accepted';exception when insufficient_privilege then null;end;
end $missing_actor$;
reset role;
do $rows$ begin
 if (select count(*) from public.organizer_event_access)<>1 or (select count(*) from public.platform_finance_entries)<>1 or (select count(*) from public.platform_storage_settings)<>1 then raise exception 'Protected rows lost';end if;
end $rows$;
\echo TARGETED_ACL_AND_SUPPORT_AAL2_PASSED
rollback;
