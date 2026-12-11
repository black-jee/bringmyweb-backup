-- Finance V2 unified refund intake, phase 1. Testing001 proposal only.
-- NOT FOR INSTALLATION until withdrawal holds, execution, entitlement reconciliation,
-- policy disclosure and rollback have passed integrated acceptance.
begin;
create table private.finance_v2_refund_policy_acceptances(
 account_id uuid not null, request_key uuid not null, draft_id uuid not null, plan_id uuid not null, plan_revision integer not null, draft_revision bigint not null, amount_minor integer not null check(amount_minor>0), policy_version text not null check(policy_version='refund-v1-72h'), accepted_at timestamptz not null default clock_timestamp(), primary key(account_id,request_key)
);
alter table private.finance_v2_refund_policy_acceptances enable row level security;
revoke all on private.finance_v2_refund_policy_acceptances from public,anon,authenticated,service_role;
create table private.finance_v2_refund_requests(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references private.finance_v2_orders(id),
 account_id uuid not null,
 request_key uuid not null,
 reason text not null check(reason in ('changed_mind','accidental_purchase','duplicate_charge','incorrect_charge','service_not_delivered','technical_failure','legal_exception','other')),
 details text not null check(char_length(details) between 5 and 2000),
 policy_version text not null check(policy_version in ('refund-v1-72h','legacy-manual-review')),
 capture_recorded_at timestamptz not null,
 standard_deadline timestamptz not null,
 requested_at timestamptz not null,
 within_window boolean not null,
 captured_minor integer not null check(captured_minor>0),
 remaining_at_request_minor integer not null check(remaining_at_request_minor between 1 and captured_minor),
 status text not null default 'requested' check(status in ('requested','approved','rejected','processed')),
 unique(account_id,request_key),
 check(standard_deadline=capture_recorded_at+interval '72 hours'),
 check(within_window=(requested_at<=standard_deadline))
);
create unique index finance_v2_one_open_refund_request on private.finance_v2_refund_requests(order_id) where status in ('requested','approved');
create table private.finance_v2_refund_decisions(
 request_id uuid primary key references private.finance_v2_refund_requests(id),
 actor uuid not null,
 decision text not null check(decision in ('approved','rejected')),
 approved_minor integer not null check(approved_minor>=0),
 reason text not null check(char_length(reason) between 8 and 1000),
 decided_at timestamptz not null default clock_timestamp(),
 check((decision='approved' and approved_minor>0) or (decision='rejected' and approved_minor=0))
);
alter table private.finance_v2_refund_requests enable row level security;
alter table private.finance_v2_refund_decisions enable row level security;
revoke all on private.finance_v2_refund_requests,private.finance_v2_refund_decisions from public,anon,authenticated,service_role;

