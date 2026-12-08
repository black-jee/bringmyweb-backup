-- Closed candidate: trusted server reconciliation only. No public RPC or grants.
begin;
create function private.bmw_affiliate_record_verified_adjustment(
 p_payment_id text,p_event_id text,p_adjustment_id text,p_kind text,
 p_amount_minor integer,p_currency text,p_mode text,p_digest text,p_occurred_at timestamptz
) returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_commission private.bmw_affiliate_commissions%rowtype;v_existing private.bmw_affiliate_payment_adjustments%rowtype;v_id uuid;
begin
 if p_payment_id is null or p_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
 or p_event_id is null or char_length(p_event_id) not between 1 and 160
 or p_kind is null or p_kind not in ('refund','chargeback')
 or p_adjustment_id is null or (p_kind='refund' and p_adjustment_id !~ '^rfnd_[A-Za-z0-9_-]{1,120}$') or (p_kind='chargeback' and p_adjustment_id !~ '^disp_[A-Za-z0-9_-]{1,120}$')
 or p_amount_minor is null or p_amount_minor<=0 or p_currency is distinct from 'INR' or p_mode is distinct from 'live'
 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$' or p_occurred_at is null or p_occurred_at>pg_catalog.now() then
 raise exception 'affiliate_adjustment_invalid' using errcode='22023';end if;
 select * into v_commission from private.bmw_affiliate_commissions where provider_payment_id=p_payment_id and payment_mode='live';
 if not found then return null;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_commission.affiliate_id::text,0));
 select * into v_commission from private.bmw_affiliate_commissions where id=v_commission.id for update;
 if p_amount_minor>v_commission.eligible_amount_minor or p_occurred_at<v_commission.captured_at then raise exception 'affiliate_adjustment_mismatch' using errcode='23514';end if;
 insert into private.bmw_affiliate_payment_adjustments(commission_id,provider_event_id,provider_adjustment_id,kind,amount_minor,currency,payment_mode,payload_sha256,occurred_at)
 values(v_commission.id,p_event_id,p_adjustment_id,p_kind,p_amount_minor,p_currency,p_mode,p_digest,p_occurred_at)
 on conflict do nothing returning id into v_id;
 if v_id is null then
  select * into v_existing from private.bmw_affiliate_payment_adjustments where provider_adjustment_id=p_adjustment_id;
  if not found or v_existing.commission_id is distinct from v_commission.id or v_existing.kind is distinct from p_kind or v_existing.amount_minor is distinct from p_amount_minor or v_existing.occurred_at is distinct from p_occurred_at or v_existing.payload_sha256 is distinct from p_digest
   or exists(select 1 from private.bmw_affiliate_payment_adjustments where provider_event_id=p_event_id and id<>v_existing.id) then
   raise exception 'affiliate_adjustment_identity_conflict' using errcode='23514';end if;
  v_id:=v_existing.id;
 end if;
 -- Revocation applies even if enrollment or withdrawals have since been disabled.
 update private.bmw_affiliate_payment_clearance set clear=false where commission_id=v_commission.id;
 perform private.bmw_affiliate_apply_recorded_adjustment(v_id);
 return v_id;
end $fn$;
revoke all on function private.bmw_affiliate_record_verified_adjustment(text,text,text,text,integer,text,text,text,timestamptz) from public,anon,authenticated,service_role;
-- The digest is evidence integrity, not authentication. Never expose this
-- routine to customers or accept arbitrary client-supplied provider evidence.
commit;
