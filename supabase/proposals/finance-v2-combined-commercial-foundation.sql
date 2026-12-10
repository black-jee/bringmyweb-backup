-- Combined Finance V2 commercial foundation, guarded Testing001 installation candidate.
-- All gates must be closed; no prior V2 orders. No payment, payout or entitlement
-- activation. No legacy data changes. Provider capture survives an affiliate bookkeeping failure; settlement
-- is held until the first acquisition record exists. Personal offers supersede the reserve portion of the review fence.
do $$begin
 if exists(select 1 from private.finance_v2_checkout_release where enabled or provider_ready or fulfillment_ready or cutover_ready or legacy_new_orders_retired or pilot_account_id is not null)
 or exists(select 1 from private.finance_v2_orders) then raise exception 'finance_v2_install_requires_closed_empty_lane';end if;
end $$;
-- Finance V2 refund evidence foundation. Proposal, not a migration or refund API.
-- Only a trusted server that verifies Razorpay Test Mode processed refunds may
-- call the private ingestion helper. No refund issuance or entitlement mutation.
create table private.finance_v2_refunds(
 refund_id text primary key check(refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.finance_v2_captures(order_id),
 provider_payment_id text not null,
 amount_minor integer not null check(amount_minor>0),
 currency text not null check(currency='INR'),
 provider_created_at timestamptz not null check(isfinite(provider_created_at)),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp()
);
create index finance_v2_refund_order on private.finance_v2_refunds(order_id);
alter table private.finance_v2_refunds enable row level security;
revoke all on private.finance_v2_refunds from public,anon,authenticated,service_role;
create function private.finance_v2_refund_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'finance_v2_refund_evidence_immutable' using errcode='23514';end $$;
revoke all on function private.finance_v2_refund_immutable() from public,anon,authenticated,service_role;
create trigger finance_v2_refund_immutable before update or delete on private.finance_v2_refunds
for each row execute function private.finance_v2_refund_immutable();

create function private.finance_v2_record_processed_refund(p_order uuid,p_refund text,p_payment text,p_amount integer,p_currency text,p_created timestamptz,p_hash text)
returns jsonb language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; existing private.finance_v2_refunds%rowtype; total bigint;
begin
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_amount<=0 or p_created is null or not isfinite(p_created) or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $$;
revoke all on function private.finance_v2_record_processed_refund(uuid,text,text,integer,text,timestamptz,text) from public,anon,authenticated,service_role;

create view private.finance_v2_refund_totals with(security_invoker=true) as
select c.order_id,c.amount_minor as captured_minor,coalesce(sum(r.amount_minor),0) as refunded_minor,
 c.amount_minor-coalesce(sum(r.amount_minor),0) as remaining_minor,count(r.refund_id) as refund_count,
 case when count(r.refund_id)=0 then 'no_recorded_refund' when sum(r.amount_minor)=c.amount_minor then 'fully_refunded_review' else 'partially_refunded_review' end as review_status
from private.finance_v2_captures c left join private.finance_v2_refunds r on r.order_id=c.order_id group by c.order_id,c.amount_minor;
revoke all on private.finance_v2_refund_totals from public,anon,authenticated,service_role;
-- No recorded refund is not proof of no provider refund.
-- This ledger does not decide access, disputes, commission or refund policy.

-- Proposal: immutable provider-verified Test Mode dispute events.
-- A recorded dispute is a manual-review signal, not a refund or a final loss.
-- Never automatically resolve a hold from an event arriving out of order.
-- Requires finance-v2-refund-evidence.sql.
create table private.finance_v2_dispute_events(
 event_id text primary key check(length(event_id) between 1 and 200),
 dispute_id text not null check(dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.finance_v2_captures(order_id),
 provider_payment_id text not null,
 disputed_minor integer not null check(disputed_minor>0),
 deducted_minor integer not null check(deducted_minor>=0),
 currency text not null check(currency='INR'),
 event_kind text not null,
 provider_status text not null,
 provider_event_at timestamptz not null check(isfinite(provider_event_at)),
 payload_sha256 text not null check(payload_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp(),
 check((event_kind in ('created','action_required') and provider_status='open') or
 (event_kind='under_review' and provider_status='under_review') or
 (event_kind='won' and provider_status='won') or (event_kind='lost' and provider_status='lost') or
 (event_kind='closed' and provider_status='closed'))
);
create index finance_v2_dispute_order on private.finance_v2_dispute_events(order_id);
create index finance_v2_dispute_identity on private.finance_v2_dispute_events(dispute_id);
alter table private.finance_v2_dispute_events enable row level security;
revoke all on private.finance_v2_dispute_events from public,anon,authenticated,service_role;
create trigger finance_v2_dispute_immutable before update or delete on private.finance_v2_dispute_events
for each row execute function private.finance_v2_refund_immutable();

create function private.finance_v2_record_dispute(p_order uuid,p_event text,p_dispute text,p_payment text,p_amount integer,p_deducted integer,p_currency text,p_kind text,p_status text,p_at timestamptz,p_hash text)
returns jsonb language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; e private.finance_v2_dispute_events%rowtype;
begin
 if p_event is null or length(p_event) not between 1 and 200 or p_dispute is null or p_dispute !~ '^disp_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_amount<=0 or p_deducted is null or p_deducted<0 or p_at is null or not isfinite(p_at) or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or not coalesce((p_kind in ('created','action_required') and p_status='open') or (p_kind='under_review' and p_status='under_review') or (p_kind='won' and p_status='won') or (p_kind='lost' and p_status='lost') or (p_kind='closed' and p_status='closed'),false) then raise exception 'finance_v2_dispute_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or greatest(p_amount,p_deducted)>c.amount_minor or p_at<c.provider_created_at or p_at>clock_timestamp() then raise exception 'finance_v2_dispute_capture_mismatch' using errcode='23514';end if;
 -- Serialize dispute identity even for two different captured orders.
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_dispute:'||p_dispute,0));
 if exists(select 1 from private.commercial_test_dispute_events l where l.event_id=p_event or l.dispute_id=p_dispute) then raise exception 'finance_v2_dispute_legacy_collision' using errcode='23505';end if;
 select * into e from private.finance_v2_dispute_events where event_id=p_event;
 if found then
  if (e.order_id,e.dispute_id,e.provider_payment_id,e.disputed_minor,e.deducted_minor,e.currency,e.event_kind,e.provider_status,e.provider_event_at,e.payload_sha256) is distinct from (p_order,p_dispute,p_payment,p_amount,p_deducted,p_currency,p_kind,p_status,p_at,p_hash) then raise exception 'finance_v2_dispute_event_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'review_required',true);
 end if;
 if exists(select 1 from private.finance_v2_dispute_events x where x.dispute_id=p_dispute and (x.order_id<>p_order or x.provider_payment_id<>p_payment or x.currency<>p_currency)) then raise exception 'finance_v2_dispute_identity_conflict' using errcode='23505';end if;
 insert into private.finance_v2_dispute_events(event_id,dispute_id,order_id,provider_payment_id,disputed_minor,deducted_minor,currency,event_kind,provider_status,provider_event_at,payload_sha256)
 values(p_event,p_dispute,p_order,p_payment,p_amount,p_deducted,p_currency,p_kind,p_status,p_at,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'review_required',true);
end $$;
revoke all on function private.finance_v2_record_dispute(uuid,text,text,text,integer,integer,text,text,text,timestamptz,text) from public,anon,authenticated,service_role;

-- Separate refunds from dispute observations. Do not add deduction amounts
-- across lifecycle events; these are snapshots, not additive transactions.
create view private.finance_v2_payment_review with(security_invoker=true) as
select r.*,exists(select 1 from private.finance_v2_dispute_events d where d.order_id=r.order_id) as has_dispute_history,
 (r.refund_count>0 or exists(select 1 from private.finance_v2_dispute_events d where d.order_id=r.order_id)) as review_required
from private.finance_v2_refund_totals r;
revoke all on private.finance_v2_payment_review from public,anon,authenticated,service_role;

-- Conservative settlement review fence for any recorded adverse event.
-- Account-level renewal holds are intentional pending reconciliation policy.
create function private.finance_v2_account_payment_review(p_account uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required)
$$;
revoke all on function private.finance_v2_account_payment_review(uuid) from public,anon,authenticated,service_role;
-- No provider ingestion endpoint, automatic hold release or access revocation.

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

-- Proposal only. Owner can apply a time-limited partner-specific rate (0–50%).
-- A latest disabled or expired revision falls back to the plan rate; old
-- revisions never become active again. No existing order is repriced.
create table private.finance_v2_affiliate_rate_revisions(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null references private.bmw_affiliates(id),
 revision integer not null check(revision>0),
 rate_bps integer not null check(rate_bps between 0 and 5000),
 enabled boolean not null, expires_at timestamptz not null check(isfinite(expires_at)),
 reason text not null check(length(reason) between 5 and 500),
 changed_by uuid not null, created_at timestamptz not null default clock_timestamp(),
 unique(affiliate_id,revision)
);
alter table private.finance_v2_affiliate_rate_revisions enable row level security;
revoke all on private.finance_v2_affiliate_rate_revisions from public,anon,authenticated,service_role;
create trigger finance_v2_rate_immutable before update or delete on private.finance_v2_affiliate_rate_revisions
for each row execute function private.finance_v2_refund_immutable();
alter table private.finance_v2_affiliate_snapshots add column override_revision_id uuid references private.finance_v2_affiliate_rate_revisions(id);

create function public.finance_v2_owner_save_affiliate_rate(p_affiliate uuid,p_expected_revision integer,p_rate_bps integer,p_enabled boolean,p_expires timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); previous integer; r private.finance_v2_affiliate_rate_revisions%rowtype; at_time timestamptz;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_affiliate is null or p_expected_revision is null or p_expected_revision<0 or p_rate_bps is null or p_rate_bps not between 0 and 5000 or p_enabled is null or p_expires is null or not isfinite(p_expires) or p_reason is null or length(trim(p_reason)) not between 5 and 500 then raise exception 'finance_v2_rate_invalid' using errcode='22023';end if;
 -- Lock affiliate row before partner-specific advisory lock, matching snapshot order.
 perform 1 from private.bmw_affiliates a where a.id=p_affiliate and (not p_enabled or a.status='active') for share;
 if not found then raise exception 'finance_v2_affiliate_unavailable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_affiliate_rate:'||p_affiliate::text,0));
 at_time:=clock_timestamp();
 if p_enabled and (p_expires<=at_time or p_expires>at_time+interval '365 days') then raise exception 'finance_v2_rate_expiry_invalid' using errcode='22023';end if;
 select coalesce(max(revision),0) into previous from private.finance_v2_affiliate_rate_revisions where affiliate_id=p_affiliate;
 if previous<>p_expected_revision then raise exception 'finance_v2_rate_revision_conflict' using errcode='40001';end if;
 insert into private.finance_v2_affiliate_rate_revisions(affiliate_id,revision,rate_bps,enabled,expires_at,reason,changed_by)
 values(p_affiliate,previous+1,p_rate_bps,p_enabled,p_expires,trim(p_reason),actor) returning * into r;
 return jsonb_build_object('id',r.id,'affiliate_id',r.affiliate_id,'revision',r.revision,'rate_bps',r.rate_bps,'enabled',r.enabled,'expires_at',r.expires_at);
end $$;
revoke all on function public.finance_v2_owner_save_affiliate_rate(uuid,integer,integer,boolean,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_save_affiliate_rate(uuid,integer,integer,boolean,timestamptz,text) to authenticated;

create function public.finance_v2_owner_affiliate_rates(p_limit integer default 50,p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); rows jsonb;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000 then raise exception 'finance_v2_rate_page_invalid' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.affiliate_id),'[]'::jsonb) into rows from (
 select a.id as affiliate_id,a.referral_code,a.status,coalesce(r.revision,0) as revision,r.rate_bps,r.expires_at,coalesce(r.enabled and r.expires_at>clock_timestamp(),false) as active_override
 from private.bmw_affiliates a left join lateral(select v.* from private.finance_v2_affiliate_rate_revisions v where v.affiliate_id=a.id order by v.revision desc limit 1) r on true
 order by a.id limit p_limit offset p_offset) x;
 return rows;