-- The provider-created timestamp is not necessarily the actual capture timestamp.
-- Use the first durable locally verified capture time conservatively; late reconciliation
-- must not shorten the customer's window. Future rollout requires policy disclosure.
create function private.finance_v2_request_refund(p_order uuid,p_key uuid,p_reason text,p_details text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; r private.finance_v2_refund_requests%rowtype; ts timestamptz; refunded bigint; v_policy text; detail text:=btrim(coalesce(p_details,''));
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'refund_sign_in_required' using errcode='42501';end if;
 if p_order is null or p_key is null or p_reason is null or p_reason not in ('changed_mind','accidental_purchase','duplicate_charge','incorrect_charge','service_not_delivered','technical_failure','legal_exception','other') or char_length(detail) not between 5 and 2000 then raise exception 'refund_request_invalid' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor and payment_mode='test';
 if not found then raise exception 'refund_order_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into r from private.finance_v2_refund_requests where account_id=actor and request_key=p_key;
 if found then
  if (r.order_id,r.reason,r.details) is distinct from (p_order,p_reason,detail) then raise exception 'refund_request_key_conflict' using errcode='23505';end if;
  return jsonb_build_object('request_id',r.id,'status',r.status,'within_window',r.within_window,'deadline',r.standard_deadline);
 end if;
 select * into c from private.finance_v2_captures where order_id=o.id for update;
 if not found or c.currency is distinct from 'INR' or c.amount_minor is distinct from o.amount_minor or c.amount_minor is null or c.amount_minor<=0 or c.recorded_at is null or not isfinite(c.recorded_at) then raise exception 'refund_capture_required';end if;
 select coalesce(sum(amount_minor),0) into refunded from private.finance_v2_refunds where order_id=o.id;
 if refunded>=c.amount_minor then raise exception 'refund_no_remaining_amount';end if;
 if exists(select 1 from private.finance_v2_refund_requests where order_id=o.id and status in ('requested','approved')) then raise exception 'refund_request_already_open';end if;
 select a.policy_version into v_policy from private.finance_v2_refund_policy_acceptances a where a.account_id=o.account_id and a.request_key=o.request_id and (a.draft_id,a.plan_id,a.plan_revision,a.draft_revision,a.amount_minor)=(o.draft_id,o.plan_id,o.plan_revision,o.draft_revision,o.amount_minor);
 v_policy:=coalesce(v_policy,'legacy-manual-review');
 ts:=clock_timestamp();
 if v_policy='refund-v1-72h' and ts>c.recorded_at+interval '72 hours' and p_reason in ('changed_mind','accidental_purchase') then raise exception 'refund_standard_window_closed';end if;
 if p_reason not in ('duplicate_charge','incorrect_charge','service_not_delivered','technical_failure','legal_exception') and (select count(*) from private.finance_v2_refund_requests x where x.account_id=actor and x.requested_at>ts-interval '1 hour')>=5 then raise exception 'refund_request_rate_limit';end if;
 -- All exception claims remain subject to owner review. Customer reason is not proof.
 insert into private.finance_v2_refund_requests(order_id,account_id,request_key,reason,details,policy_version,capture_recorded_at,standard_deadline,requested_at,within_window,captured_minor,remaining_at_request_minor)
 values(o.id,actor,p_key,p_reason,detail,v_policy,c.recorded_at,c.recorded_at+interval '72 hours',ts,ts<=c.recorded_at+interval '72 hours',c.amount_minor,c.amount_minor-refunded) returning * into r;
 return jsonb_build_object('request_id',r.id,'status',r.status,'within_window',r.within_window,'deadline',r.standard_deadline);
end $f$;

create function private.finance_v2_decide_refund(p_request uuid,p_decision text,p_amount integer,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); r private.finance_v2_refund_requests%rowtype; o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; d private.finance_v2_refund_decisions%rowtype; refunded bigint; why text:=btrim(coalesce(p_reason,''));
begin
 if p_request is null or p_decision is null or p_decision not in ('approved','rejected') or p_amount is null or (p_decision='approved' and p_amount<=0) or (p_decision='rejected' and p_amount<>0) or char_length(why) not between 8 and 1000 then raise exception 'refund_decision_invalid';end if;
 select * into strict r from private.finance_v2_refund_requests where id=p_request;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 select * into strict o from private.finance_v2_orders where id=r.order_id and account_id=r.account_id and payment_mode='test';
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict r from private.finance_v2_refund_requests where id=p_request for update;
 select * into d from private.finance_v2_refund_decisions where request_id=p_request;
 if found then
  if (d.decision,d.approved_minor,d.reason) is distinct from (p_decision,p_amount,why) then raise exception 'refund_decision_conflict' using errcode='23505';end if;
  return jsonb_build_object('request_id',r.id,'status',r.status,'approved_minor',d.approved_minor,'money_moved',false);
 end if;
 if r.status<>'requested' then raise exception 'refund_request_not_open';end if;
 select * into strict c from private.finance_v2_captures where order_id=o.id for update;
 select coalesce(sum(amount_minor),0) into refunded from private.finance_v2_refunds where order_id=o.id;
 if p_decision='approved' and (c.currency is distinct from 'INR' or c.amount_minor is distinct from r.captured_minor or p_amount>least(c.amount_minor-refunded,r.remaining_at_request_minor)) then raise exception 'refund_amount_exceeds_remaining';end if;
 if p_decision='approved' and r.policy_version='refund-v1-72h' and not r.within_window and r.reason in ('changed_mind','accidental_purchase','other') then raise exception 'refund_exception_required';end if;
 insert into private.finance_v2_refund_decisions(request_id,actor,decision,approved_minor,reason) values(r.id,actor,p_decision,p_amount,why);
 update private.finance_v2_refund_requests set status=p_decision where id=r.id;
 return jsonb_build_object('request_id',r.id,'status',p_decision,'approved_minor',p_amount,'money_moved',false);
end $f$;

-- Order-specific pending hold predicate. Integrate with every payout approval,
-- recording and balance path before exposing any endpoint. Do not alter account
-- payment review here: a request alone must not block unrelated websites.
create function private.finance_v2_refund_request_hold(p_order uuid)
returns boolean language sql stable set search_path='' as $f$
 select exists(select 1 from private.finance_v2_refund_requests where order_id=p_order and status in ('requested','approved'))
$f$;
revoke all on function private.finance_v2_request_refund(uuid,uuid,text,text),private.finance_v2_decide_refund(uuid,text,integer,text),private.finance_v2_refund_request_hold(uuid) from public,anon,authenticated,service_role;
commit;
