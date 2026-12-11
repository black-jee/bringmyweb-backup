-- Testing001 only. Risk signals require review, not a fraud verdict.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('public.finance_v2_my_affiliate_earnings()'::regprocedure)) is distinct from 'a9cca539c6d428c2ee261e340f59f877' then raise exception 'affiliate_review_baseline_changed:finance_v2_my_affiliate_earnings';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_review_test_withdrawal(uuid,text,bigint,text,text,text)'::regprocedure)) is distinct from '0f34e8f231c94740511e8d4a08488ef7' then raise exception 'affiliate_review_baseline_changed:finance_v2_owner_review_test_withdrawal';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_test_withdrawal_queue(integer,integer)'::regprocedure)) is distinct from 'b81d8300561017f552edc9ddfe258c3b' then raise exception 'affiliate_review_baseline_changed:finance_v2_owner_test_withdrawal_queue';end if;
 if md5(pg_get_functiondef('private.finance_v2_withdrawable_test_items(uuid)'::regprocedure)) is distinct from '7448115fef6a4717ed2abf3ea0105a1e' then raise exception 'affiliate_review_baseline_changed:finance_v2_withdrawable_test_items';end if;
end $guard$;
-- Review commissions only. No new personal data collection, no changes to publishing or purchase entitlement.
create table private.finance_v2_affiliate_risk_reviews(
 order_id uuid not null references private.finance_v2_first_acquisitions(order_id),
 revision integer not null check(revision>0),
 decision text not null check(decision in ('hold','clear')),
 evidence jsonb not null check(jsonb_typeof(evidence)='array'),
 reason text not null check(length(btrim(reason)) between 8 and 500),
 reviewed_by uuid not null,
 reviewed_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision)
);
alter table private.finance_v2_affiliate_risk_reviews enable row level security;
revoke all on private.finance_v2_affiliate_risk_reviews from public,anon,authenticated,service_role;

-- Exact verified email collision or shared approved fictional destination.
-- Return internal identifiers only; never return email addresses or UPI values in the review queue.
create function private.finance_v2_affiliate_risk_evidence(p_order uuid)
returns jsonb language sql stable set search_path='' as $risk$
 select coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'other_id',e.other_id) order by e.kind,e.other_id),'[]'::jsonb)
 from (
  select 'verified_email_collision'::text kind,other.id other_id
  from private.finance_v2_first_acquisitions a
  join auth.users u on u.id=a.account_id
  join auth.users other on lower(other.email)=lower(u.email) and other.id<>u.id
  where a.order_id=p_order and a.eligibility='referred' and u.email_confirmed_at is not null
  and other.email_confirmed_at is not null and nullif(btrim(u.email),'') is not null
  union
  select 'shared_test_destination',other.affiliate_id
  from private.finance_v2_first_acquisitions a
  join private.bmw_test_affiliate_destinations d on d.affiliate_id=a.affiliate_id and d.status='approved'
  join private.bmw_test_affiliate_destinations other on other.vpa=d.vpa and other.affiliate_id<>d.affiliate_id and other.status='approved'
  where a.order_id=p_order and a.eligibility='referred'
 ) e
$risk$;
create function private.finance_v2_affiliate_risk_required(p_order uuid)
returns boolean language sql stable set search_path='' as $required$
 select case when r.decision='hold' then true
 when jsonb_array_length(e.evidence)=0 then false
 when r.decision='clear' and r.evidence=e.evidence then false
 else true end
 from (select private.finance_v2_affiliate_risk_evidence(p_order) evidence)e
 left join lateral(select v.decision,v.evidence from private.finance_v2_affiliate_risk_reviews v where v.order_id=p_order order by v.revision desc limit 1)r on true
$required$;
revoke all on function private.finance_v2_affiliate_risk_evidence(uuid),private.finance_v2_affiliate_risk_required(uuid) from public,anon,authenticated,service_role;