end $$;
revoke all on function public.finance_v2_owner_affiliate_rates(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_affiliate_rates(integer,integer) to authenticated;

create or replace function private.finance_v2_freeze_affiliate(p_order uuid,p_account uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_affiliate_snapshots%rowtype;
 partner uuid; override_row private.finance_v2_affiliate_rate_revisions%rowtype; attributed timestamptz; expires timestamptz; rate int:=0; eligibility text:='direct'; at_time timestamptz;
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
 elsif exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
  select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
  from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id join auth.users u on u.id=a.owner_user_id
  where t.referred_user_id=p_account and t.attributed_at<=at_time and t.expires_at>at_time
  and a.owner_user_id<>p_account and a.status='active'
  and (u.banned_until is null or u.banned_until<=at_time)
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
  for share of t,a;
  if partner is not null then
   perform pg_advisory_xact_lock(hashtextextended('finance_v2_affiliate_rate:'||partner::text,0));
   at_time:=clock_timestamp();
   if expires<=at_time then partner:=null;attributed:=null;expires:=null;
   else
    select * into override_row from private.finance_v2_affiliate_rate_revisions where affiliate_id=partner order by revision desc limit 1;
    rate:=o.affiliate_bps;
    if override_row.enabled and override_row.expires_at>at_time then rate:=override_row.rate_bps;else override_row.id:=null;end if;
    if rate>0 then eligibility:='referred';else partner:=null;attributed:=null;expires:=null;override_row.id:=null;end if;
   end if;
  end if;
 end if;
 insert into private.finance_v2_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,eligibility,attribution_at,attribution_expires_at,frozen_at,override_revision_id)
 values(o.id,p_account,partner,rate,eligibility,attributed,expires,at_time,override_row.id) returning * into s;
 return to_jsonb(s);
end $$;

-- Attribution remains first-purchase-only; no payout authorization.

-- Closed proposal: account-specific discount, one successful redemption per account/plan.
-- Requires refund/dispute review proposal; this reserve definition supersedes the
-- reserve portion of payment-review-fence. Apply only in a combined reviewed package.
create table private.finance_v2_personal_offer_revisions(
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null,plan_id uuid not null,plan_revision integer not null,
 revision integer not null check(revision>0),discount_bps integer not null check(discount_bps between 1 and 9000),
 enabled boolean not null,expires_at timestamptz not null check(isfinite(expires_at)),
 reason text not null check(length(reason) between 5 and 500),changed_by uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(account_id,plan_id,revision),
 foreign key(plan_id,plan_revision) references private.finance_v2_plan_revisions(plan_id,revision)
);
create table private.finance_v2_offer_bindings(
 order_id uuid primary key references private.finance_v2_orders(id),
 account_id uuid not null,plan_id uuid not null,
 offer_revision_id uuid not null references private.finance_v2_personal_offer_revisions(id),
 amount_minor integer not null check(amount_minor>=1000),
 bound_at timestamptz not null default clock_timestamp()
);
create index finance_v2_offer_account_plan on private.finance_v2_offer_bindings(account_id,plan_id);
alter table private.finance_v2_personal_offer_revisions enable row level security;
alter table private.finance_v2_offer_bindings enable row level security;
revoke all on private.finance_v2_personal_offer_revisions,private.finance_v2_offer_bindings from public,anon,authenticated,service_role;
create trigger finance_v2_offer_revision_immutable before update or delete on private.finance_v2_personal_offer_revisions for each row execute function private.finance_v2_refund_immutable();
create trigger finance_v2_offer_binding_immutable before update or delete on private.finance_v2_offer_bindings for each row execute function private.finance_v2_refund_immutable();
alter table private.finance_v2_orders drop constraint finance_v2_orders_price_reason_check;
alter table private.finance_v2_orders add constraint finance_v2_orders_price_reason_check check(price_reason in ('regular','first_purchase','personal_offer'));

create function public.finance_v2_owner_save_personal_offer(p_account uuid,p_plan uuid,p_plan_revision integer,p_expected_revision integer,p_discount_bps integer,p_enabled boolean,p_expires timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); v private.finance_v2_plan_revisions%rowtype; previous integer; result private.finance_v2_personal_offer_revisions%rowtype; at_time timestamptz; package text;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_account is null or p_plan is null or p_plan_revision is null or p_expected_revision is null or p_expected_revision<0 or p_discount_bps is null or p_discount_bps not between 1 and 9000 or p_enabled is null or p_expires is null or not isfinite(p_expires) or p_reason is null or length(trim(p_reason)) not between 5 and 500 then raise exception 'finance_v2_offer_invalid' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 if not exists(select 1 from auth.users u where u.id=p_account and (not p_enabled or ((u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)))) then raise exception 'finance_v2_offer_account_unavailable' using errcode='55000';end if;
 select package_id into strict package from private.finance_v2_plans where id=p_plan;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||package,0));
 select * into strict v from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_plan_revision;
 if p_enabled and (not v.enabled or exists(select 1 from private.finance_v2_plan_revisions x where x.plan_id=p_plan and x.revision>p_plan_revision)) then raise exception 'finance_v2_price_changed' using errcode='40001';end if;
 at_time:=clock_timestamp();
 if p_enabled and (p_expires<=at_time or p_expires>at_time+interval '365 days') then raise exception 'finance_v2_offer_expiry_invalid' using errcode='22023';end if;
 select coalesce(max(revision),0) into previous from private.finance_v2_personal_offer_revisions where account_id=p_account and plan_id=p_plan;
 if previous<>p_expected_revision then raise exception 'finance_v2_offer_revision_conflict' using errcode='40001';end if;
 if p_enabled and exists(select 1 from private.finance_v2_offer_bindings b join private.finance_v2_orders o on o.id=b.order_id where b.account_id=p_account and b.plan_id=p_plan and (o.status<>'cancelled' or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id))) then raise exception 'finance_v2_offer_already_bound' using errcode='55000';end if;
 insert into private.finance_v2_personal_offer_revisions(account_id,plan_id,plan_revision,revision,discount_bps,enabled,expires_at,reason,changed_by)
 values(p_account,p_plan,p_plan_revision,previous+1,p_discount_bps,p_enabled,p_expires,trim(p_reason),actor) returning * into result;
 return to_jsonb(result)-'changed_by'-'reason';
