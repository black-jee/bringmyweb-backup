-- DISPOSABLE LOCAL POSTGRESQL FIXTURE ONLY. Never execute against hosted databases.
-- Run with psql -X -v ON_ERROR_STOP=1 against an empty disposable database
-- named bringmyweb_acl_fixture, as its local fixture administrator.
-- No real customer data, production tables, or hosted roles are referenced.
begin;
do $guard$
begin
 if current_database() <> 'bringmyweb_acl_fixture' then
  raise exception 'Refusing to run outside the disposable ACL fixture';
 end if;
end $guard$;
create role bmw09_fixture_client nologin nosuperuser nobypassrls;
create role bmw09_fixture_service nologin nosuperuser nobypassrls;
create schema bmw09_acl_fixture;
grant usage on schema bmw09_acl_fixture to bmw09_fixture_client,bmw09_fixture_service;
create table bmw09_acl_fixture.sample(id integer primary key, visible boolean not null);
insert into bmw09_acl_fixture.sample values (1,true),(2,false);
alter table bmw09_acl_fixture.sample enable row level security;
create policy own_rows on bmw09_acl_fixture.sample for all to bmw09_fixture_client using (visible) with check (visible);
grant all on bmw09_acl_fixture.sample to bmw09_fixture_client,bmw09_fixture_service;

-- Pre-change reproduction: RLS hides the protected fixture row but cannot
-- prevent whole-table TRUNCATE when the role has the corresponding grant.
set local role bmw09_fixture_client;
do $before$
begin
 if (select count(*) from bmw09_acl_fixture.sample) <> 1 then raise exception 'RLS fixture not active'; end if;
 truncate bmw09_acl_fixture.sample;
end $before$;
reset role;
do $verify_before$
begin
 if exists(select 1 from bmw09_acl_fixture.sample) then raise exception 'Expected pre-change reproduction'; end if;
end $verify_before$;
insert into bmw09_acl_fixture.sample values (1,true),(2,false);

-- Candidate privilege change on synthetic table only.
revoke truncate on bmw09_acl_fixture.sample from bmw09_fixture_client;
do $verify_grants$
declare p text;
begin
 if has_table_privilege('bmw09_fixture_client','bmw09_acl_fixture.sample','TRUNCATE') then raise exception 'TRUNCATE remains granted'; end if;
 foreach p in array array['SELECT','INSERT','UPDATE','DELETE','REFERENCES','TRIGGER'] loop
  if not has_table_privilege('bmw09_fixture_client','bmw09_acl_fixture.sample',p) then raise exception 'Unexpected privilege change: %',p; end if;
 end loop;
 if not has_table_privilege('bmw09_fixture_service','bmw09_acl_fixture.sample','TRUNCATE') then raise exception 'Service grant changed'; end if;
end $verify_grants$;
set local role bmw09_fixture_client;
do $after$
begin
 begin
  truncate bmw09_acl_fixture.sample;
  raise exception 'Unexpected TRUNCATE success';
 exception when insufficient_privilege then null;
 end;
 if (select count(*) from bmw09_acl_fixture.sample) <> 1 then raise exception 'RLS read regression'; end if;
 insert into bmw09_acl_fixture.sample values (3,true);
 update bmw09_acl_fixture.sample set visible=true where id=3;
 delete from bmw09_acl_fixture.sample where id=3;
 delete from bmw09_acl_fixture.sample where id=2;
end $after$;
reset role;
do $verify_after$
begin
 if (select count(*) from bmw09_acl_fixture.sample) <> 2 then raise exception 'Protected fixture row lost'; end if;
end $verify_after$;
rollback;
