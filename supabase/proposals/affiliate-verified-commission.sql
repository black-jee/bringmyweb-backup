-- PROPOSAL ONLY: no grants, trigger, deployment or payment-path changes.
-- Depends on the affiliate foundation and mode-aware Live payment evidence schema.
begin;
alter table private.bmw_affiliate_program_settings add column accrual_enabled boolean not null default false;
alter table private.bmw_affiliate_commissions
  add column publishing_order_id uuid unique references private.site_publishing_orders(id) on delete restrict;

create or replace function private.bmw_affiliate_record_verified_order(p_order_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid;
  v_order private.site_publishing_orders%rowtype;
  v_affiliate uuid;
  v_commission uuid;
begin
  perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and accrual_enabled for share;
  if not found then return null; end if;
  select owner_user_id into v_owner from private.site_publishing_orders where id=p_order_id and payment_mode='live';
  if v_owner is null then return null; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
  select * into v_order from private.site_publishing_orders where id=p_order_id and owner_user_id=v_owner and payment_mode='live';
  if not found or v_order.status is distinct from 'paid' or v_order.paid_at is null or v_order.paid_at>pg_catalog.now() or v_order.currency is distinct from 'INR' or v_order.amount_minor not in (30000,70000,120000) then return null; end if;
  if not exists(select 1 from private.site_publishing_payment_evidence e
    where e.order_id=v_order.id and e.payment_mode='live' and e.provider_order_id=v_order.provider_order_id
      and e.provider_payment_id=v_order.provider_payment_id and e.amount_minor=v_order.amount_minor
      and e.currency=v_order.currency and e.processing_status='processed' and e.processed_at is not null and e.processed_at<=pg_catalog.now()) then return null; end if;
  -- Conservative first-purchase rule: any earlier paid Live publishing order disqualifies.
  if exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner
      and o.payment_mode='live' and o.status='paid' and o.id<>v_order.id and (o.paid_at is null or (o.paid_at,o.id)<(v_order.paid_at,v_order.id))) then return null; end if;
  -- An earlier upgrade implies a previous paid entitlement, even if its
  -- original publishing order was historical or reconciled separately.
  if exists(select 1 from private.site_live_payment_upgrade_orders u where u.owner_user_id=v_owner and u.status='paid' and (u.paid_at is null or u.paid_at<=v_order.paid_at)) then return null; end if;
  select a.id into v_affiliate from private.bmw_affiliate_attributions t
    join private.bmw_affiliates a on a.id=t.affiliate_id
    join auth.users u on u.id=a.owner_user_id
    where t.referred_user_id=v_owner and a.owner_user_id<>v_owner and a.status='active'
      and v_order.paid_at>=t.attributed_at and v_order.paid_at<t.expires_at
      and (u.banned_until is null or u.banned_until<=pg_catalog.now())
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
      and not exists(select 1 from private.account_deletion_jobs d where d.user_id=a.owner_user_id)
    for share of a;
  if v_affiliate is null then return null; end if;
  -- Review requests are not proof of refund completion; block accrual conservatively.
  if exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=v_order.id and r.status<>'declined') then return null; end if;
  insert into private.bmw_affiliate_commissions(affiliate_id,referred_user_id,provider_payment_id,payment_mode,currency,eligible_amount_minor,captured_at,eligible_after,publishing_order_id)
    values(v_affiliate,v_owner,v_order.provider_payment_id,'live','INR',v_order.amount_minor,v_order.paid_at,v_order.paid_at+interval '15 days',v_order.id)
    on conflict do nothing returning id into v_commission;
  if v_commission is null then
    select id into v_commission from private.bmw_affiliate_commissions where publishing_order_id=v_order.id and provider_payment_id=v_order.provider_payment_id and referred_user_id=v_owner and affiliate_id=v_affiliate;
  end if;
  return v_commission;
end;
$$;
revoke all on function private.bmw_affiliate_record_verified_order(uuid) from public,anon,authenticated,service_role;
-- No approval/payout routine: verified provider refund/chargeback reconciliation,
-- eligibility across historical/upgrade lanes and deletion retention must be
-- implemented and tested before commissions can become payable.
commit;
