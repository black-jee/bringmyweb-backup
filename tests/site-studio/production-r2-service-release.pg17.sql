-- Disposable PG17 only; all synthetic data rolled back.
begin;
do $guard$ begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
end $guard$;
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','r2-grants@example.invalid'),('99999999-9999-4999-8999-999999999999','r2-grants-other@example.invalid');
insert into auth.sessions values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',null),('33333333-3333-4333-8333-333333333333','99999999-9999-4999-8999-999999999999',null);
insert into public.site_projects(id,owner_user_id,name,slug) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','Grant fixture','r2-grant-1234abcd');
set local role service_role;
do $test$
declare u constant uuid:='11111111-1111-4111-8111-111111111111';p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';s constant uuid:='22222222-2222-4222-8222-222222222222';
begin
 begin perform public.reserve_site_r2_upload(u,p,'ast_r2_rawfixture',100);raise exception 'sessionless reserve executable';exception when insufficient_privilege then null;end;
 begin perform public.mark_site_r2_asset_stored(p,'ast_r2_fixturephoto');raise exception 'legacy receipt executable';exception when insufficient_privilege then null;end;
 begin perform 1 from private.site_r2_asset_reservations;raise exception 'raw registry readable';exception when insufficient_privilege then null;end;
 begin update private.site_r2_monthly_operations set class_a=0;raise exception 'raw counters writable';exception when insufficient_privilege then null;end;
 if public.reserve_site_r2_session_upload(u,'33333333-3333-4333-8333-333333333333',p,'ast_r2_fixturephoto',100) is distinct from false then raise exception 'foreign session accepted';end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_fixturephoto',100) is distinct from true then raise exception 'session reservation denied';end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_fixturephoto',100) is distinct from false then raise exception 'duplicate reservation accepted';end if;
 if public.record_site_r2_put_receipt(p,'ast_r2_fixturephoto') is distinct from 'stored' then raise exception 'receipt denied';end if;
 if not exists(select 1 from public.get_site_r2_asset_metadata(p,'ast_r2_fixturephoto') where state='stored' and bytes=100) then raise exception 'metadata denied';end if;
 if public.authorize_site_r2_owner_read(u,s,p,'ast_r2_fixturephoto') is distinct from true then raise exception 'owner read denied';end if;
 if public.get_site_r2_public_read_document(p,'ast_r2_fixturephoto') is not null then raise exception 'unpublished read';end if;
 if public.reserve_site_r2_operation('A') is distinct from true or public.reserve_site_r2_operation('B') is distinct from true then raise exception 'operation denied';end if;
 if public.reserve_site_public_asset_request_budget(p,120,1200) is distinct from true or public.reserve_site_public_asset_bytes(p,3145728,62914560,314572800) is distinct from true then raise exception 'delivery budget denied';end if;
 if public.list_site_r2_account_cleanup(u) is not null or public.claim_site_r2_account_cleanup(p,'ast_r2_fixturephoto') is not null then raise exception 'cleanup without job';end if;
 perform * from public.list_site_r2_abandoned_reservations();
 perform * from public.list_site_r2_stored_orphans();
 if public.claim_site_r2_abandoned_reservation(p,'ast_r2_fixturephoto') is not null or public.claim_site_r2_stored_orphan(p,'ast_r2_fixturephoto') is not null then raise exception 'fresh asset claim accepted';end if;
 if public.finalize_site_r2_abandoned_reservation(p,'ast_r2_fixturephoto',gen_random_uuid()) or public.finalize_site_r2_stored_orphan(p,'ast_r2_fixturephoto',gen_random_uuid()) then raise exception 'wrong finalizer accepted';end if;
 if public.reserve_site_r2_session_upload(u,s,p,'ast_r2_uncertainfixture',100) is distinct from true then raise exception 'uncertain reservation denied';end if;
end $test$;
reset role;
insert into private.account_deletion_jobs(user_id) values ('11111111-1111-4111-8111-111111111111');
set local role service_role;
do $test$
declare u constant uuid:='11111111-1111-4111-8111-111111111111';p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';c uuid;
begin
 if jsonb_array_length(public.list_site_r2_account_cleanup(u))<>2 then raise exception 'cleanup manifest mismatch';end if;
 c:=public.claim_site_r2_account_cleanup(p,'ast_r2_fixturephoto');
 if c is null or public.resume_site_r2_account_cleanup(p,'ast_r2_fixturephoto') is distinct from c then raise exception 'claim/resume denied';end if;
 if public.finalize_site_r2_cleanup(p,'ast_r2_fixturephoto',gen_random_uuid()) then raise exception 'wrong claim accepted';end if;
 -- Simulate provider-confirmed DELETE/HEAD absence only in fixture.
 if public.finalize_site_r2_cleanup(p,'ast_r2_fixturephoto',c) is distinct from true then raise exception 'cleanup finalizer denied';end if;
 c:=public.claim_site_r2_uncertain_put_fence(p,'ast_r2_uncertainfixture');
 if c is null then raise exception 'fence claim denied';end if;
 if public.finalize_site_r2_uncertain_put_fence(p,'ast_r2_uncertainfixture',gen_random_uuid()) then raise exception 'wrong fence accepted';end if;
 -- Simulate verified permanent marker only in fixture.
 if public.finalize_site_r2_uncertain_put_fence(p,'ast_r2_uncertainfixture',c) is distinct from true then raise exception 'fence finalizer denied';end if;
 if public.list_site_r2_account_cleanup(u) is distinct from '[]'::jsonb then raise exception 'remaining manifest';end if;
end $test$;
reset role;
rollback;
select 'PASS: 18 exact service RPC grants, raw reservation/legacy receipt denied, private tables closed, actual session upload/read/budget/recovery calls, simulated cleanup/fence receipts';
