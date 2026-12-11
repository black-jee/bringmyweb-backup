-- Test payout simulation only; no real payout permission changes.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('public.finance_v2_my_affiliate_earnings()'::regprocedure)) is distinct from '5090939666159a73450fb12a8bb023b1' then raise exception 'commission_hold_baseline_changed:finance_v2_my_affiliate_earnings';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_approve_test_payout(uuid,integer,bigint)'::regprocedure)) is distinct from '3569f62f8d2fed78ad249cbf0af44793' then raise exception 'commission_hold_baseline_changed:finance_v2_owner_approve_test_payout';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_record_test_payout(uuid,bigint,text)'::regprocedure)) is distinct from '4781247def43449c81ad745783ab43ea' then raise exception 'commission_hold_baseline_changed:finance_v2_owner_record_test_payout';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_test_payout_queue(integer,integer)'::regprocedure)) is distinct from 'd6b71c2b779320e5feb74f63b8fc3356' then raise exception 'commission_hold_baseline_changed:finance_v2_owner_test_payout_queue';end if;
end $guard$;
create function private.finance_v2_commission_hold_until(p_order uuid)
returns timestamptz language sql stable set search_path='' as $hold$
 select greatest(a.capture_at,s.fulfilled_at)+interval '360 hours'
 from private.finance_v2_first_acquisitions a
 join private.finance_v2_settlements s on s.order_id=a.order_id
 where a.order_id=p_order and a.eligibility='referred'
 and a.capture_at is not null and s.fulfilled_at is not null
 and isfinite(a.capture_at) and isfinite(s.fulfilled_at)
$hold$;
revoke all on function private.finance_v2_commission_hold_until(uuid) from public,anon,authenticated,service_role;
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

