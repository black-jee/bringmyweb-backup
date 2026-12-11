-- Roll back only before any batch request has been created. Otherwise preserve the ledger and apply a forward fix.
begin;
lock table private.finance_v2_withdrawal_requests,private.finance_v2_withdrawal_items in access exclusive mode;
do $guard$ begin
 if exists(select 1 from private.finance_v2_withdrawal_requests) or exists(select 1 from private.finance_v2_withdrawal_items) then raise exception 'finance_v2_batch_history_must_be_retained';end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.bmw_test_affiliate_request()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid; n bigint; v text; p uuid;
begin a:=private.bmw_test_affiliate_my_active();
 select id into p from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing');if p is not null then return p;end if;
 select vpa into v from private.bmw_test_affiliate_destinations where affiliate_id=a and status='approved';if v is null then raise exception 'test_upi_approval_required' using errcode='23514';end if;
 select coalesce(sum(e.commission_minor),0) into n from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id);
 if n<50000 then raise exception 'test_minimum_500' using errcode='23514';end if;
 insert into private.bmw_test_affiliate_payouts(affiliate_id,vpa,amount_minor) values(a,v,n) returning id into p;
 insert into private.bmw_test_affiliate_payout_items(order_id,payout_id,amount_minor) select e.order_id,p,e.commission_minor from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id);
 if (select sum(amount_minor) from private.bmw_test_affiliate_payout_items where payout_id=p) is distinct from n then raise exception 'test_payout_amount_changed';end if;return p;
end $function$;
CREATE OR REPLACE FUNCTION public.bmw_test_affiliate_submit_upi(p_vpa text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid; v text:=lower(btrim(p_vpa));
begin a:=private.bmw_test_affiliate_my_active();if v is null or v!~'^[a-z0-9._-]{2,80}@test$' then raise exception 'use_fictional_test_upi' using errcode='22023';end if;
 if exists(select 1 from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing')) then raise exception 'open_test_payout' using errcode='23514';end if;
 insert into private.bmw_test_affiliate_destinations(affiliate_id,vpa,status) values(a,v,'pending') on conflict(affiliate_id) do update set vpa=excluded.vpa,status='pending',updated_at=now(),reviewed_by=null where private.bmw_test_affiliate_destinations.status<>'pending';
 return found;
end $function$;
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
drop function public.finance_v2_owner_review_test_withdrawal(uuid,text,bigint,text,text,text);
drop function public.finance_v2_owner_test_withdrawal_queue(integer,integer);
drop function public.finance_v2_request_test_withdrawal(bigint);
drop function public.finance_v2_my_affiliate_overview();
drop function private.finance_v2_withdrawable_test_items(uuid);
drop table private.finance_v2_withdrawal_items;
drop table private.finance_v2_withdrawal_requests;
grant execute on function public.finance_v2_owner_approve_test_payout(uuid,integer,bigint),public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text),public.finance_v2_owner_cancel_test_payout(uuid,integer,text) to authenticated;
commit;
