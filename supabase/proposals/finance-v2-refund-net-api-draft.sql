-- Phase 10A: refund-adjusted withdrawal API. Depends on closed refund release,
-- net quote and net workflow. No direct bank or provider money movement.
begin;
create function public.finance_v2_my_net_withdrawal()
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_affiliate uuid; v_quote jsonb; v_open jsonb; v_destination jsonb; v_history jsonb;
begin
 perform private.finance_v2_require_refund_release();
 v_affiliate:=private.bmw_test_affiliate_my_active();
 v_quote:=private.finance_v2_locked_net_quote(v_affiliate);
 select jsonb_build_object('id',r.id,'status',r.status,'cash_minor',r.cash_minor,'gross_minor',r.gross_minor,'recovery_minor',r.recovery_minor) into v_open
 from private.finance_v2_net_withdrawal_requests r where r.affiliate_id=v_affiliate and r.status in ('requested','approved');
 select jsonb_build_object('vpa',d.vpa,'status',d.status) into v_destination from private.bmw_test_affiliate_destinations d where d.affiliate_id=v_affiliate;
 select coalesce(jsonb_agg(to_jsonb(h) order by h.requested_at desc,h.id),'[]'::jsonb) into v_history
 from (select r.id,r.status,r.gross_minor,r.recovery_minor,r.cash_minor,r.requested_at,p.reference
 from private.finance_v2_net_withdrawal_requests r left join private.finance_v2_net_withdrawal_receipts p on p.id=r.id and p.affiliate_id=r.affiliate_id
 where r.affiliate_id=v_affiliate order by r.requested_at desc,r.id limit 100)h;
 return (v_quote-'items'-'affiliate_id')||jsonb_build_object('open_request',v_open,'destination',v_destination,'requests',v_history,'simulation',true,'payable',false);
end $f$;
create function public.finance_v2_submit_net_withdrawal(p_request uuid,p_token text,p_cash bigint)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_request_net_withdrawal(p_request,p_token,p_cash);
end $f$;
create function public.finance_v2_owner_net_withdrawals(p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); v_result jsonb;
begin
 perform private.finance_v2_require_refund_release();
 if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'net_withdrawal_invalid_page';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.requested_at desc,x.id),'[]'::jsonb) into v_result
 from (select r.id,r.affiliate_id,r.gross_minor,r.recovery_minor,r.cash_minor,r.status,r.destination,r.requested_at,p.reference
 from private.finance_v2_net_withdrawal_requests r left join private.finance_v2_net_withdrawal_receipts p on p.id=r.id and p.affiliate_id=r.affiliate_id order by r.requested_at desc,r.id limit p_limit offset p_offset)x;
 return v_result;
end $f$;
create function public.finance_v2_owner_review_net_withdrawal(p_request uuid,p_expected text,p_action text,p_reason text,p_reference text default null)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform private.finance_v2_require_refund_release();
 return private.finance_v2_review_net_withdrawal(p_request,p_expected,p_action,p_reason,p_reference);
end $f$;
revoke all on function public.finance_v2_my_net_withdrawal(),public.finance_v2_submit_net_withdrawal(uuid,text,bigint),public.finance_v2_owner_net_withdrawals(integer,integer),public.finance_v2_owner_review_net_withdrawal(uuid,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_net_withdrawal(),public.finance_v2_submit_net_withdrawal(uuid,text,bigint),public.finance_v2_owner_net_withdrawals(integer,integer),public.finance_v2_owner_review_net_withdrawal(uuid,text,text,text,text) to authenticated;
commit;
