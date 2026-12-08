begin;
do $assert$
begin
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and not enabled and not operator_enabled) then raise exception 'preview flags not closed';end if;
 if to_regprocedure('private.bmw_affiliate_record_verified_order(uuid)') is not null or to_regprocedure('private.bmw_affiliate_request_withdrawal()') is not null or to_regprocedure('private.bmw_affiliate_settle_recorded_transfer(uuid)') is not null then raise exception 'financial routine installed';end if;
 if (select count(*) from pg_constraint where conname in ('bmw_affiliate_preview_no_commissions','bmw_affiliate_preview_no_payouts') and pg_get_constraintdef(oid)='CHECK (false)')<>2 then raise exception 'hard financial blocks missing';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname like 'bmw_affiliate_%' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE'))) then raise exception 'affiliate API unexpectedly granted';end if;
end $assert$;
rollback;
