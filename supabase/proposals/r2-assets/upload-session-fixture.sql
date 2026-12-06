-- Disposable PG17 fixture only; after read-authorization-fixture.sql.
\set ON_ERROR_STOP on
\ir ../r2-upload-session-authorization.sql
insert into auth.users(id,banned_until,raw_app_meta_data) values ('66666666-6666-4666-8666-666666666666',null,'{}');
insert into public.site_projects(id,owner_user_id,status) values ('77777777-7777-4777-8777-777777777777','66666666-6666-4666-8666-666666666666','draft');
insert into auth.sessions values
 ('88888888-8888-4888-8888-888888888888','66666666-6666-4666-8666-666666666666',now()+interval '1 hour'),
 ('88888888-8888-4888-8888-888888888889','66666666-6666-4666-8666-666666666666',now()-interval '1 hour');
set role service_role;
do $check$
begin
 if public.reserve_site_r2_session_upload('66666666-6666-4666-8666-666666666666','88888888-8888-4888-8888-888888888889','77777777-7777-4777-8777-777777777777','ast_r2_fixture_expired',100) is distinct from false then raise exception 'expired session accepted'; end if;
 if public.reserve_site_r2_session_upload('66666666-6666-4666-8666-666666666666','88888888-8888-4888-8888-888888888880','77777777-7777-4777-8777-777777777777','ast_r2_fixture_missing',100) is distinct from false then raise exception 'missing session accepted'; end if;
 if public.reserve_site_r2_session_upload('66666666-6666-4666-8666-666666666666','33333333-3333-4333-8333-333333333333','77777777-7777-4777-8777-777777777777','ast_r2_fixture_foreign',100) is distinct from false then raise exception 'foreign session accepted'; end if;
 if public.reserve_site_r2_session_upload('66666666-6666-4666-8666-666666666666','88888888-8888-4888-8888-888888888888','77777777-7777-4777-8777-777777777777','ast_legacy12345',100) is distinct from false then raise exception 'legacy namespace accepted'; end if;
 if public.reserve_site_r2_session_upload('66666666-6666-4666-8666-666666666666','88888888-8888-4888-8888-888888888888','77777777-7777-4777-8777-777777777777','ast_r2_fixture_valid',100) is distinct from true then raise exception 'valid upload rejected'; end if;
 if (select count(*) from private.site_r2_asset_reservations where owner_user_id='66666666-6666-4666-8666-666666666666')<>1 then raise exception 'unexpected quota reservation'; end if;
end
$check$;
reset role;
delete from auth.sessions where id='88888888-8888-4888-8888-888888888888';
set role service_role;
do $check$
begin
 if public.reserve_site_r2_session_upload('66666666-6666-4666-8666-666666666666','88888888-8888-4888-8888-888888888888','77777777-7777-4777-8777-777777777777','ast_r2_fixture_revoked',100) is distinct from false then raise exception 'revoked session accepted'; end if;
end
$check$;
reset role;
do $check$
begin
 if has_function_privilege('anon','public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint)','EXECUTE') or has_function_privilege('authenticated','public.reserve_site_r2_session_upload(uuid,uuid,uuid,text,bigint)','EXECUTE') then raise exception 'unsafe upload session ACL'; end if;
end
$check$;
