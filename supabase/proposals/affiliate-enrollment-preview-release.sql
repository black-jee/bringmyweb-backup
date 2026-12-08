-- Testing001 enrollment only. Never apply to a Live payment database.
-- Owner review remains disabled until a verified authenticator exists.
begin;
do $guard$
begin
 if (select count(*) from pg_constraint where conrelid in ('private.bmw_affiliate_commissions'::regclass,'private.bmw_affiliate_payouts'::regclass) and conname in ('bmw_affiliate_preview_no_commissions','bmw_affiliate_preview_no_payouts') and convalidated and pg_get_constraintdef(oid)='CHECK (false)')<>2 then raise exception 'affiliate_preview_financial_blocks_missing';end if;
 if to_regprocedure('private.bmw_affiliate_record_verified_order(uuid)') is not null or to_regprocedure('private.bmw_affiliate_request_withdrawal()') is not null or to_regprocedure('private.bmw_affiliate_settle_recorded_transfer(uuid)') is not null or exists(select 1 from information_schema.columns where table_schema='private' and table_name in ('site_publishing_orders','site_publishing_payment_evidence') and column_name='payment_mode') then raise exception 'affiliate_preview_refuses_live_schema';end if;
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and not enabled and not operator_enabled) then raise exception 'affiliate_preview_not_closed';end if;
 if position('auth.jwt()' in pg_get_functiondef('private.bmw_affiliate_require_operator()'::regprocedure))=0 then raise exception 'affiliate_preview_aal2_guard_missing';end if;
end $guard$;
grant execute on function public.bmw_affiliate_register(), public.bmw_affiliate_attribute(text), public.bmw_affiliate_dashboard() to authenticated;
update private.bmw_affiliate_program_settings set enabled=true where singleton and not operator_enabled;
do $verify$
begin
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.proname like 'bmw_affiliate_%' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE') or (has_function_privilege('authenticated',p.oid,'EXECUTE') and not(n.nspname='public' and p.proname in ('bmw_affiliate_register','bmw_affiliate_attribute','bmw_affiliate_dashboard'))))) then raise exception 'affiliate_preview_excessive_grants';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'bmw_affiliate_%' and has_function_privilege('authenticated',p.oid,'EXECUTE'))<>3 then raise exception 'affiliate_preview_grants_missing';end if;
end $verify$;
commit;
