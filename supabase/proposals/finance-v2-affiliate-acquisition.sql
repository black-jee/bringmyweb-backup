-- Finance V2 first-acquisition attribution foundation. Rollback-only proposal.
-- No payable earnings, payout requests, legacy affiliate ledger writes or public RPC.
-- Requires refund and dispute proposals. Plan rate is the baseline only; personal
-- override policy, fee/tax base, holding period and payout reconciliation are pending.
create table private.finance_v2_affiliate_snapshots(
 order_id uuid primary key references private.finance_v2_orders(id),
 account_id uuid not null, affiliate_id uuid,
 rate_bps integer not null check(rate_bps between 0 and 5000),
 eligibility text not null check(eligibility in ('direct','referred','prior_purchase')),
 attribution_at timestamptz, attribution_expires_at timestamptz,
 frozen_at timestamptz not null default clock_timestamp(),
 check((eligibility='referred' and affiliate_id is not null and attribution_at is not null and attribution_expires_at>frozen_at and attribution_at<=frozen_at) or
 (eligibility in ('direct','prior_purchase') and affiliate_id is null and rate_bps=0 and attribution_at is null and attribution_expires_at is null))
);
create table private.finance_v2_first_acquisitions(
 account_id uuid primary key,
 order_id uuid not null unique references private.finance_v2_captures(order_id),
 affiliate_id uuid, rate_bps integer not null check(rate_bps between 0 and 5000),
 eligibility text not null check(eligibility in ('direct','referred','prior_purchase')),
 captured_minor integer not null check(captured_minor>0),
 capture_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 check((eligibility='referred' and affiliate_id is not null) or
 (eligibility in ('direct','prior_purchase') and affiliate_id is null and rate_bps=0))
);
alter table private.finance_v2_affiliate_snapshots enable row level security;
alter table private.finance_v2_first_acquisitions enable row level security;
revoke all on private.finance_v2_affiliate_snapshots,private.finance_v2_first_acquisitions from public,anon,authenticated,service_role;
create trigger finance_v2_affiliate_snapshot_immutable before update or delete on private.finance_v2_affiliate_snapshots
for each row execute function private.finance_v2_refund_immutable();
create trigger finance_v2_first_acquisition_immutable before update or delete on private.finance_v2_first_acquisitions
for each row execute function private.finance_v2_refund_immutable();

create function private.finance_v2_prior_acquisition(p_account uuid,p_exclude_order uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from private.commercial_test_acquisitions where account_id=p_account)
 or exists(select 1 from private.site_test_payment_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.site_publishing_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.bmw_affiliate_commissions where referred_user_id=p_account and payment_mode='test')
 or exists(select 1 from private.bmw_test_affiliate_earnings where referred_user_id=p_account)
 or exists(select 1 from private.finance_v2_first_acquisitions where account_id=p_account)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_account and o.id is distinct from p_exclude_order)
$$;
revoke all on function private.finance_v2_prior_acquisition(uuid,uuid) from public,anon,authenticated,service_role;

-- Called by a future reviewed reservation/claim adapter while holding the account lock.
-- A browser must never supply the affiliate ID or the rate.
create function private.finance_v2_freeze_affiliate(p_order uuid,p_account uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_affiliate_snapshots%rowtype;
 partner uuid; attributed timestamptz; expires timestamptz; rate int:=0; eligibility text:='direct'; at_time timestamptz;
begin
 if p_account is null then raise exception 'finance_v2_affiliate_identity_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_account for update;
 if not found then raise exception 'finance_v2_affiliate_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_affiliate_snapshots where order_id=o.id;
 if found then return to_jsonb(s);end if;
 if o.status<>'reserved' or o.payment_mode<>'test' or exists(select 1 from private.finance_v2_provider_orders where order_id=o.id) then raise exception 'finance_v2_affiliate_freeze_before_provider' using errcode='55000';end if;
 at_time:=clock_timestamp();
 if private.finance_v2_prior_acquisition(p_account,o.id) then eligibility:='prior_purchase';
 elsif o.affiliate_bps>0 and exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
  select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
  from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id join auth.users u on u.id=a.owner_user_id
  where t.referred_user_id=p_account and t.attributed_at<=at_time and t.expires_at>at_time
  and a.owner_user_id<>p_account and a.status='active'
  and (u.banned_until is null or u.banned_until<=at_time)
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
  for share of t,a;
  if partner is not null then eligibility:='referred';rate:=o.affiliate_bps;end if;
 end if;
 insert into private.finance_v2_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,eligibility,attribution_at,attribution_expires_at,frozen_at)
 values(o.id,p_account,partner,rate,eligibility,attributed,expires,at_time) returning * into s;
 return to_jsonb(s);
end $$;
revoke all on function private.finance_v2_freeze_affiliate(uuid,uuid) from public,anon,authenticated,service_role;

-- Called only after a durable exact capture. Consume first acquisition even
-- if fulfillment fails or there is no affiliate. Never re-award after refunds.
create function private.finance_v2_record_first_acquisition(p_order uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; s private.finance_v2_affiliate_snapshots%rowtype; a private.finance_v2_first_acquisitions%rowtype;
begin
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order;
 if o.payment_mode<>'test' or c.amount_minor<>o.amount_minor or c.currency<>o.currency then raise exception 'finance_v2_affiliate_capture_mismatch' using errcode='23514';end if;
 select * into a from private.finance_v2_first_acquisitions where account_id=o.account_id;
 if found then return jsonb_build_object('recorded',a.order_id=o.id,'duplicate',a.order_id=o.id,'prior_purchase',a.order_id<>o.id,'payable',false);end if;
 select * into s from private.finance_v2_affiliate_snapshots where order_id=o.id and account_id=o.account_id;
 if not found or c.recorded_at<s.frozen_at then raise exception 'finance_v2_affiliate_snapshot_required' using errcode='55000';end if;
 if private.finance_v2_prior_acquisition(o.account_id,o.id) then s.eligibility:='prior_purchase';s.affiliate_id:=null;s.rate_bps:=0;end if;
 insert into private.finance_v2_first_acquisitions(account_id,order_id,affiliate_id,rate_bps,eligibility,captured_minor,capture_at)
 values(o.account_id,o.id,s.affiliate_id,s.rate_bps,s.eligibility,c.amount_minor,c.provider_created_at);
 return jsonb_build_object('recorded',true,'duplicate',false,'prior_purchase',s.eligibility='prior_purchase','payable',false);
end $$;
revoke all on function private.finance_v2_record_first_acquisition(uuid) from public,anon,authenticated,service_role;

create view private.finance_v2_affiliate_candidates with(security_invoker=true) as
select a.account_id,a.order_id,a.affiliate_id,a.rate_bps,a.captured_minor,a.capture_at,
 floor(a.captured_minor::numeric*a.rate_bps/10000)::bigint as gross_candidate_minor,
 case when r.review_required then 'financial_review' when s.order_id is null then 'fulfillment_pending' else 'policy_review' end as candidate_status,
 false as payable
from private.finance_v2_first_acquisitions a join private.finance_v2_payment_review r on r.order_id=a.order_id
left join private.finance_v2_settlements s on s.order_id=a.order_id
where a.eligibility='referred';
revoke all on private.finance_v2_affiliate_candidates from public,anon,authenticated,service_role;
-- No payout eligibility is calculated. A gross candidate is not an earned balance.