end $$;
revoke all on function public.finance_v2_owner_save_personal_offer(uuid,uuid,integer,integer,integer,boolean,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_save_personal_offer(uuid,uuid,integer,integer,integer,boolean,timestamptz,text) to authenticated;
-- An exact account lookup, no public customer directory.
create function public.finance_v2_owner_personal_offers(p_account uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if not coalesce(private.is_active_account(),false) or p_account is null then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.plan_id),'[]'::jsonb) into result from (
 select distinct on(plan_id) plan_id,plan_revision,revision,discount_bps,enabled,expires_at,id from private.finance_v2_personal_offer_revisions where account_id=p_account order by plan_id,revision desc limit 100) x;
 return result;
end $$;
revoke all on function public.finance_v2_owner_personal_offers(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_personal_offers(uuid) to authenticated;
-- The installed price function is the baseline; the reserve guard requires the
-- payment review helper. Do not install this in parallel with a different patch.
do $$begin if md5(pg_get_functiondef('private.finance_v2_price(uuid,uuid,uuid,integer)'::regprocedure)) is distinct from '30c9477757005cc52fccf4bd367c1ad0' then raise exception 'finance_v2_offer_price_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION private.finance_v2_price(p_actor uuid, p_draft uuid, p_plan uuid, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.site_drafts%rowtype; v private.finance_v2_plan_revisions%rowtype; first_purchase boolean; due integer; offer private.finance_v2_personal_offer_revisions%rowtype; reason text; offer_due integer;
begin
 if p_actor is null or p_actor is distinct from auth.uid() or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select s.* into d from public.site_drafts s join public.site_projects p on p.id=s.project_id and p.owner_user_id=s.owner_user_id
 join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(s.package_id,s.package_version,s.schema_version)
 where s.id=p_draft and s.owner_user_id=p_actor and p.status in ('draft','published') and rel.is_active;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select r.* into v from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions x where x.plan_id=p.id order by x.revision desc limit 1) r
 where p.id=p_plan and p.package_id=d.package_id;
 if not found or not v.enabled or v.revision is distinct from p_revision then raise exception 'finance_v2_price_changed' using errcode='40001';end if;
 -- Do not regrant first-purchase discounts to historically paid accounts.
 -- Verified V2 capture evidence must be included when settlement is installed.
 first_purchase:=not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_actor)
 and not exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_actor);
 due:=case when first_purchase and v.first_amount_minor is not null then v.first_amount_minor else v.amount_minor end;
 reason:=case when due<v.amount_minor then 'first_purchase' else 'regular' end;
 select x.* into offer from private.finance_v2_personal_offer_revisions x
 where x.account_id=p_actor and x.plan_id=p_plan order by x.revision desc limit 1;
 if found and offer.enabled and offer.expires_at>clock_timestamp() and offer.plan_revision=p_revision
 and not exists(select 1 from private.finance_v2_offer_bindings b join private.finance_v2_orders o on o.id=b.order_id where b.account_id=p_actor and b.plan_id=p_plan and (o.status<>'cancelled' or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id))) then
  offer_due:=greatest(1000,ceil(v.amount_minor::numeric*(10000-offer.discount_bps)/10000)::integer);
  if offer_due<due then due:=offer_due;reason:='personal_offer';else offer.id:=null;end if;
 else offer.id:=null;end if;
 return jsonb_build_object('plan_id',v.plan_id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',due,'regular_minor',v.amount_minor,'price_reason',reason,'offer_revision_id',offer.id,'currency','INR','project_id',d.project_id,'draft_id',d.id,'draft_revision',d.revision,'package_id',d.package_id,'payment_enabled',private.finance_v2_pilot_allowed(p_actor));
end $function$;
do $$begin if md5(pg_get_functiondef('public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid)'::regprocedure)) is distinct from 'fc0eac683f7c014a65509b2661214cbf' then raise exception 'finance_v2_offer_reserve_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_reserve_order(p_draft uuid, p_plan uuid, p_revision integer, p_expected_amount_minor integer, p_expected_draft_revision bigint, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); q jsonb; o private.finance_v2_orders%rowtype; d public.site_drafts%rowtype; rate integer;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_request is null or p_expected_amount_minor is null or p_expected_draft_revision is null then raise exception 'finance_v2_order_identity_required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Exact replay stays available even if catalogue price or pilot changes.
 select * into o from private.finance_v2_orders where account_id=actor and request_id=p_request;
 if found then
  if (o.draft_id,o.plan_id,o.plan_revision,o.amount_minor,o.draft_revision) is distinct from (p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision) then raise exception 'finance_v2_request_conflict' using errcode='23505';end if;
  return private.finance_v2_order_view(o);
 end if;
 if private.finance_v2_account_payment_review(actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
 perform 1 from private.finance_v2_checkout_release where singleton for share;
 if not private.finance_v2_pilot_allowed(actor) then raise exception 'finance_v2_checkout_closed' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_orders where account_id=actor and status='reserved') then raise exception 'finance_v2_existing_order' using errcode='55000';end if;
 select * into d from public.site_drafts where id=p_draft and owner_user_id=actor;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(d.project_id::text,0));
 -- Temporary compatibility guard for outstanding old orders and site bindings.
 -- Must be consolidated into one cross-generation guard before pilot release.
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(d.project_id)
 or not private.site_legal_action_allowed(actor,d.project_id,p_draft,p_expected_draft_revision)
 or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=d.project_id and b0.owner_user_id=actor and b0.pricing_version='bmw-finance-v2-test')))
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||d.package_id,0));
 q:=private.finance_v2_price(actor,p_draft,p_plan,p_revision);
 if (q->>'amount_minor')::integer is distinct from p_expected_amount_minor or (q->>'draft_revision')::bigint is distinct from p_expected_draft_revision then raise exception 'finance_v2_price_or_draft_changed' using errcode='40001';end if;
 select affiliate_bps into strict rate from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_revision;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(actor,d.project_id,p_draft,p_expected_draft_revision,d.package_id,p_plan,p_revision,p_request,q->>'label',(q->>'days')::integer,p_expected_amount_minor,(q->>'regular_minor')::integer,q->>'price_reason',rate) returning * into o;
 if q->>'price_reason'='personal_offer' then
  insert into private.finance_v2_offer_bindings(order_id,account_id,plan_id,offer_revision_id,amount_minor) values(o.id,actor,o.plan_id,(q->>'offer_revision_id')::uuid,o.amount_minor);
 end if;
 perform private.finance_v2_freeze_affiliate(o.id,actor);
 return private.finance_v2_order_view(o);
