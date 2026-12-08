-- PROPOSAL ONLY. No external transfer, provider ingestion, or public grants.
-- Settlement requires independently reconciled evidence, not an operator's
-- unverified assertion that a bank transfer succeeded.
begin;
create table private.bmw_affiliate_transfer_evidence (
 payout_id uuid primary key references private.bmw_affiliate_payouts(id),
 bank_reference text not null unique check(char_length(btrim(bank_reference)) between 8 and 128 and bank_reference=btrim(bank_reference)),
 amount_minor bigint not null check(amount_minor>=50000),
 currency text not null check(currency='INR'),
 destination_verified boolean not null check(destination_verified),
 destination_id uuid not null references private.bmw_affiliate_verified_destinations(id),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 transferred_at timestamptz not null,
 verified_at timestamptz not null check(verified_at>=transferred_at)
);
alter table private.bmw_affiliate_transfer_evidence enable row level security;
revoke all on private.bmw_affiliate_transfer_evidence from public,anon,authenticated,service_role;
create function private.bmw_affiliate_settle_recorded_transfer(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_affiliate uuid; v_payout private.bmw_affiliate_payouts%rowtype; v_transfer private.bmw_affiliate_transfer_evidence%rowtype; v_adjustment uuid;
begin
 perform private.bmw_affiliate_require_operator();
 select affiliate_id into v_affiliate from private.bmw_affiliate_payouts where id=p_id;
 if v_affiliate is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 select * into v_payout from private.bmw_affiliate_payouts where id=p_id for update;
 select * into v_transfer from private.bmw_affiliate_transfer_evidence where payout_id=p_id;
 if not found or v_transfer.amount_minor<>v_payout.amount_minor or v_transfer.transferred_at<v_payout.requested_at or v_transfer.verified_at>pg_catalog.now() then
 raise exception 'affiliate_transfer_evidence_required' using errcode='23514'; end if;
 if not exists(select 1 from private.bmw_affiliate_payout_destinations d where d.payout_id=p_id and d.affiliate_id=v_affiliate and d.destination_id=v_transfer.destination_id and d.bound_at<=v_transfer.transferred_at and exists(select 1 from private.bmw_affiliate_verified_destinations v where v.id=d.destination_id and v.verification_source='provider')) then
 raise exception 'affiliate_transfer_destination_mismatch' using errcode='23514';end if;
 if v_payout.status='paid' then
 if v_payout.bank_reference is distinct from v_transfer.bank_reference then raise exception 'affiliate_transfer_reference_mismatch' using errcode='23514'; end if;
 return true;
 end if;
 if v_payout.status<>'reviewing' then raise exception 'affiliate_payout_not_reviewing' using errcode='23514'; end if;
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 -- Record an independently confirmed transfer even if a refund arrived during
 -- settlement. Reversal after a real transfer is a debt, not a fictitious cancellation.
 update private.bmw_affiliate_commissions c set status='paid' from private.bmw_affiliate_payout_items i where i.payout_id=p_id and i.commission_id=c.id;
 update private.bmw_affiliate_payouts set status='paid',paid_at=v_transfer.transferred_at,bank_reference=v_transfer.bank_reference where id=p_id;
 insert into private.bmw_affiliate_payout_events(payout_id,actor_user_id,previous_status,next_status) values(p_id,auth.uid(),'reviewing','paid');
 for v_adjustment in select a.id from private.bmw_affiliate_payment_adjustments a join private.bmw_affiliate_payout_items i on i.commission_id=a.commission_id where i.payout_id=p_id loop
 perform private.bmw_affiliate_apply_recorded_adjustment(v_adjustment);
 end loop;
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 return true;
end;
$$;
revoke all on function private.bmw_affiliate_settle_recorded_transfer(uuid) from public,anon,authenticated,service_role;
-- No ingestion or execution path yet. A separate pre-transfer authorization,
-- destination binding and verified bank evidence procedure are required.
commit;
