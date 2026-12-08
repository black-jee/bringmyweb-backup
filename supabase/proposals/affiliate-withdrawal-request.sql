-- PROPOSAL ONLY. No grants or installation.
-- Depends on all preceding affiliate proposals.
begin;
-- Explicit provider reconciliation proof is a prerequisite for reservations.
-- This table has no ingestion path yet: an empty table blocks all requests.
create table private.bmw_affiliate_payment_clearance (
 commission_id uuid primary key references private.bmw_affiliate_commissions(id),
 checked_at timestamptz not null,
 provider_payment_id text not null,
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 clear boolean not null default false
);
alter table private.bmw_affiliate_payment_clearance enable row level security;
revoke all on private.bmw_affiliate_payment_clearance from public,anon,authenticated,service_role;

create function private.bmw_affiliate_request_withdrawal()
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_affiliate uuid; v_payout uuid; v_total bigint; v_ids uuid[];
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise exception 'affiliate_account_unavailable' using errcode='42501'; end if;
 perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and withdrawals_enabled for share;
 if not found then raise exception 'affiliate_withdrawals_disabled' using errcode='42501'; end if;
 select id into v_affiliate from private.bmw_affiliates where owner_user_id=v_user;
 if v_affiliate is null then raise exception 'affiliate_unavailable' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 perform 1 from private.bmw_affiliates where id=v_affiliate and owner_user_id=v_user and status='active' for update;
 if not found then raise exception 'affiliate_unavailable' using errcode='42501'; end if;
 if exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions c on c.id=d.commission_id where c.affiliate_id=v_affiliate) then
 raise exception 'affiliate_recovery_pending' using errcode='23514'; end if;
 -- Retry returns existing request rather than creating another reservation.
 select id into v_payout from private.bmw_affiliate_payouts where affiliate_id=v_affiliate and status in ('requested','reviewing') order by requested_at,id limit 1;
 if v_payout is not null then return v_payout; end if;
 if not exists(select 1 from private.bmw_affiliate_verified_destinations d where d.affiliate_id=v_affiliate and d.revoked_at is null and d.verified_at<=pg_catalog.now()) then raise exception 'affiliate_verified_destination_required' using errcode='23514';end if;
 select array_agg(c.id order by c.id),coalesce(sum(c.commission_minor),0) into v_ids,v_total
 from private.bmw_affiliate_commissions c
 join private.bmw_affiliate_payment_clearance k on k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id
 where c.affiliate_id=v_affiliate and c.status='approved' and c.eligible_after<=pg_catalog.now()
 and k.clear and k.checked_at>=pg_catalog.now()-interval '15 minutes' and k.checked_at<=pg_catalog.now()
 and c.commission_minor>0
 and not exists(select 1 from private.bmw_affiliate_payout_reservations r where r.commission_id=c.id)
 and not exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=c.id)
 and not exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined');
 if v_total<50000 then raise exception 'affiliate_minimum_cleared_balance_not_met' using errcode='23514'; end if;
 insert into private.bmw_affiliate_payouts(affiliate_id,amount_minor) values(v_affiliate,v_total) returning id into v_payout;
 insert into private.bmw_affiliate_payout_items(payout_id,affiliate_id,commission_id,amount_minor)
 select v_payout,v_affiliate,c.id,c.commission_minor from private.bmw_affiliate_commissions c where c.id=any(v_ids);
 insert into private.bmw_affiliate_payout_reservations(commission_id,payout_id)
 select unnest(v_ids),v_payout;
 perform private.bmw_affiliate_assert_payout_integrity(v_payout);
 return v_payout;
end;
$$;
revoke all on function private.bmw_affiliate_request_withdrawal() from public,anon,authenticated,service_role;
-- Future provider ingestion, commission approval and settlement must use the
-- same affiliate lock. Destination verification and fresh clearance at settlement
-- remain mandatory. No actual UPI transfer is performed by this routine.
commit;
