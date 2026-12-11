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

CREATE OR REPLACE FUNCTION public.finance_v2_owner_cancel_test_payout(p_order uuid, p_approval_revision integer, p_reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); a private.finance_v2_first_acquisitions%rowtype; v private.finance_v2_test_payout_approvals%rowtype; old_reason text;
begin
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_cancel_reason_required' using errcode='22023';end if;
 select * into strict a from private.finance_v2_first_acquisitions where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(a.account_id::text,0));
 select * into strict v from private.finance_v2_test_payout_approvals where order_id=p_order order by approval_revision desc limit 1;
 if v.approval_revision is distinct from p_approval_revision then raise exception 'finance_v2_stale_approval' using errcode='40001';end if;
 if exists(select 1 from private.finance_v2_test_payout_receipts where order_id=p_order) then raise exception 'finance_v2_payout_already_recorded' using errcode='55000';end if;
 select reason into old_reason from private.finance_v2_test_payout_cancellations where order_id=p_order and approval_revision=p_approval_revision;
 if found then
  if old_reason is distinct from btrim(p_reason) then raise exception 'finance_v2_cancel_conflict' using errcode='23505';end if;
 else
  insert into private.finance_v2_test_payout_cancellations(order_id,approval_revision,reason,cancelled_by) values(p_order,p_approval_revision,btrim(p_reason),actor);
 end if;
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_owner_record_test_payout(p_order uuid, p_approval_revision integer, p_expected_minor bigint, p_reference text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); account_id uuid; rev integer;
begin
 select a.account_id into strict account_id from private.finance_v2_first_acquisitions a where a.order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(account_id::text,0));
 select max(a.approval_revision) into rev from private.finance_v2_test_payout_approvals a where a.order_id=p_order;
 if rev is null or rev is distinct from p_approval_revision then raise exception 'finance_v2_stale_approval' using errcode='40001';end if;
 return public.finance_v2_owner_record_test_payout(p_order,p_expected_minor,p_reference);
end $function$;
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
