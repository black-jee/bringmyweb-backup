-- Disposable PG17 fixture only; run after read-authorization-fixture.sql.
\set ON_ERROR_STOP on
\ir ../r2-account-cleanup.sql
set role service_role;
do $test$
declare manifest jsonb;
begin
 if public.list_site_r2_account_cleanup('99999999-9999-4999-8999-999999999999') is not null then raise exception 'missing job accepted'; end if;
 manifest:=public.list_site_r2_account_cleanup('11111111-1111-4111-8111-111111111111');
 if manifest is null or jsonb_array_length(manifest)<1 or exists(select 1 from jsonb_array_elements(manifest) r where r->>'owner_user_id'<>'11111111-1111-4111-8111-111111111111') then raise exception 'owner manifest mismatch'; end if;
 if jsonb_array_length(manifest)>8 then raise exception 'unbounded manifest'; end if;
end
$test$;
reset role;
insert into private.account_deletion_jobs(user_id) values ('99999999-9999-4999-8999-999999999999');
set role service_role;
do $test$
begin
 if public.list_site_r2_account_cleanup('99999999-9999-4999-8999-999999999999') is distinct from '[]'::jsonb then raise exception 'empty durable manifest not confirmed'; end if;
end
$test$;
reset role;
do $test$
begin
 if has_function_privilege('anon','public.list_site_r2_account_cleanup(uuid)','EXECUTE') or has_function_privilege('authenticated','public.list_site_r2_account_cleanup(uuid)','EXECUTE') then raise exception 'unsafe manifest ACL'; end if;
end
$test$;
