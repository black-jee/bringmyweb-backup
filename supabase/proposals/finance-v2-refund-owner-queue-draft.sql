-- Phase 5B. Private owner queue, matching the gated refund UI contract.
-- No public grants; release requires unified provider, publication and withdrawal acceptance.
begin;
create function private.finance_v2_owner_refund_queue(p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare v_actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'refund_queue_invalid_page';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.requested_at desc,x.id),'[]'::jsonb) into result
 from (
 select r.id,r.order_id,o.project_id,o.plan_label,r.reason,r.policy_version,r.details,r.requested_at,r.standard_deadline,r.within_window,r.captured_minor,
 greatest(0,least(r.remaining_at_request_minor,r.captured_minor-coalesce(f.total,0))) remaining_minor,d.approved_minor,
 exists(select 1 from private.finance_v2_refund_submission_permits p where p.request_id=r.id) submission_claimed,
 case when r.status='processed' then 'processed'
 when r.status='rejected' then 'rejected'
 when r.status='requested' then 'under_review'
 when exists(select 1 from private.finance_v2_refund_execution_observations z where z.request_id=r.id and z.state='processed') then 'reconciling'
 when exists(select 1 from private.finance_v2_refund_execution_observations z where z.request_id=r.id and z.state='failed') then 'review_required'
 when i.request_id is not null then 'processing'
 else 'approved' end status
 from private.finance_v2_refund_requests r
 join private.finance_v2_orders o on o.id=r.order_id and o.account_id=r.account_id and o.payment_mode='test'
 join private.finance_v2_captures c on c.order_id=o.id and c.amount_minor=r.captured_minor and c.currency='INR'
 left join private.finance_v2_refund_decisions d on d.request_id=r.id
 left join private.finance_v2_refund_execution_intents i on i.request_id=r.id
 cross join lateral(select coalesce(sum(amount_minor),0) total from private.finance_v2_refunds where order_id=o.id) f
 order by r.requested_at desc,r.id limit p_limit offset p_offset)x;
 return result;
end $f$;
revoke all on function private.finance_v2_owner_refund_queue(integer,integer) from public,anon,authenticated,service_role;
commit;