CREATE OR REPLACE FUNCTION public.finance_v2_owner_approve_test_payout(p_order uuid, p_revision integer, p_expected_minor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; c private.finance_v2_commission_cost_reviews%rowtype; d private.bmw_test_affiliate_destinations%rowtype; v private.finance_v2_test_payout_approvals%rowtype; next_revision integer;
begin
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 if a.eligibility<>'referred' or not exists(select 1 from private.finance_v2_settlements where order_id=p_order) or private.finance_v2_account_payment_review(a.account_id) then raise exception 'finance_v2_payout_review_required' using errcode='55000';end if;
 if not coalesce(private.finance_v2_commission_hold_until(p_order)<=clock_timestamp(),false) then raise exception 'finance_v2_commission_hold_active' using errcode='55000';end if;
 select * into strict c from private.finance_v2_commission_cost_reviews where order_id=p_order order by revision desc limit 1;
 if c.revision is distinct from p_revision or c.commission_minor is distinct from p_expected_minor or c.commission_minor<=0 then raise exception 'finance_v2_payout_cost_changed' using errcode='40001';end if;
 perform 1 from private.bmw_affiliates b join auth.users u on u.id=b.owner_user_id where b.id=a.affiliate_id and b.status='active' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) for share of b;
 if not found then raise exception 'finance_v2_affiliate_unavailable' using errcode='55000';end if;
 select * into d from private.bmw_test_affiliate_destinations where affiliate_id=a.affiliate_id and status='approved' for share;
 if not found then raise exception 'finance_v2_test_destination_required' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=p_order) then raise exception 'finance_v2_payout_already_recorded' using errcode='55000';end if;
 select * into v from private.finance_v2_test_payout_approvals where order_id=p_order order by approval_revision desc limit 1;
 next_revision:=coalesce(v.approval_revision,0)+1;
 if found and not exists(select 1 from private.finance_v2_test_payout_cancellations where order_id=p_order and approval_revision=v.approval_revision) then
  if (v.cost_revision,v.amount_minor,v.test_destination) is distinct from (c.revision,c.commission_minor,d.vpa) then raise exception 'finance_v2_payout_approval_conflict' using errcode='23505';end if;
 else
  insert into private.finance_v2_test_payout_approvals(order_id,approval_revision,cost_revision,affiliate_id,amount_minor,test_destination,approved_by) values(p_order,next_revision,c.revision,a.affiliate_id,c.commission_minor,d.vpa,actor) returning * into v;
 end if;
 return jsonb_build_object('order_id',v.order_id,'amount_minor',v.amount_minor,'cost_revision',v.cost_revision,'approval_revision',v.approval_revision,'simulation',true,'payable',false);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_owner_record_test_payout(p_order uuid, p_expected_minor bigint, p_reference text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; v private.finance_v2_test_payout_approvals%rowtype; r private.finance_v2_test_payout_receipts%rowtype;
begin
 if p_reference is null or p_reference !~ '^SIM-[A-Z0-9-]{8,80}$' then raise exception 'finance_v2_simulation_reference_required' using errcode='22023';end if;
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 select * into strict v from private.finance_v2_test_payout_approvals where order_id=p_order order by approval_revision desc limit 1;
 if v.amount_minor is distinct from p_expected_minor then raise exception 'finance_v2_payout_amount_mismatch' using errcode='23514';end if;
 select * into r from private.finance_v2_test_payout_receipts where order_id=p_order;
 if found then
  if (r.reference,r.amount_minor) is distinct from (p_reference,p_expected_minor) then raise exception 'finance_v2_payout_receipt_conflict' using errcode='23505';end if;
  return jsonb_build_object('order_id',p_order,'amount_minor',r.amount_minor,'duplicate',true,'simulation',true,'payable',false);
 end if;
 if not coalesce(private.finance_v2_commission_hold_until(p_order)<=clock_timestamp(),false) then raise exception 'finance_v2_commission_hold_active' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_test_payout_cancellations where order_id=p_order and approval_revision=v.approval_revision) then raise exception 'finance_v2_payout_cancelled' using errcode='55000';end if;
 if private.finance_v2_account_payment_review(a.account_id) or v.cost_revision is distinct from (select max(revision) from private.finance_v2_commission_cost_reviews where order_id=p_order) then raise exception 'finance_v2_payout_review_required' using errcode='55000';end if;
 perform 1 from private.bmw_affiliates b join auth.users u on u.id=b.owner_user_id where b.id=v.affiliate_id and b.status='active' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) for share of b;
 if not found then raise exception 'finance_v2_affiliate_unavailable' using errcode='55000';end if;
 perform 1 from private.bmw_test_affiliate_destinations where affiliate_id=v.affiliate_id and status='approved' and vpa=v.test_destination for share;
 if not found then raise exception 'finance_v2_test_destination_changed' using errcode='55000';end if;
 if exists(select 1 from private.bmw_test_affiliate_payouts where reference=p_reference) or exists(select 1 from private.bmw_affiliate_payouts where bank_reference=p_reference) then raise exception 'finance_v2_legacy_reference_collision' using errcode='23505';end if;
 insert into private.finance_v2_test_payout_receipts(order_id,approval_revision,reference,amount_minor,recorded_by) values(p_order,v.approval_revision,p_reference,p_expected_minor,actor) returning * into r;
 return jsonb_build_object('order_id',p_order,'amount_minor',r.amount_minor,'duplicate',false,'simulation',true,'payable',false);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_owner_test_payout_queue(p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); rows jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'finance_v2_invalid_page' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.capture_at desc,q.order_id),'[]'::jsonb) into rows from (
 select a.order_id,a.capture_at,b.referral_code,c.revision cost_revision,c.commission_minor amount_minor,
 v.approval_revision,v.approved_at,v.amount_minor approved_minor,r.reference,r.recorded_at,
 case when r.order_id is not null and private.finance_v2_account_payment_review(a.account_id) then 'recorded_review_required'
 when r.order_id is not null then 'simulation_recorded'
 when private.finance_v2_account_payment_review(a.account_id) then 'financial_review'
 when s.order_id is null then 'fulfillment_pending'
 when c.order_id is null then 'cost_review_required'
 when c.commission_minor=0 then 'zero_amount'
 when not coalesce(private.finance_v2_commission_hold_until(a.order_id)<=statement_timestamp(),false) then 'holding_period'
 when b.status<>'active' or d.affiliate_id is null or (v.order_id is not null and z.order_id is null and v.test_destination is distinct from d.vpa) then 'destination_review'
 when v.order_id is not null and z.order_id is null then 'simulation_approved'
 when z.order_id is not null then 'simulation_cancelled'
 else 'awaiting_simulation_approval' end status,
 true simulation,false payable
 from private.finance_v2_first_acquisitions a join private.bmw_affiliates b on b.id=a.affiliate_id
 left join private.finance_v2_settlements s on s.order_id=a.order_id
 left join lateral(select cr.* from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by revision desc limit 1)c on true
 left join lateral(select ap.* from private.finance_v2_test_payout_approvals ap where ap.order_id=a.order_id order by approval_revision desc limit 1)v on true
 left join private.finance_v2_test_payout_cancellations z on (z.order_id,z.approval_revision)=(v.order_id,v.approval_revision)
 left join private.finance_v2_test_payout_receipts r on r.order_id=a.order_id
 left join private.bmw_test_affiliate_destinations d on d.affiliate_id=a.affiliate_id and d.status='approved'
 where a.eligibility='referred' and a.rate_bps>0 order by a.capture_at desc,a.order_id limit p_limit offset p_offset
 ) q;
 return rows;
end $function$;
commit;