end $function$;
-- A fixed revision, no discount stacking, ₹10 minimum (separate free pass).
-- Redemption is per account/plan, even after later revisions; preserve capture evidence.

-- Owner-only exact verified-email lookup for personal offer management.
-- No enumeration, partial search, contact export or access grant.
create function public.finance_v2_owner_offer_recipient(p_email text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); email_key text:=lower(btrim(p_email)); recipient uuid; matches integer;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if email_key is null or length(email_key) not between 3 and 254 or email_key !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'finance_v2_email_invalid' using errcode='22023';end if;
 select count(*),(array_agg(u.id))[1] into matches,recipient from auth.users u
 where lower(btrim(u.email))=email_key and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id);
 if matches<>1 then return null;end if;
 return jsonb_build_object('account_id',recipient,'email',email_key,'offers',public.finance_v2_owner_personal_offers(recipient));
end $$;
revoke all on function public.finance_v2_owner_offer_recipient(text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_offer_recipient(text) to authenticated;

do $$begin if md5(pg_get_functiondef('public.finance_v2_claim_provider(uuid,uuid)'::regprocedure)) is distinct from '154214c975f928b2d6fb565287322795' then raise exception 'finance_v2_review_baseline_changed_finance_v2_claim_provider';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_claim_provider(p_order uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype; claimed boolean:=false;
begin
 if p_actor is null then raise exception 'finance_v2_actor_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found or o.status<>'reserved' then raise exception 'finance_v2_order_not_available' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 if not found then
  if private.finance_v2_account_payment_review(p_actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
  if not exists(select 1 from auth.users u where u.id=p_actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_account_unavailable' using errcode='42501';end if;
  perform 1 from private.finance_v2_checkout_release where singleton for share;
  if not private.finance_v2_pilot_allowed(p_actor) or not exists(select 1 from private.finance_v2_checkout_release where singleton and provider_ready) then raise exception 'finance_v2_provider_closed' using errcode='55000';end if;
  perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
  perform private.commercial_test_assert_new_intent(p_actor,o.project_id,null);
  if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(o.project_id)
  or not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version) where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=p_actor and d.package_id=o.package_id and d.revision=o.draft_revision and r.is_active)
  or not private.site_legal_action_allowed(p_actor,o.project_id,o.draft_id,o.draft_revision)
  or (private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=o.project_id and b0.owner_user_id=p_actor and b0.pricing_version='bmw-finance-v2-test'))) then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
  insert into private.finance_v2_provider_orders(order_id,receipt,status) values(o.id,'fv2_'||replace(o.id::text,'-',''),'requesting') returning * into s;
  claimed:=true;
 end if;
 return jsonb_build_object('claimed',claimed,'order_id',o.id,'receipt',s.receipt,'status',s.status,'provider_order_id',s.provider_order_id,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days);
