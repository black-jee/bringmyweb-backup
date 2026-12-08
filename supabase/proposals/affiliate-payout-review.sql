-- PROPOSAL ONLY. No public grants, no real payment execution.
-- Review/cancel/reject only. Once an external transfer has begun, the operator
-- must reconcile it before cancelling; reviewing cancellations require proof
-- of no transfer, so they are deliberately not supported by this routine.
begin;
create function private.bmw_affiliate_review_payout(p_id uuid,p_expected text,p_next text)
returns text language plpgsql security definer set search_path='' as $$
declare v_affiliate uuid; v_payout private.bmw_affiliate_payouts%rowtype; v_adjustment uuid;
begin
 perform private.bmw_affiliate_require_operator();
 if p_id is null or p_expected is distinct from 'requested' or p_next is null or p_next not in ('reviewing','rejected','cancelled') then
 raise exception 'affiliate_payout_transition_invalid' using errcode='22023'; end if;
 select affiliate_id into v_affiliate from private.bmw_affiliate_payouts where id=p_id;
 if v_affiliate is null then raise exception 'affiliate_payout_missing' using errcode='P0002'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 select * into v_payout from private.bmw_affiliate_payouts where id=p_id for update;
 if v_payout.status is distinct from p_expected then raise exception 'affiliate_payout_state_changed' using errcode='40001'; end if;
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 if p_next='reviewing' and (
 not exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=v_affiliate and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id))
 or exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions c on c.id=d.commission_id where c.affiliate_id=v_affiliate)
 or exists(select 1 from private.bmw_affiliate_payout_items i join private.bmw_affiliate_commissions c on c.id=i.commission_id
 where i.payout_id=p_id and (
 not exists(select 1 from private.bmw_affiliate_payment_clearance k where k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id and k.clear and k.checked_at between pg_catalog.now()-interval '15 minutes' and pg_catalog.now())
 or exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=c.id)
 or exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined')))) then
 raise exception 'affiliate_payout_clearance_required' using errcode='23514'; end if;
 if p_next='reviewing' then
  perform private.bmw_affiliate_bind_payout_destination(p_id);
 end if;
 update private.bmw_affiliate_payouts set status=p_next where id=p_id;
 if p_next in ('rejected','cancelled') then
 delete from private.bmw_affiliate_payout_reservations where payout_id=p_id;
 for v_adjustment in select a.id from private.bmw_affiliate_payment_adjustments a join private.bmw_affiliate_payout_items i on i.commission_id=a.commission_id where i.payout_id=p_id loop
 perform private.bmw_affiliate_apply_recorded_adjustment(v_adjustment);
 end loop;
 end if;
 insert into private.bmw_affiliate_payout_events(payout_id,actor_user_id,previous_status,next_status) values(p_id,auth.uid(),p_expected,p_next);
 perform private.bmw_affiliate_assert_payout_integrity(p_id);
 return p_next;
end;
$$;
revoke all on function private.bmw_affiliate_review_payout(uuid,text,text) from public,anon,authenticated,service_role;
commit;
