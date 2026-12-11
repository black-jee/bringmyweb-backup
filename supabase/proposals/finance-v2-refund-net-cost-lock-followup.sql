-- Follow-up to Testing001 closed-gate migration 20261211171501.
-- Preserve the existing paid/approved-cost guard and include settled net earnings.
-- Refund adjustments remain a separate immutable ledger.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.finance_v2_guard_approved_cost()'::regprocedure)) is distinct from 'e81d4d8b11122fdaf4abb8a922282841' then raise exception 'refund_cost_guard_baseline_changed';end if;
end $guard$;
create or replace function private.finance_v2_guard_approved_cost()
returns trigger language plpgsql set search_path='' as $f$
begin
 if exists(select 1 from private.finance_v2_net_withdrawal_items where order_id=new.order_id)
 or exists(select 1 from private.finance_v2_test_payout_receipts where order_id=new.order_id)
 or exists(select 1 from private.finance_v2_test_payout_approvals a where a.order_id=new.order_id and not exists(
 select 1 from private.finance_v2_test_payout_cancellations c where c.order_id=a.order_id and c.approval_revision=a.approval_revision)) then raise exception 'finance_v2_payout_cost_locked' using errcode='55000';end if;
 return new;
end $f$;
commit;
