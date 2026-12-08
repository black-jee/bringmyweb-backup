"""Render a closed, atomic Live-shaped affiliate SQL installation candidate.

Never connects to a database. The enrollment transition is for a database
already carrying verified Live payment schema; do not convert Testing001
or copy its test referrals into Production.
"""
from pathlib import Path
import argparse
import sys

ROOT = Path(__file__).resolve().parents[1]
MODULES = (
    "foundation", "registration-attribution", "verified-commission",
    "accrual-reconciliation", "dashboard-payout-ledger", "payout-reservations",
    "payment-adjustments", "owner-review", "owner-account-transitions",
    "withdrawal-request", "adjustment-ingestion", "clearance-block",
    "positive-clearance", "commission-approval", "payout-destination",
    "destination-ingestion", "payout-review", "payout-settlement",
    "transfer-ingestion", "customer-api", "operator-api", "withdrawal-api",
    "payout-operator-api", "commission-operator-api", "worker-context", "payout-worker-context", "manual-payout", "manual-queue", "worker-schedule-state",
)
ENROLLMENT = frozenset((
    "foundation", "registration-attribution", "dashboard-payout-ledger",
    "payout-reservations", "payment-adjustments", "owner-review",
    "owner-account-transitions", "customer-api", "operator-api",
))

def body(module):
    path = ROOT / "supabase" / "proposals" / f"affiliate-{module}.sql"
    lines = path.read_text().splitlines()
    begin = [i for i, line in enumerate(lines) if line.strip().lower() == "begin;"]
    commit = [i for i, line in enumerate(lines) if line.strip().lower() == "commit;"]
    if len(begin) != 1 or len(commit) != 1 or begin[0] >= commit[0]:
        raise ValueError(f"unexpected transaction boundaries: {module}")
    return "\n".join(lines[begin[0]+1:commit[0]])

def build(transition=False):
    chunks = ["begin;", """
do $prerequisites$
begin
 if current_setting('server_version_num')::integer not between 170000 and 179999 then raise exception 'affiliate_financial_requires_pg17';end if;
 if to_regclass('private.site_publishing_orders') is null
 or to_regclass('private.site_publishing_payment_evidence') is null
 or to_regclass('private.site_live_payment_upgrade_orders') is null
 or to_regclass('private.site_live_payment_refund_reviews') is null
 or to_regprocedure('private.is_active_account()') is null
 or to_regprocedure('private.is_active_account_for_write()') is null
 or to_regprocedure('private.is_platform_owner_aal2()') is null
 or (select count(*) from information_schema.columns where table_schema='private'
 and table_name in ('site_publishing_orders','site_publishing_payment_evidence') and column_name='payment_mode')<>2
 then raise exception 'affiliate_financial_live_prerequisites_missing';end if;
end $prerequisites$;
"""]
    if transition:
        chunks.append("""
do $transition$
begin
 if to_regclass('private.bmw_affiliates') is null
 or to_regprocedure('private.bmw_affiliate_record_verified_order(uuid)') is not null
 or to_regprocedure('private.bmw_affiliate_request_withdrawal()') is not null
 or to_regprocedure('private.bmw_affiliate_settle_recorded_transfer(uuid)') is not null
 or (select count(*) from pg_constraint where conrelid in ('private.bmw_affiliate_commissions'::regclass,'private.bmw_affiliate_payouts'::regclass) and conname in ('bmw_affiliate_preview_no_commissions','bmw_affiliate_preview_no_payouts') and convalidated and pg_get_constraintdef(oid)='CHECK (false)')<>2
 then raise exception 'affiliate_transition_not_enrollment_only';end if;
 if exists(select 1 from private.bmw_affiliate_commissions) or exists(select 1 from private.bmw_affiliate_payouts) then raise exception 'affiliate_transition_financial_rows_present';end if;
 if position('auth.jwt()' in pg_get_functiondef('private.bmw_affiliate_require_operator()'::regprocedure))=0 then raise exception 'affiliate_transition_aal2_guard_missing';end if;
end $transition$;
update private.bmw_affiliate_program_settings set enabled=false,operator_enabled=false,withdrawals_enabled=false where singleton;
revoke all on function public.bmw_affiliate_register(),public.bmw_affiliate_attribute(text),public.bmw_affiliate_dashboard(),public.bmw_affiliate_owner_applications(integer,timestamptz,uuid),public.bmw_affiliate_owner_queue(text,integer,timestamptz,uuid),public.bmw_affiliate_transition_account(uuid,text,text,text) from public,anon,authenticated,service_role;
""")
    else:
        chunks.append("""
do $fresh$
begin
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and (c.relname like 'bmw_affiliate_%' or c.relname='bmw_affiliates')) or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.proname like 'bmw_affiliate_%') then raise exception 'affiliate_financial_already_installed';end if;
end $fresh$;
""")
    chunks.extend(body(m) for m in MODULES if not transition or m not in ENROLLMENT)
    if transition:
        chunks.append("""
-- Remove enrollment-only hard blocks only inside the closed atomic upgrade.
alter table private.bmw_affiliate_commissions drop constraint bmw_affiliate_preview_no_commissions;
alter table private.bmw_affiliate_payouts drop constraint bmw_affiliate_preview_no_payouts;
""")
    chunks.append("""
do $verify$
begin
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and not enabled and not operator_enabled and not withdrawals_enabled and not accrual_enabled and not provider_clearance_enabled and not manual_payout_enabled) then raise exception 'affiliate_financial_flags_not_closed';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname like 'bmw_affiliate_%' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE'))) then raise exception 'affiliate_financial_excessive_grants';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and (c.relname like 'bmw_affiliate_%' or c.relname='bmw_affiliates') and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('service_role',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'affiliate_financial_table_exposure';end if;
end $verify$;
commit;
""")
    return "\n\n".join(chunks)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--transition-enrollment", action="store_true")
    sys.stdout.write(build(parser.parse_args().transition_enrollment))
