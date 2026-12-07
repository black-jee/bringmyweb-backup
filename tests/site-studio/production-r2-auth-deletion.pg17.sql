-- Disposable full Production baseline plus closed R2 package only.
begin;
do $guard$
begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
 if not exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='guard_production_auth_asset_deletion' and tgenabled='O' and not tgisinternal) then raise exception 'missing Auth guard';end if;
 if not exists(select 1 from pg_proc where oid='public.list_site_r2_account_cleanup(uuid)'::regprocedure and prosecdef and 'search_path=""'=any(proconfig)) then raise exception 'manifest privilege boundary missing';end if;
 if exists(select 1 from pg_roles where rolname in ('anon','authenticated','service_role') and (has_function_privilege(rolname,'private.guard_production_auth_asset_deletion()','execute') or has_function_privilege(rolname,'public.list_site_r2_account_cleanup(uuid)','execute'))) then raise exception 'closed permissions widened';end if;
end $guard$;
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','r2-delete@example.invalid'),('99999999-9999-4999-8999-999999999999','r2-other@example.invalid');
insert into private.account_deletion_jobs(user_id) values ('11111111-1111-4111-8111-111111111111');
insert into private.site_r2_asset_reservations(project_id,asset_id,owner_user_id,reserved_bytes,state)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ast_r2_deletefixture','11111111-1111-4111-8111-111111111111',100,'reserved'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','ast_r2_otherfixture','99999999-9999-4999-8999-999999999999',100,'stored');
do $test$
begin
 begin delete from auth.users where id='11111111-1111-4111-8111-111111111111';raise exception 'direct Auth deletion permitted';exception when sqlstate '55000' then if sqlerrm<>'R2 storage cleanup remains pending' then raise;end if;end;
 begin delete from private.account_deletion_jobs where user_id='11111111-1111-4111-8111-111111111111';raise exception 'job completion permitted';exception when sqlstate '55000' then if sqlerrm<>'R2 storage cleanup remains pending' then raise;end if;end;
 if not exists(select 1 from auth.users where id='11111111-1111-4111-8111-111111111111') then raise exception 'identity lost';end if;
end $test$;
-- Simulate only the separate release of the manifest RPC, without any table grant.
grant execute on function public.list_site_r2_account_cleanup(uuid) to service_role;
set local role service_role;
do $test$
declare rows jsonb;
begin
 if has_table_privilege('service_role','private.site_r2_asset_reservations','SELECT') then raise exception 'broad registry read';end if;
 rows:=public.list_site_r2_account_cleanup('11111111-1111-4111-8111-111111111111');
 if jsonb_array_length(rows)<>1 or rows->0->>'asset_id'<>'ast_r2_deletefixture' or rows->0->>'state'<>'reserved' then raise exception 'owner manifest mismatch';end if;
 if public.list_site_r2_account_cleanup('99999999-9999-4999-8999-999999999999') is not null then raise exception 'manifest without job';end if;
end $test$;
reset role;
-- Simulate trusted reconciled provider receipt only in fixture, not hosted cleanup.
delete from private.site_r2_asset_reservations where owner_user_id='11111111-1111-4111-8111-111111111111';
set local role service_role;
do $test$ begin
 if public.list_site_r2_account_cleanup('11111111-1111-4111-8111-111111111111') is distinct from '[]'::jsonb then raise exception 'empty manifest unavailable';end if;
end $test$;
reset role;
delete from auth.users where id='11111111-1111-4111-8111-111111111111';
do $test$ begin
 if exists(select 1 from auth.users where id='11111111-1111-4111-8111-111111111111') or not exists(select 1 from private.account_deletion_jobs where user_id='11111111-1111-4111-8111-111111111111') or not exists(select 1 from private.site_r2_asset_reservations where owner_user_id='99999999-9999-4999-8999-999999999999') then raise exception 'deletion isolation failed';end if;
end $test$;
rollback;
select 'PASS: Production direct Auth and job guards, owner-scoped privileged manifest, no table grant, empty-manifest recovery and cross-account isolation';
