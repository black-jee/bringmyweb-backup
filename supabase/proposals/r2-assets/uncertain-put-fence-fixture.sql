-- Disposable PG17 only; run after put-receipt-fixture.sql.
\set ON_ERROR_STOP on
\ir ../r2-uncertain-put-fence.sql
set role service_role;
do $check$
declare c uuid;
begin
 c:=public.claim_site_r2_uncertain_put_fence('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown');
 if c is null then raise exception 'missing fence claim'; end if;
 if public.claim_site_r2_uncertain_put_fence('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown') is distinct from c then raise exception 'claim not stable'; end if;
 if public.claim_site_r2_account_cleanup('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown') is not null then raise exception 'ordinary deletion allowed'; end if;
 begin
  perform public.record_site_r2_put_receipt('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown');
  raise exception 'late receipt allowed';
 exception when sqlstate '55000' then null;
 end;
 if public.finalize_site_r2_uncertain_put_fence('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown',gen_random_uuid()) then raise exception 'wrong claim accepted'; end if;
 if not public.finalize_site_r2_uncertain_put_fence('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown',c) then raise exception 'fence finalization failed'; end if;
 if public.finalize_site_r2_uncertain_put_fence('77777777-7777-4777-8777-777777777777','ast_r2_receipt_unknown',c) then raise exception 'duplicate finalization accepted'; end if;
end;
$check$;
reset role;
do $check$
begin
 if not exists(select 1 from private.site_r2_permanent_fences where asset_id='ast_r2_receipt_unknown' and confirmed) then raise exception 'missing permanent registry'; end if;
 if not exists(select 1 from private.site_r2_retired_keys where asset_id='ast_r2_receipt_unknown') then raise exception 'missing retired key'; end if;
 if exists(select 1 from private.site_r2_asset_reservations where asset_id='ast_r2_receipt_unknown') then raise exception 'reservation remained'; end if;
 if has_function_privilege('anon','public.claim_site_r2_uncertain_put_fence(uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.finalize_site_r2_uncertain_put_fence(uuid,text,uuid)','EXECUTE') then raise exception 'unsafe fence ACL'; end if;
end;
$check$;