end $function$;

do $$begin if md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) is distinct from 'c3a72182cda1ae9f46bdcd568626804a' then raise exception 'finance_v2_review_baseline_changed_finance_v2_fulfill';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_fulfill(p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; s private.finance_v2_settlements%rowtype; prior private.finance_v2_settlements%rowtype;
 p public.site_projects%rowtype; d public.site_drafts%rowtype; pub public.site_publications%rowtype; b public.site_billing_accounts%rowtype;
 actor uuid; project uuid; at_time timestamptz; start_at timestamptz; end_at timestamptz; coverage_at timestamptz; v_version_id uuid; v_version_number integer; state text;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select account_id,project_id into actor,project from private.finance_v2_orders where id=p_order;
 if not found then raise exception 'finance_v2_order_unavailable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended(project::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||project::text,0));
 select * into strict o from private.finance_v2_orders where id=p_order for update;
 if private.finance_v2_account_payment_review(actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
 select * into s from private.finance_v2_settlements where order_id=p_order;
 if found then
  if o.status<>'fulfilled' then raise exception 'finance_v2_settlement_conflict' using errcode='23514';end if;
  return jsonb_build_object('applied',false,'order_id',o.id,'project_id',project,'expires_at',s.expires_at);
 end if;
 if not exists(select 1 from private.finance_v2_checkout_release where singleton and fulfillment_ready for share) then raise exception 'finance_v2_fulfillment_closed' using errcode='55000';end if;
 select * into c from private.finance_v2_captures where order_id=p_order;
 if not found or o.status<>'reserved' or not exists(select 1 from private.finance_v2_provider_orders z where z.order_id=o.id and z.status='captured' and z.provider_order_id=c.provider_order_id) or c.amount_minor<>o.amount_minor or c.currency<>o.currency then raise exception 'finance_v2_verified_capture_required' using errcode='55000';end if;
 if not exists(select 1 from private.finance_v2_first_acquisitions a where a.account_id=actor) then raise exception 'finance_v2_affiliate_review_required' using errcode='55000';end if;
 if not exists(select 1 from auth.users u where u.id=actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_account_unavailable' using errcode='42501';end if;
 perform private.commercial_test_assert_new_intent(actor,project,null);
 select * into p from public.site_projects x where x.id=project and x.owner_user_id=actor for update;
 if not found or p.status not in ('draft','published') then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select x.* into d from public.site_drafts x join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=o.draft_id and x.project_id=project and x.owner_user_id=actor and x.package_id=o.package_id and x.revision=o.draft_revision and rel.is_active for update of x;
 if not found or not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready()
 or not private.site_legal_public_access_allowed(project) or not private.site_legal_action_allowed(actor,project,d.id,d.revision)
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select * into pub from public.site_publications x where x.project_id=project for update;
 select * into b from public.site_billing_accounts x where x.project_id=project for update;
 at_time:=statement_timestamp();state:=private.test_checkout_state(project,actor,at_time);
 -- Legacy paid and complimentary conversion require separate reconciliation.
 -- Do not silently overwrite their billing proof or outstanding rights.
 if state not in ('new','trial','active','renewal') or (state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test') then raise exception 'finance_v2_legacy_conversion_review_required' using errcode='55000';end if;
 start_at:=at_time;coverage_at:=at_time;
 if state='trial' then start_at:=greatest(at_time,b.trial_ends_at);
 elsif state in ('active','renewal') then
  select s0.* into prior from private.finance_v2_settlements s0 join private.finance_v2_captures c0 on c0.order_id=s0.order_id
  where s0.account_id=actor and s0.project_id=project and c0.provider_order_id=b.razorpay_order_id and c0.provider_payment_id=b.razorpay_payment_id;
  if not found or not private.finance_v2_billing_matches(b) then raise exception 'finance_v2_previous_validity_unverified' using errcode='55000';end if;
  if state='active' then start_at:=greatest(at_time,prior.expires_at);coverage_at:=prior.coverage_starts_at;end if;
 end if;
 end_at:=start_at+make_interval(hours=>o.duration_days*24);
 if state='new' then
  select coalesce(max(x.version_number),0)+1 into v_version_number from public.site_versions x where x.project_id=project;
  insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document)
  values(project,actor,v_version_number,d.package_id,d.package_version,d.schema_version,d.document) returning id into v_version_id;
 else
  if pub.version_id is null or not exists(select 1 from public.site_versions v where v.id=pub.version_id and v.project_id=project and v.owner_user_id=actor and v.package_id=d.package_id and v.package_version=d.package_version and v.schema_version=d.schema_version) or not private.site_legal_version_access_allowed(project,pub.version_id) then raise exception 'finance_v2_publication_version_mismatch' using errcode='55000';end if;
  v_version_id:=pub.version_id;
 end if;
 insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,version_id,starts_at,expires_at,coverage_starts_at,fulfilled_at,prior_order_id)
 values(o.id,actor,project,o.package_id,v_version_id,start_at,end_at,coverage_at,at_time,prior.order_id);
 if state='new' then
  insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
  values(project,actor,'active',o.amount_minor,'INR','bmw-finance-v2-test','fv2_'||replace(o.plan_id::text,'-',''),c.provider_order_id,c.provider_payment_id,start_at,end_at,at_time);
  insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(project,actor,v_version_id,true,at_time,at_time);
 else
  update public.site_billing_accounts x set billing_status='active',amount_minor=o.amount_minor,currency='INR',pricing_version='bmw-finance-v2-test',billing_plan_id='fv2_'||replace(o.plan_id::text,'-',''),razorpay_order_id=c.provider_order_id,razorpay_payment_id=c.provider_payment_id,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,billing_period_start=start_at,billing_period_end=end_at,grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,last_payment_at=at_time,updated_at=at_time where x.project_id=project and x.owner_user_id=actor;
  if not found then raise exception 'finance_v2_billing_restore_failed';end if;
  update public.site_publications x set is_published=true,updated_at=at_time where x.project_id=project and x.owner_user_id=actor and x.version_id=v_version_id;
  if not found then raise exception 'finance_v2_publication_restore_failed';end if;
 end if;
 update public.site_projects x set status='published',updated_at=at_time where x.id=project and x.owner_user_id=actor;
 update private.finance_v2_orders set status='fulfilled' where id=o.id;
 if not coalesce(private.site_project_has_preview_entitlement(project),false) then raise exception 'finance_v2_publication_not_verified' using errcode='55000';end if;
 return jsonb_build_object('applied',true,'order_id',o.id,'project_id',project,'expires_at',end_at);
end $function$;

do $$begin if md5(pg_get_functiondef('public.finance_v2_payment_context(uuid)'::regprocedure)) is distinct from '0c2c65eb80b9cc72884547feda197ef5' then raise exception 'finance_v2_review_baseline_changed_finance_v2_payment_context';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_payment_context(p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype; can_resume boolean:=false;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor;
 if not found then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 if o.status='reserved' and s.status in ('created','requesting','provider_unknown') and private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor) then
  begin
   perform private.commercial_test_assert_new_intent(actor,o.project_id,null);
   can_resume:=coalesce(private.site_preview_publishing_release_ready() and private.site_studio_schema_installation_ready()
    and private.site_legal_public_access_allowed(o.project_id)
    and private.site_legal_action_allowed(actor,o.project_id,o.draft_id,o.draft_revision)
    and exists(select 1 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
     join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
     where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=actor and d.package_id=o.package_id and d.revision=o.draft_revision and r.is_active and p.status in ('draft','published'))
    and (private.test_checkout_state(o.project_id,actor,clock_timestamp()) in ('new','trial') or
      (private.test_checkout_state(o.project_id,actor,clock_timestamp()) in ('active','renewal') and exists(select 1 from public.site_billing_accounts b where b.project_id=o.project_id and b.owner_user_id=actor and b.pricing_version='bmw-finance-v2-test'))),false);
  exception when sqlstate '55000' then can_resume:=false;
  end;
 end if;
 return jsonb_build_object('order_id',o.id,'status',coalesce(s.status,o.status),'provider_order_id',s.provider_order_id,'receipt',s.receipt,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days,'resume_allowed',can_resume);
end $function$;

do $$begin if md5(pg_get_functiondef('public.finance_v2_publish_state(uuid)'::regprocedure)) is distinct from '6f9a939ec234218e721f338f5f1cbb69' then raise exception 'finance_v2_review_baseline_changed_finance_v2_publish_state';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_publish_state(p_draft uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); d public.site_drafts%rowtype; o private.finance_v2_orders%rowtype; p private.finance_v2_provider_orders%rowtype; b public.site_billing_accounts%rowtype; v record; choices jsonb:='[]'::jsonb; state text; block text; q jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select x.* into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=x.owner_user_id
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and status='reserved';
 if found then
  select * into p from private.finance_v2_provider_orders where order_id=o.id;
  return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor),'block',null,'plans','[]'::jsonb,'order',private.finance_v2_order_view(o)||jsonb_build_object('provider_status',p.status,'can_cancel',p.order_id is null));
 end if;
 -- The legacy guard is read-only except for its transaction-scoped account lock.
 -- Map only reviewed business blockers; never expose raw SQL/provider errors.
 begin
  perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 exception when sqlstate '55000' then
  block:=case when sqlerrm in ('access_account_already_bound','commercial_account_already_bound_to_site') then 'bound_elsewhere' else 'legacy_order_review' end;
 end;
 select * into b from public.site_billing_accounts where project_id=d.project_id and owner_user_id=actor;
 state:=private.test_checkout_state(d.project_id,actor,clock_timestamp());
 if private.finance_v2_account_payment_review(actor) then block:='site_review';end if;
 if block is null then
  if state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test' or state='complimentary' then block:='legacy_access_review';
  elsif state not in ('new','trial','active','renewal') or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';
  elsif not private.finance_v2_pilot_allowed(actor) then block:='checkout_closed';
  end if;
 end if;
 for v in select x.id,r.revision from private.finance_v2_plans x cross join lateral(select v0.revision,v0.enabled,v0.days from private.finance_v2_plan_revisions v0 where v0.plan_id=x.id order by revision desc limit 1) r where x.package_id=d.package_id and r.enabled order by r.days,x.id loop
  q:=private.finance_v2_price(actor,d.id,v.id,v.revision);
  choices:=choices||jsonb_build_array(q);
 end loop;
 return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',block is null,'block',block,'plans',choices,'order',null);
