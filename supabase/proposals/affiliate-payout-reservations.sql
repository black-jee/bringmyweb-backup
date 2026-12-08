-- PROPOSAL ONLY. No installation, execution grants, or payout activation.
-- Depends on affiliate-dashboard-payout-ledger.sql.
begin;
alter table private.bmw_affiliate_program_settings
 add column withdrawals_enabled boolean not null default false,
 add constraint bmw_affiliate_withdrawal_requires_program check(not withdrawals_enabled or enabled);
create table private.bmw_affiliate_payout_events (
 id bigint generated always as identity primary key,
 payout_id uuid not null references private.bmw_affiliate_payouts(id),
 actor_user_id uuid not null,
 previous_status text not null check(previous_status in ('requested','reviewing')),
 next_status text not null check(next_status in ('reviewing','paid','rejected','cancelled')),
 occurred_at timestamptz not null default now(),
 check((previous_status='requested' and next_status in ('reviewing','cancelled','rejected')) or
       (previous_status='reviewing' and next_status in ('paid','rejected','cancelled')))
);
alter table private.bmw_affiliate_payout_events enable row level security;
revoke all on private.bmw_affiliate_payout_events from public,anon,authenticated,service_role;

-- Active reservation separate from historical payout items. Rejected or cancelled
-- requests can release the reservation without deleting historical records.
create table private.bmw_affiliate_payout_reservations (
 commission_id uuid primary key,
 payout_id uuid not null,
 foreign key(payout_id,commission_id) references private.bmw_affiliate_payout_items(payout_id,commission_id)
);
alter table private.bmw_affiliate_payout_reservations enable row level security;
revoke all on private.bmw_affiliate_payout_reservations from public,anon,authenticated,service_role;
drop index private.bmw_affiliate_payout_item_once;

-- Deliberately no callable transitions. The following invariant checker is
-- intended for a trusted transaction to run before committing a payout state
-- transition. It is not authorization and does not verify provider refunds.
create or replace function private.bmw_affiliate_assert_payout_integrity(p_payout_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
 v_payout private.bmw_affiliate_payouts%rowtype;
 v_total bigint;
begin
 select * into v_payout from private.bmw_affiliate_payouts where id=p_payout_id for update;
 if not found then raise exception 'affiliate_payout_missing' using errcode='23514'; end if;
 select coalesce(sum(i.amount_minor),0) into v_total
 from private.bmw_affiliate_payout_items i where i.payout_id=p_payout_id;
 if v_total<>v_payout.amount_minor then
  raise exception 'affiliate_payout_total_mismatch' using errcode='23514';
 end if;
 if exists(select 1 from private.bmw_affiliate_payout_items i
  join private.bmw_affiliate_commissions c on c.id=i.commission_id
  left join private.bmw_affiliate_payout_reservations r on r.commission_id=c.id
  where i.payout_id=p_payout_id and
   (i.amount_minor<>c.commission_minor or
    (v_payout.status in ('requested','reviewing') and
      (c.status<>'approved' or r.payout_id is distinct from p_payout_id)) or
    (v_payout.status='paid' and
      (c.status<>'paid' or r.payout_id is distinct from p_payout_id)) or
    (v_payout.status in ('rejected','cancelled') and r.payout_id=p_payout_id))) then
   raise exception 'affiliate_payout_item_state_mismatch' using errcode='23514';
 end if;
end;
$$;
revoke all on function private.bmw_affiliate_assert_payout_integrity(uuid) from public,anon,authenticated,service_role;
-- Before exposure: serialize by affiliate, verify active-account and owner
-- authorization, reconcile provider refunds/chargebacks, require verified
-- destination and transfer reference, prevent reuse of settled commissions,
-- append events atomically, and run fixture/concurrency tests.
commit;
