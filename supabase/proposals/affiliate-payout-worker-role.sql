-- Separate restricted worker; no LOGIN or externally granted membership.
begin;
do $guard$
begin
 if to_regprocedure('private.bmw_affiliate_worker_payout_context(uuid)') is null or to_regprocedure('private.bmw_affiliate_record_verified_transfer(uuid,uuid,text,bigint,text,timestamptz)') is null then raise exception 'affiliate_payout_worker_package_missing';end if;
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and not enabled and not operator_enabled and not accrual_enabled and not withdrawals_enabled and not provider_clearance_enabled) then raise exception 'affiliate_payout_worker_requires_closed_program';end if;
 if exists(select 1 from pg_roles where rolname='bmw_affiliate_payout_worker') then raise exception 'affiliate_payout_worker_role_already_exists';end if;
end $guard$;
create role bmw_affiliate_payout_worker nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema private to bmw_affiliate_payout_worker;
grant execute on function private.bmw_affiliate_worker_payout_context(uuid),private.bmw_affiliate_record_verified_transfer(uuid,uuid,text,bigint,text,timestamptz) to bmw_affiliate_payout_worker;
do $verify$
begin
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('private','auth') and c.relkind='r' and has_table_privilege('bmw_affiliate_payout_worker',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) then raise exception 'affiliate_payout_worker_table_access';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname like 'bmw_affiliate_%' and has_function_privilege('bmw_affiliate_payout_worker',p.oid,'EXECUTE') and p.proname not in ('bmw_affiliate_worker_payout_context','bmw_affiliate_record_verified_transfer')) then raise exception 'affiliate_payout_worker_excessive_functions';end if;
end $verify$;
commit;