create function public.finance_v2_owner_affiliate_risk_queue(p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $queue$
declare actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'finance_v2_invalid_page';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by capture_at desc,order_id),'[]'::jsonb) into result from (
 select a.order_id,b.referral_code,a.capture_at,a.captured_minor,
 coalesce(r.revision,0) revision,r.decision,r.reason,
 private.finance_v2_affiliate_risk_required(a.order_id) review_required,
 md5(private.finance_v2_affiliate_risk_evidence(a.order_id)::text) evidence_token,
 (select coalesce(jsonb_agg(distinct s.value->>'kind'),'[]'::jsonb) from jsonb_array_elements(private.finance_v2_affiliate_risk_evidence(a.order_id))s) signals,
 exists(select 1 from private.finance_v2_test_payout_receipts p where p.order_id=a.order_id) recorded
 from private.finance_v2_first_acquisitions a join private.bmw_affiliates b on b.id=a.affiliate_id
 left join lateral(select v.revision,v.decision,v.reason from private.finance_v2_affiliate_risk_reviews v where v.order_id=a.order_id order by v.revision desc limit 1)r on true
 where a.eligibility='referred' and a.rate_bps>0
 order by a.capture_at desc,a.order_id limit p_limit offset p_offset
 )x;
 return result;
end $queue$;
create function public.finance_v2_owner_review_affiliate_risk(p_order uuid,p_expected_revision integer,p_decision text,p_reason text,p_expected_evidence_token text)
returns jsonb language plpgsql security definer set search_path='' as $decision$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; current_revision integer; evidence jsonb; next_revision integer;
begin
 if p_expected_revision is null or p_expected_revision<0 or p_decision is null or p_decision not in ('hold','clear') or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_invalid_affiliate_review';end if;
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order and eligibility='referred' and rate_bps>0;
 -- Same lock ordering as batch review/record.
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a.affiliate_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=p_order) then raise exception 'finance_v2_payout_already_recorded';end if;
 select coalesce(max(revision),0) into current_revision from private.finance_v2_affiliate_risk_reviews where order_id=p_order;
 if current_revision<>p_expected_revision then raise exception 'finance_v2_affiliate_review_revision_changed' using errcode='40001';end if;
 evidence:=private.finance_v2_affiliate_risk_evidence(p_order);
 if p_expected_evidence_token is distinct from md5(evidence::text) then raise exception 'finance_v2_affiliate_review_evidence_changed' using errcode='40001';end if;
 next_revision:=current_revision+1;
 insert into private.finance_v2_affiliate_risk_reviews(order_id,revision,decision,evidence,reason,reviewed_by) values(p_order,next_revision,p_decision,evidence,btrim(p_reason),actor);
 return jsonb_build_object('order_id',p_order,'revision',next_revision,'decision',p_decision,'review_required',private.finance_v2_affiliate_risk_required(p_order));