end $function$;


do $$begin if md5(pg_get_functiondef('public.finance_v2_record_capture(uuid,text,text,integer,text,timestamptz,text)'::regprocedure)) is distinct from '38d129cabcc7ef930c625ae8bbc211a5' then raise exception 'finance_v2_capture_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_record_capture(p_order uuid, p_provider text, p_payment text, p_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s private.finance_v2_provider_orders%rowtype; o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; affiliate_review boolean:=false;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into s from private.finance_v2_provider_orders where order_id=p_order for update;
 if not found or s.status not in ('created','captured') then raise exception 'finance_v2_provider_not_attached' using errcode='55000';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 if p_provider is distinct from s.provider_order_id or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_amount is distinct from o.amount_minor or p_currency is distinct from o.currency or p_created is null or not isfinite(p_created) or p_created<s.claimed_at-interval '5 minutes' or p_created>clock_timestamp()+interval '5 minutes' or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'finance_v2_capture_mismatch' using errcode='23514';end if;
 select * into c from private.finance_v2_captures where order_id=p_order;
 if found then
  if (c.provider_order_id,c.provider_payment_id,c.amount_minor,c.currency,c.provider_created_at,c.evidence_sha256) is distinct from (p_provider,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_capture_conflict' using errcode='23505';end if;
  begin perform private.finance_v2_record_first_acquisition(o.id);exception when others then affiliate_review:=true;end;
  return jsonb_build_object('recorded',true,'duplicate',true,'publication_pending',true,'affiliate_review_required',affiliate_review);
 end if;
 if exists(select 1 from private.site_test_payment_orders l where l.provider_order_id=p_provider or l.provider_payment_id=p_payment)
 or exists(select 1 from private.site_test_payment_upgrade_orders l where l.provider_order_id=p_provider or l.provider_payment_id=p_payment)
 or exists(select 1 from private.site_publishing_orders l where l.provider_order_id=p_provider or l.provider_payment_id=p_payment)
 then raise exception 'finance_v2_legacy_capture_collision' using errcode='23505';end if;
 insert into private.finance_v2_captures(order_id,provider_order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values(p_order,p_provider,p_payment,p_amount,p_currency,p_created,p_hash);
 update private.finance_v2_provider_orders set status='captured' where order_id=p_order;
 begin perform private.finance_v2_record_first_acquisition(o.id);exception when others then affiliate_review:=true;end;
 return jsonb_build_object('recorded',true,'duplicate',false,'publication_pending',true,'affiliate_review_required',affiliate_review);
end $function$;
