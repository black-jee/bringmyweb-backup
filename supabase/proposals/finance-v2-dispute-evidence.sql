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