end $decision$;
revoke all on function public.finance_v2_owner_affiliate_risk_queue(integer,integer),public.finance_v2_owner_review_affiliate_risk(uuid,integer,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_affiliate_risk_queue(integer,integer),public.finance_v2_owner_review_affiliate_risk(uuid,integer,text,text,text) to authenticated;

CREATE OR REPLACE FUNCTION public.finance_v2_my_affiliate_earnings()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare affiliate uuid; result jsonb;
begin
 affiliate:=private.bmw_test_affiliate_my_active();
 with rows as (
  select a.order_id,a.capture_at,a.rate_bps,c.commission_minor,
   case when private.finance_v2_account_payment_review(a.account_id) then 'review_required'
    when r.order_id is null and private.finance_v2_affiliate_risk_required(a.order_id) then 'review_required'
    when s.order_id is null then 'publishing_pending'
    when c.order_id is null then 'cost_review_pending'
    when r.order_id is not null then 'simulation_recorded'
    when exists(select 1 from private.finance_v2_withdrawal_items i join private.finance_v2_withdrawal_requests w on w.id=i.request_id where i.order_id=a.order_id and i.released_at is null and w.status in ('requested','approved')) then 'withdrawal_reserved'
    when not coalesce(private.finance_v2_commission_hold_until(a.order_id)<=statement_timestamp(),false) then 'holding_period'
    else 'reviewed_test_only' end status
  from private.finance_v2_first_acquisitions a
  left join private.finance_v2_settlements s on s.order_id=a.order_id
  left join lateral(select cr.order_id,cr.commission_minor from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by cr.revision desc limit 1)c on true
  left join private.finance_v2_test_payout_receipts r on r.order_id=a.order_id
  where a.affiliate_id=affiliate and a.eligibility='referred' and a.rate_bps>0
  order by a.capture_at desc,a.order_id limit 101
 ), numbered as (select *,row_number() over(order by capture_at desc,order_id) rn from rows)
 select jsonb_build_object('mode','test','payable',false,
  'rows',coalesce(jsonb_agg(jsonb_build_object('order_id',order_id,'capture_at',capture_at,'rate_bps',rate_bps,'commission_minor',commission_minor,'status',status) order by capture_at desc,order_id) filter(where rn<=100),'[]'::jsonb),
  'has_more',coalesce(bool_or(rn=101),false)) into result from numbered;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_owner_review_test_withdrawal(p_request uuid, p_expected_status text, p_expected_minor bigint, p_action text, p_reference text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); a uuid; r private.finance_v2_withdrawal_requests%rowtype; i private.finance_v2_withdrawal_items%rowtype; customer uuid; proof jsonb; ref text;
begin
 if p_action is null or p_action not in ('approve','record','reject') then raise exception 'finance_v2_invalid_withdrawal_action';end if;
 select affiliate_id into strict a from private.finance_v2_withdrawal_requests where id=p_request;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a::text,0));
 select * into strict r from private.finance_v2_withdrawal_requests where id=p_request for update;
 if r.amount_minor is distinct from p_expected_minor then raise exception 'finance_v2_withdrawal_amount_changed' using errcode='40001';end if;
 if r.status='recorded' and p_action='record' and r.reference=p_reference then
  return jsonb_build_object('id',r.id,'status',r.status,'amount_minor',r.amount_minor,'simulation',true,'payable',false);
 end if;
 if r.status is distinct from p_expected_status or r.status not in ('requested','approved') then raise exception 'finance_v2_withdrawal_status_changed' using errcode='40001';end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_withdrawal_reason_required';end if;
 if (select sum(amount_minor) from private.finance_v2_withdrawal_items where request_id=r.id and released_at is null) is distinct from r.amount_minor then raise exception 'finance_v2_withdrawal_items_changed';end if;
 for customer in select f.account_id from private.finance_v2_withdrawal_items x join private.finance_v2_first_acquisitions f on f.order_id=x.order_id where x.request_id=r.id order by f.account_id loop
  perform pg_advisory_xact_lock(hashtextextended(customer::text,0));
 end loop;
 if p_action in ('approve','record') then
  if not exists(select 1 from private.bmw_test_affiliate_destinations d where d.affiliate_id=a and d.status='approved' and d.vpa=r.destination) then raise exception 'finance_v2_test_destination_changed';end if;
  if exists(select 1 from private.finance_v2_withdrawal_items x join private.finance_v2_first_acquisitions f on f.order_id=x.order_id where x.request_id=r.id and (f.affiliate_id is distinct from a or private.finance_v2_account_payment_review(f.account_id) or private.finance_v2_affiliate_risk_required(f.order_id) or not coalesce(private.finance_v2_commission_hold_until(f.order_id)<=clock_timestamp(),false) or x.cost_revision is distinct from (select max(c.revision) from private.finance_v2_commission_cost_reviews c where c.order_id=x.order_id))) then raise exception 'finance_v2_withdrawal_review_required';end if;
 end if;
 if p_action='approve' and r.status='requested' then
  for i in select * from private.finance_v2_withdrawal_items where request_id=r.id order by order_id loop
   proof:=public.finance_v2_owner_approve_test_payout(i.order_id,i.cost_revision,i.amount_minor);
   if proof->>'order_id' is distinct from i.order_id::text or (proof->>'amount_minor')::bigint is distinct from i.amount_minor or (proof->>'simulation')::boolean is distinct from true or (proof->>'payable')::boolean is distinct from false or (proof->>'approval_revision')::integer is null then raise exception 'finance_v2_withdrawal_approval_not_confirmed';end if;
   update private.finance_v2_withdrawal_items set approval_revision=(proof->>'approval_revision')::integer where request_id=r.id and order_id=i.order_id;
  end loop;
  update private.finance_v2_withdrawal_requests set status='approved',approved_at=clock_timestamp(),reviewed_by=actor,reason=btrim(p_reason) where id=r.id returning * into r;
 elsif p_action='record' and r.status='approved' then
  if p_reference is null or p_reference !~ '^SIM-[A-Z0-9-]{8,80}$' or p_reference like 'SIM-BATCH-%' then raise exception 'finance_v2_simulation_reference_required';end if;
  if exists(select 1 from private.bmw_test_affiliate_payouts where reference=p_reference) or exists(select 1 from private.bmw_affiliate_payouts where bank_reference=p_reference) or exists(select 1 from private.finance_v2_test_payout_receipts where reference=p_reference) then raise exception 'finance_v2_reference_collision';end if;
  for i in select * from private.finance_v2_withdrawal_items where request_id=r.id order by order_id loop
   if i.approval_revision is null or i.approval_revision is distinct from (select max(v.approval_revision) from private.finance_v2_test_payout_approvals v where v.order_id=i.order_id) then raise exception 'finance_v2_stale_approval';end if;
   ref:='SIM-BATCH-'||upper(replace(r.id::text,'-',''))||'-'||upper(replace(i.order_id::text,'-',''));
   proof:=public.finance_v2_owner_record_test_payout(i.order_id,i.approval_revision,i.amount_minor,ref);
   if proof->>'order_id' is distinct from i.order_id::text or (proof->>'amount_minor')::bigint is distinct from i.amount_minor or (proof->>'simulation')::boolean is distinct from true or (proof->>'payable')::boolean is distinct from false then raise exception 'finance_v2_withdrawal_receipt_not_confirmed';end if;
  end loop;
  update private.finance_v2_withdrawal_requests set status='recorded',reference=p_reference,closed_at=clock_timestamp(),reviewed_by=actor,reason=btrim(p_reason) where id=r.id returning * into r;
 elsif p_action='reject' then
  if r.status='approved' then
   for i in select * from private.finance_v2_withdrawal_items where request_id=r.id order by order_id loop
    if not coalesce(public.finance_v2_owner_cancel_test_payout(i.order_id,i.approval_revision,btrim(p_reason)),false) then raise exception 'finance_v2_withdrawal_cancel_not_confirmed';end if;
   end loop;
  end if;
  update private.finance_v2_withdrawal_items set released_at=clock_timestamp() where request_id=r.id;
  update private.finance_v2_withdrawal_requests set status='rejected',closed_at=clock_timestamp(),reviewed_by=actor,reason=btrim(p_reason) where id=r.id returning * into r;
 else raise exception 'finance_v2_invalid_withdrawal_transition';
 end if;
 return jsonb_build_object('id',r.id,'status',r.status,'amount_minor',r.amount_minor,'simulation',true,'payable',false);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_owner_test_withdrawal_queue(p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'finance_v2_invalid_page';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by requested_at desc,id),'[]'::jsonb) into result from (
 select r.id,r.affiliate_id,b.referral_code,r.amount_minor,r.destination,r.status,r.requested_at,r.approved_at,r.closed_at,r.reference,
 (select count(*) from private.finance_v2_withdrawal_items i where i.request_id=r.id) item_count,
 exists(select 1 from private.finance_v2_withdrawal_items i join private.finance_v2_first_acquisitions a on a.order_id=i.order_id
 where i.request_id=r.id and (private.finance_v2_account_payment_review(a.account_id) or private.finance_v2_affiliate_risk_required(a.order_id) or i.cost_revision is distinct from (select max(c.revision) from private.finance_v2_commission_cost_reviews c where c.order_id=i.order_id))) or (r.status in ('requested','approved') and (b.status<>'active' or not exists(select 1 from private.bmw_test_affiliate_destinations d where d.affiliate_id=r.affiliate_id and d.status='approved' and d.vpa=r.destination))) as needs_review,
 true simulation,false payable
 from private.finance_v2_withdrawal_requests r join private.bmw_affiliates b on b.id=r.affiliate_id
 order by r.requested_at desc,r.id limit p_limit offset p_offset
 ) x;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION private.finance_v2_withdrawable_test_items(p_affiliate uuid)
 RETURNS TABLE(order_id uuid, account_id uuid, cost_revision integer, amount_minor bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select a.order_id,a.account_id,c.revision,c.commission_minor
 from private.finance_v2_first_acquisitions a
 join lateral(select cr.revision,cr.commission_minor from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by revision desc limit 1)c on true
 where a.affiliate_id=p_affiliate and a.eligibility='referred' and a.rate_bps>0 and c.commission_minor>0
 and coalesce(private.finance_v2_commission_hold_until(a.order_id)<=statement_timestamp(),false)
 and not private.finance_v2_account_payment_review(a.account_id)
 and not private.finance_v2_affiliate_risk_required(a.order_id)
 and not exists(select 1 from private.finance_v2_test_payout_receipts r where r.order_id=a.order_id)
 and not exists(select 1 from private.finance_v2_withdrawal_items i where i.order_id=a.order_id and i.released_at is null)
 and not exists(select 1 from private.finance_v2_test_payout_approvals v where v.order_id=a.order_id
   and not exists(select 1 from private.finance_v2_test_payout_cancellations z where z.order_id=v.order_id and z.approval_revision=v.approval_revision))
$function$;
commit;
