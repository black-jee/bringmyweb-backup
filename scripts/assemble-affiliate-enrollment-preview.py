"""Build a closed enrollment-only SQL package. Never contacts a database."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
MODULES = (
    "foundation", "registration-attribution", "dashboard-payout-ledger",
    "payout-reservations", "payment-adjustments", "owner-review",
    "owner-account-transitions", "customer-api", "operator-api",
)

def build():
    chunks = ["begin;", """
-- Enrollment-only testing contract, not a Live payment installation.
do $guard$
begin
 if current_setting('server_version_num')::integer < 170000 then
  raise exception 'affiliate_preview_requires_pg17';
 end if;
 if to_regclass('private.bmw_affiliates') is not null then
  raise exception 'affiliate_preview_already_installed';
 end if;
 if to_regclass('private.site_publishing_orders') is null
 or to_regclass('private.site_publishing_payment_evidence') is null
 or to_regprocedure('private.is_active_account()') is null
 or to_regprocedure('private.is_active_account_for_write()') is null
 or to_regprocedure('private.is_platform_owner_aal2()') is null then
  raise exception 'affiliate_preview_prerequisite_missing';
 end if;
 -- Refuse a database carrying the Live publishing mode boundary.
 if exists(select 1 from information_schema.columns where table_schema='private'
 and table_name in ('site_publishing_orders','site_publishing_payment_evidence')
 and column_name='payment_mode') or to_regclass('private.site_live_payment_refund_reviews') is not null
 or to_regclass('private.site_live_payment_upgrade_orders') is not null then
  raise exception 'affiliate_preview_refuses_live_schema';
 end if;
end $guard$;
"""]
    for module in MODULES:
        path = ROOT / "supabase" / "proposals" / f"affiliate-{module}.sql"
        source = path.read_text()
        lines = source.splitlines()
        begin = [i for i,line in enumerate(lines) if line.strip().lower() == "begin;"]
        commit = [i for i,line in enumerate(lines) if line.strip().lower() == "commit;"]
        if len(begin) != 1 or len(commit) != 1 or begin[0] >= commit[0]:
            raise ValueError(f"unexpected transaction boundaries: {module}")
        chunks.append("\n".join(lines[begin[0]+1:commit[0]]))
    chunks.append("""
-- Deliberately block ALL financial writes in the hosted enrollment-only lane,
-- even if a future trusted caller accidentally tries to insert one.
alter table private.bmw_affiliate_commissions add constraint bmw_affiliate_preview_no_commissions check (false);
alter table private.bmw_affiliate_payouts add constraint bmw_affiliate_preview_no_payouts check (false);
-- No accrual, approval, withdrawal, destination, settlement or provider ingestion routines installed.
-- The program and operator flags remain false; no API privileges are granted.
commit;
""")
    return "\n\n".join(chunks)

if __name__ == "__main__":
    sys.stdout.write(build())
