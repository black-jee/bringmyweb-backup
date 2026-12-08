-- PROPOSAL ONLY. No provider integration, public grants or payout activation.
-- Conservative policy: any verified positive refund or chargeback disqualifies
-- the entire first-purchase commission. Paid commissions are recorded as debt,
-- never silently rewritten or recovered from a bank account.
begin;
create table private.bmw_affiliate_payment_adjustments (
 id uuid primary key default gen_random_uuid(),
 commission_id uuid not null references private.bmw_affiliate_commissions(id),
 provider_event_id text not null unique check(char_length(provider_event_id) between 1 and 160),
 provider_adjustment_id text not null unique check(char_length(provider_adjustment_id) between 1 and 160),
 kind text not null check(kind in ('refund','chargeback')),
 amount_minor integer not null check(amount_minor>0),
 currency text not null check(currency='INR'),
 payment_mode text not null check(payment_mode='live'),
 payload_sha256 text not null check(payload_sha256 ~ '^[a-f0-9]{64}$'),
 occurred_at timestamptz not null,
 recorded_at timestamptz not null default now()
);
create table private.bmw_affiliate_recovery_debts (
 commission_id uuid primary key references private.bmw_affiliate_commissions(id),
 amount_minor integer not null check(amount_minor>0),
 created_at timestamptz not null default now()
);
alter table private.bmw_affiliate_payment_adjustments enable row level security;
alter table private.bmw_affiliate_recovery_debts enable row level security;
revoke all on private.bmw_affiliate_payment_adjustments,private.bmw_affiliate_recovery_debts from public,anon,authenticated,service_role;

-- Only a future trusted provider reconciliation transaction may insert evidence.
-- No supplied event id or digest is itself proof of provider authenticity.
create or replace function private.bmw_affiliate_apply_recorded_adjustment(p_adjustment_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
 v_affiliate uuid;
 v_commission private.bmw_affiliate_commissions%rowtype;
 v_adjustment private.bmw_affiliate_payment_adjustments%rowtype;
begin
 select * into v_adjustment from private.bmw_affiliate_payment_adjustments where id=p_adjustment_id;
 if not found then raise exception 'affiliate_adjustment_missing' using errcode='23514'; end if;
 select affiliate_id into v_affiliate from private.bmw_affiliate_commissions where id=v_adjustment.commission_id;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 select * into v_commission from private.bmw_affiliate_commissions where id=v_adjustment.commission_id for update;
 if v_adjustment.amount_minor>v_commission.eligible_amount_minor then
  raise exception 'affiliate_adjustment_amount_invalid' using errcode='23514';
 end if;
 -- A reserved payout needs operator reconciliation before altering commission
 -- state; keep the evidence durable and fail closed at future settlement.
 if exists(select 1 from private.bmw_affiliate_payout_reservations r
   join private.bmw_affiliate_payouts p on p.id=r.payout_id
   where r.commission_id=v_commission.id and p.status in ('requested','reviewing')) then return; end if;
 if v_commission.status='paid' then
  insert into private.bmw_affiliate_recovery_debts(commission_id,amount_minor)
   values(v_commission.id,v_commission.commission_minor) on conflict do nothing;
 elsif v_commission.status in ('held','approved') then
  update private.bmw_affiliate_commissions set status='reversed' where id=v_commission.id;
 end if;
end;
$$;
revoke all on function private.bmw_affiliate_apply_recorded_adjustment(uuid) from public,anon,authenticated,service_role;
-- Future approval and settlement must reject any unresolved adjustment,
-- recovery debt or refund review and use the same affiliate lock. Provider
-- ingestion, pending-payout cancellation, debt reconciliation and authorization
-- are intentionally not exposed by this proposal.
commit;
