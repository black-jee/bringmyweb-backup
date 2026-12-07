-- Disposable PostgreSQL 17 only, after uncertain-put-fence-fixture.sql.
\set ON_ERROR_STOP on
\ir ../r2-active-account-recovery-discovery.sql
\ir ../r2-active-account-recovery-claim.sql
\ir ../r2-active-account-recovery-finalizer.sql
insert into auth.users(id,banned_until,raw_app_meta_data) values ('88888888-8888-4888-8888-888888888888',null,'{}');
insert into public.site_projects(id,owner_user_id) values ('99999999-9999-4999-8999-999999999999','88888888-8888-4888-8888-888888888888');
set role service_role;
do $test$
declare p uuid:='99999999-9999-4999-8999-999999999999'; u uuid:='88888888-8888-4888-8888-888888888888';
begin
 if not public.reserve_site_r2_upload(u,p,'ast_r2_abandoned',100) then raise exception 'abandoned reserve failed'; end if;
 if not public.reserve_site_r2_upload(u,p,'ast_r2_freshone',100) then raise exception 'fresh reserve failed'; end if;
 if not public.reserve_site_r2_upload(u,p,'ast_r2_storedone',100) then raise exception 'stored reserve failed'; end if;
 if public.record_site_r2_put_receipt(p,'ast_r2_storedone') is distinct from 'stored' then raise exception 'stored receipt failed'; end if;
 if public.claim_site_r2_abandoned_reservation(p,'ast_r2_freshone') is not null then raise exception 'fresh claimed'; end if;
end;
$test$;
reset role;
update private.site_r2_asset_reservations set created_at=now()-interval '25 hours' where asset_id in ('ast_r2_abandoned','ast_r2_storedone');
set role service_role;
do $test$
declare p uuid:='99999999-9999-4999-8999-999999999999'; u uuid:='88888888-8888-4888-8888-888888888888'; c uuid;
begin
 if not exists(select 1 from public.list_site_r2_abandoned_reservations() r where r.project_id=p and r.asset_id='ast_r2_abandoned') then raise exception 'abandoned not listed'; end if;
 if exists(select 1 from public.list_site_r2_abandoned_reservations() r where r.project_id=p and r.asset_id in ('ast_r2_storedone','ast_r2_freshone')) then raise exception 'ineligible listed'; end if;
 if public.claim_site_r2_abandoned_reservation(p,'ast_r2_storedone') is not null then raise exception 'stored claimed'; end if;
 c:=public.claim_site_r2_abandoned_reservation(p,'ast_r2_abandoned');
 if c is null then raise exception 'missing claim'; end if;
 if public.claim_site_r2_abandoned_reservation(p,'ast_r2_abandoned') is distinct from c then raise exception 'unstable claim'; end if;
 begin
  perform public.record_site_r2_put_receipt(p,'ast_r2_abandoned');
  raise exception 'late receipt allowed';
 exception when sqlstate '55000' then
  if sqlerrm <> 'R2 permanent fence already claimed' then raise; end if;
 end;
 if public.finalize_site_r2_abandoned_reservation(p,'ast_r2_abandoned',gen_random_uuid()) then raise exception 'wrong claim accepted'; end if;
 if not public.finalize_site_r2_abandoned_reservation(p,'ast_r2_abandoned',c) then raise exception 'finalization failed'; end if;
 if public.finalize_site_r2_abandoned_reservation(p,'ast_r2_abandoned',c) then raise exception 'duplicate finalization'; end if;
 if public.reserve_site_r2_upload(u,p,'ast_r2_abandoned',100) then raise exception 'retired key reused'; end if;
end;
$test$;
reset role;
do $test$
begin
 if not exists(select 1 from private.site_r2_permanent_fences where asset_id='ast_r2_abandoned' and confirmed) then raise exception 'missing confirmed fence'; end if;
 if exists(select 1 from private.site_r2_asset_reservations where asset_id='ast_r2_abandoned') then raise exception 'reservation remains'; end if;
 if not exists(select 1 from private.site_r2_asset_reservations where asset_id='ast_r2_storedone' and state='stored') then raise exception 'stored image lost'; end if;
 if has_function_privilege('anon','public.claim_site_r2_abandoned_reservation(uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.finalize_site_r2_abandoned_reservation(uuid,text,uuid)','EXECUTE') or has_function_privilege('authenticated','public.list_site_r2_abandoned_reservations()','EXECUTE') or has_table_privilege('service_role','private.site_r2_permanent_fences','UPDATE') then raise exception 'unsafe grant'; end if;
end;
$test$;
