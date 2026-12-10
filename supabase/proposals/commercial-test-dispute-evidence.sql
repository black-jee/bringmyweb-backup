-- Review-only Test Mode candidate, after both refund proposals.
-- Provider adapter must authenticate the raw webhook and independently verify
-- merchant identity, Test credentials, dispute and captured payment/order.
-- No grants to API roles, no automatic balance or entitlement mutation.
begin;
create table private.commercial_test_dispute_events(
 event_id text primary key check(length(event_id) between 1 and 200),
 dispute_id text not null check(dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'),
 lane text not null check(lane in ('ordinary','upgrade')),
 payment_id text not null, provider_order_id text not null,
 account_id uuid not null, project_id uuid not null, purchase_id uuid not null,
 capture_minor integer not null check(capture_minor between 1 and 10000000),
 disputed_minor integer not null check(disputed_minor between 1 and capture_minor),
 deducted_minor integer not null check(deducted_minor between 0 and capture_minor),
 currency text not null check(currency='INR'),
 event_kind text not null, provider_status text not null,
 provider_event_at timestamptz not null,
 payload_sha256 text not null check(payload_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp(),
 check(isfinite(provider_event_at) and provider_event_at<=recorded_at),
 check((event_kind,provider_status) in
 (('created','open'),('action_required','open'),('under_review','under_review'),
 ('won','won'),('lost','lost'),('closed','closed')))
);
alter table private.commercial_test_dispute_events enable row level security;
revoke all on private.commercial_test_dispute_events from public,anon,authenticated,service_role;
create index commercial_test_dispute_payment_idx on private.commercial_test_dispute_events(payment_id);
create index commercial_test_dispute_id_idx on private.commercial_test_dispute_events(dispute_id,provider_event_at);
create trigger commercial_test_dispute_immutable before update or delete on private.commercial_test_dispute_events
 for each row execute function private.commercial_test_immutable_evidence();

-- Conservative projection: any recorded dispute requires financial review, even
-- after won/closed. No automatic release, no assumption of chronological delivery.
create view private.commercial_test_dispute_review with (security_invoker=true) as
 select dispute_id,payment_id,provider_order_id,lane,purchase_id,account_id,project_id,
 case when count(distinct provider_status) filter(where provider_status in ('won','lost','closed'))>1 then 'conflicting_terminal_review'
 when bool_or(provider_status='lost') then 'loss_review'
 when bool_or(provider_status='won') then 'win_review'
 when bool_or(provider_status='closed') then 'closure_review'
 else 'active_review' end as review_status,
 true as financial_hold_required,
 max(disputed_minor) as maximum_observed_disputed_minor,
 max(deducted_minor) as maximum_observed_deducted_minor
 from private.commercial_test_dispute_events
 group by dispute_id,payment_id,provider_order_id,lane,purchase_id,account_id,project_id;
revoke all on private.commercial_test_dispute_review from public,anon,authenticated,service_role;

create function private.commercial_test_record_dispute_event(
 p_mode text,p_event text,p_dispute text,p_payment text,p_order text,p_capture integer,
 p_amount integer,p_deducted integer,p_currency text,p_kind text,p_status text,
 p_event_at timestamptz,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target record; prior private.commercial_test_dispute_events%rowtype; n integer;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'dispute_requires_read_committed';end if;
 if p_mode is distinct from 'test' or p_event is null or length(p_event) not between 1 and 200
 or p_dispute is null or p_dispute !~ '^disp_[A-Za-z0-9_-]{1,120}$'
 or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$'
 or p_order is null or p_order !~ '^order_[A-Za-z0-9_-]{1,120}$'
 or p_capture is null or p_capture not between 1 and 10000000
 or p_amount is null or p_amount not between 1 and p_capture
 or p_deducted is null or p_deducted not between 0 and p_capture
 or p_currency is distinct from 'INR' or p_event_at is null or not isfinite(p_event_at)
 or p_event_at>clock_timestamp() or p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
 or p_kind is null or p_status is null or (p_kind,p_status) not in
 (('created','open'),('action_required','open'),('under_review','under_review'),('won','won'),('lost','lost'),('closed','closed'))
 then raise exception 'dispute_evidence_invalid';end if;

 -- Match exact capture and reject ambiguity, including cross-lane reuse.
 select * into strict target from (
 select 'ordinary'::text lane,o.id purchase_id,o.owner_user_id account_id,o.project_id
 from private.site_test_payment_orders o
 join private.commercial_test_order_terms t on t.order_id=o.id and t.payment_mode='test' and t.amount_minor=o.amount_minor and t.currency=o.currency
 join private.commercial_test_settlements s on s.order_id=o.id and s.provider_payment_id=o.provider_payment_id and s.provider_order_id=o.provider_order_id and s.paid_at=o.paid_at
 where o.provider_payment_id=p_payment and o.provider_order_id=p_order and o.commercial_terms_id=o.id and o.status='paid' and o.verification_status='verified' and o.amount_minor=p_capture and o.currency=p_currency
 union all
 select 'upgrade',r.id,r.account_id,r.project_id
 from private.commercial_test_upgrade_captures c
 join private.commercial_test_upgrade_provider_orders po on po.reservation_id=c.reservation_id
 join private.commercial_test_upgrade_reservations r on r.id=c.reservation_id
 where c.provider_payment_id=p_payment and po.provider_order_id=p_order and c.amount_minor=p_capture and po.amount_minor=c.amount_minor and c.currency=p_currency and po.currency=c.currency
 ) matched;
 perform pg_advisory_xact_lock(hashtextextended(target.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||target.project_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-dispute-id:'||p_dispute,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-dispute-event:'||p_event,0));
 -- Recheck the selected lane and reject identifiers appearing in the other lane.
 if target.lane='ordinary' then
 if not exists(select 1 from private.site_test_payment_orders o where o.id=target.purchase_id and o.owner_user_id=target.account_id and o.project_id=target.project_id and o.provider_payment_id=p_payment and o.provider_order_id=p_order and o.amount_minor=p_capture and o.currency=p_currency and o.status='paid' and o.verification_status='verified' and o.commercial_terms_id=o.id)
 or exists(select 1 from private.commercial_test_upgrade_captures c where c.provider_payment_id=p_payment)
 or exists(select 1 from private.commercial_test_upgrade_provider_orders po where po.provider_order_id=p_order)
 then raise exception 'dispute_capture_conflict';end if;
 else
 if not exists(select 1 from private.commercial_test_upgrade_captures c join private.commercial_test_upgrade_provider_orders po on po.reservation_id=c.reservation_id join private.commercial_test_upgrade_reservations r on r.id=c.reservation_id where r.id=target.purchase_id and r.account_id=target.account_id and r.project_id=target.project_id and c.provider_payment_id=p_payment and po.provider_order_id=p_order and c.amount_minor=p_capture and po.amount_minor=p_capture and c.currency=p_currency and po.currency=p_currency)
 or exists(select 1 from private.site_test_payment_orders o where o.provider_payment_id=p_payment or o.provider_order_id=p_order)
 then raise exception 'dispute_capture_conflict';end if;
 end if;
 if exists(select 1 from private.commercial_test_dispute_events e where e.dispute_id=p_dispute and
 (e.payment_id,e.provider_order_id,e.lane,e.purchase_id,e.account_id,e.project_id,e.capture_minor,e.currency)
 is distinct from (p_payment,p_order,target.lane,target.purchase_id,target.account_id,target.project_id,p_capture,p_currency))
 then raise exception 'dispute_identity_conflict';end if;
 select * into prior from private.commercial_test_dispute_events where event_id=p_event;
 if found then
 if (prior.dispute_id,prior.payment_id,prior.provider_order_id,prior.capture_minor,prior.disputed_minor,prior.deducted_minor,prior.currency,prior.event_kind,prior.provider_status,prior.provider_event_at,prior.payload_sha256)
 is distinct from (p_dispute,p_payment,p_order,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash)
 then raise exception 'dispute_event_conflict';end if;
 return jsonb_build_object('recorded',true,'duplicate',true,'financial_hold_required',true);
 end if;
 insert into private.commercial_test_dispute_events(event_id,dispute_id,lane,payment_id,provider_order_id,account_id,project_id,purchase_id,capture_minor,disputed_minor,deducted_minor,currency,event_kind,provider_status,provider_event_at,payload_sha256)
 values(p_event,p_dispute,target.lane,p_payment,p_order,target.account_id,target.project_id,target.purchase_id,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'financial_hold_required',true);
end $$;
revoke all on function private.commercial_test_record_dispute_event(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text) from public,anon,authenticated,service_role;
commit;
