-- Never remove completed review history.
begin;
lock table private.finance_v2_affiliate_risk_reviews in access exclusive mode;
do $guard$ begin if exists(select 1 from private.finance_v2_affiliate_risk_reviews) then raise exception 'affiliate_review_history_must_be_retained';end if;end $guard$;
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
  if exists(select 1 from private.finance_v2_withdrawal_items x join private.finance_v2_first_acquisitions f on f.order_id=x.order_id where x.request_id=r.id and (f.affiliate_id is distinct from a or private.finance_v2_account_payment_review(f.account_id) or not coalesce(private.finance_v2_commission_hold_until(f.order_id)<=clock_timestamp(),false) or x.cost_revision is distinct from (select max(c.revision) from private.finance_v2_commission_cost_reviews c where c.order_id=x.order_id))) then raise exception 'finance_v2_withdrawal_review_required';end if;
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
 where i.request_id=r.id and (private.finance_v2_account_payment_review(a.account_id) or i.cost_revision is distinct from (select max(c.revision) from private.finance_v2_commission_cost_reviews c where c.order_id=i.order_id))) or (r.status in ('requested','approved') and (b.status<>'active' or not exists(select 1 from private.bmw_test_affiliate_destinations d where d.affiliate_id=r.affiliate_id and d.status='approved' and d.vpa=r.destination))) as needs_review,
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
 and not exists(select 1 from private.finance_v2_test_payout_receipts r where r.order_id=a.order_id)
 and not exists(select 1 from private.finance_v2_withdrawal_items i where i.order_id=a.order_id and i.released_at is null)
 and not exists(select 1 from private.finance_v2_test_payout_approvals v where v.order_id=a.order_id
   and not exists(select 1 from private.finance_v2_test_payout_cancellations z where z.order_id=v.order_id and z.approval_revision=v.approval_revision))
$function$;
drop function public.finance_v2_owner_review_affiliate_risk(uuid,integer,text,text,text);
drop function public.finance_v2_owner_affiliate_risk_queue(integer,integer);
drop function private.finance_v2_affiliate_risk_required(uuid);
drop function private.finance_v2_affiliate_risk_evidence(uuid);
drop table private.finance_v2_affiliate_risk_reviews;
commit;
