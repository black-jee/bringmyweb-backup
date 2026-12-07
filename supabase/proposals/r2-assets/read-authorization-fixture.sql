-- Disposable PG17 fixture ONLY. Run after r2-isolated-validation quota fixture.
-- The entitlement proof predicate is a synthetic stub, not a payment proof.
\set ON_ERROR_STOP on
alter table public.site_projects add column status text default 'draft';
create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);
create table public.site_versions(id uuid primary key,project_id uuid,owner_user_id uuid,document jsonb);
create table public.site_publications(project_id uuid primary key,owner_user_id uuid,version_id uuid,is_published boolean);
create table public.site_billing_accounts(project_id uuid primary key,owner_user_id uuid,billing_status text,fixture_proof boolean);
create table private.site_billing_enforcement_settings(singleton boolean primary key,public_enforcement_enabled boolean,private_asset_delivery_enabled boolean);
create function private.site_project_has_preview_entitlement(p_project_id uuid) returns boolean language sql stable set search_path='' as $$select coalesce((select fixture_proof from public.site_billing_accounts where project_id=p_project_id),false)$$;
\ir ../r2-read-authorization.sql
insert into auth.sessions values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111',now()+interval '1 hour');
update public.site_projects set status='published' where id='22222222-2222-4222-8222-222222222222';
insert into public.site_versions values ('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','{"imageAssetId":"ast_r2_fixture123"}');
insert into public.site_publications values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444',true);
insert into public.site_billing_accounts values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','active',true);
insert into private.site_billing_enforcement_settings values (true,true,true);
set role service_role;
do $fixture$
begin
 if not public.reserve_site_r2_upload('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','ast_r2_fixture123',100) then raise exception 'reserve failed'; end if;
 if public.authorize_site_r2_owner_read('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','ast_r2_fixture123') then raise exception 'reserved asset exposed'; end if;
 if not public.mark_site_r2_asset_stored('22222222-2222-4222-8222-222222222222','ast_r2_fixture123') then raise exception 'mark failed'; end if;
end
$fixture$;
reset role;
-- Helper is fixture-only. Executes the real proposal RPCs as service_role
-- via SET ROLE in each case below; never installed in a hosted database.
create function public.fixture_assert_r2(owner_ok boolean,public_ok boolean) returns void language plpgsql as $check$
begin
 if public.authorize_site_r2_owner_read('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','ast_r2_fixture123') is distinct from owner_ok then raise exception 'owner authorization mismatch'; end if;
 if (public.get_site_r2_public_read_document('22222222-2222-4222-8222-222222222222','ast_r2_fixture123') is not null) is distinct from public_ok then raise exception 'public authorization mismatch'; end if;
end
$check$;
set role service_role;
select public.fixture_assert_r2(true,true);
do $check$
begin
 if public.authorize_site_r2_owner_read('55555555-5555-4555-8555-555555555555','33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','ast_r2_fixture123') then raise exception 'foreign owner'; end if;
 if public.authorize_site_r2_owner_read('11111111-1111-4111-8111-111111111111','55555555-5555-4555-8555-555555555555','22222222-2222-4222-8222-222222222222','ast_r2_fixture123') then raise exception 'foreign session'; end if;
 if public.get_site_r2_public_read_document('22222222-2222-4222-8222-222222222222','ast_missing') is not null then raise exception 'missing object'; end if;
 if public.authorize_site_r2_owner_read('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333','55555555-5555-4555-8555-555555555555','ast_r2_fixture123') then raise exception 'foreign project'; end if;
 if public.get_site_r2_public_read_document('55555555-5555-4555-8555-555555555555','ast_r2_fixture123') is not null then raise exception 'foreign project publication'; end if;
end
$check$;
reset role;
update auth.sessions set not_after=now()-interval '1 hour';
set role service_role;
select public.fixture_assert_r2(false,true);
reset role;
update auth.sessions set not_after=now()+interval '1 hour';
update public.site_billing_accounts set fixture_proof=false;
set role service_role;
select public.fixture_assert_r2(true,false);
reset role;
update public.site_billing_accounts set fixture_proof=true,billing_status='legacy_review';
set role service_role;
select public.fixture_assert_r2(true,false);
reset role;
update public.site_billing_accounts set billing_status='trialing';
update private.site_billing_enforcement_settings set public_enforcement_enabled=false;
set role service_role;
select public.fixture_assert_r2(true,false);
reset role;
update private.site_billing_enforcement_settings set public_enforcement_enabled=true,private_asset_delivery_enabled=false;
set role service_role;
select public.fixture_assert_r2(true,false);
reset role;
update private.site_billing_enforcement_settings set private_asset_delivery_enabled=true;
update public.site_publications set is_published=false;
set role service_role;
select public.fixture_assert_r2(true,false);
reset role;
update public.site_publications set is_published=true;
insert into private.account_deletion_jobs values ('11111111-1111-4111-8111-111111111111');
set role service_role;
select public.fixture_assert_r2(false,false);
reset role;
do $acl$
begin
 if has_function_privilege('anon','public.authorize_site_r2_owner_read(uuid,uuid,uuid,text)','EXECUTE')
 or has_function_privilege('authenticated','public.authorize_site_r2_owner_read(uuid,uuid,uuid,text)','EXECUTE')
 or has_function_privilege('anon','public.get_site_r2_public_read_document(uuid,text)','EXECUTE')
 or has_function_privilege('authenticated','public.get_site_r2_public_read_document(uuid,text)','EXECUTE') then raise exception 'client authorization RPC exposed'; end if;
end
$acl$;
