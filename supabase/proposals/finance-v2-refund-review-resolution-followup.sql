-- Testing001 only. Keep all dispute/provider-review holds, and do not
-- release an unsettled capture or a refund without exact durable completion.
begin;
do $guard$ begin
 if md5(pg_get_viewdef('private.finance_v2_payment_review'::regclass,true)) is distinct from '391ce9bc0095c203a8692466a14540df' then raise exception 'refund_review_view_baseline_changed';end if;
end $guard$;
create function private.finance_v2_refund_review_reconciled(p_order uuid)
returns boolean language sql stable set search_path='' as $f$
 select exists(
 select 1 from private.finance_v2_orders o
 join private.finance_v2_captures c on c.order_id=o.id and c.amount_minor=o.amount_minor and c.currency='INR'
 join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=o.account_id and s.project_id=o.project_id and s.package_id=o.package_id
 cross join lateral(select count(*) n,coalesce(sum(f.amount_minor),0) total from private.finance_v2_refunds f where f.order_id=o.id) f
 join lateral(select x.* from private.finance_v2_refund_completions x where x.order_id=o.id order by x.cumulative_minor desc limit 1) done on true
 join lateral(select x.* from private.finance_v2_refund_access_adjustments x where x.order_id=o.id order by x.revision desc limit 1) ar on true
 where o.id=p_order and o.payment_mode='test' and o.status='fulfilled' and o.currency='INR'
 and f.n>0 and f.total between 1 and c.amount_minor and done.cumulative_minor=f.total
 and ar.revision=done.access_revision and ar.refunded_minor=f.total
 and ar.original_start=s.starts_at and ar.original_end=s.expires_at
 and ar.retained_end between s.starts_at and s.expires_at
 and (f.total<c.amount_minor or ar.retained_end=s.starts_at)
 and not private.finance_v2_refund_request_hold(o.id)
 and not exists(select 1 from private.finance_v2_refunds vf where vf.order_id=o.id and not exists(
  select 1 from private.finance_v2_refund_completions x
  join private.finance_v2_refund_requests r on r.id=x.request_id and r.order_id=o.id and r.account_id=o.account_id and r.status='processed'
  where x.order_id=o.id and x.provider_refund=vf.refund_id and x.refunded_minor=vf.amount_minor
 ))
 and (not exists(select 1 from private.finance_v2_first_acquisitions a where a.order_id=o.id and a.eligibility='referred')
 or exists(select 1 from private.finance_v2_refund_commission_adjustments x
   where x.order_id=o.id and x.revision=done.commission_revision and x.refunded_minor=f.total
   and x.revision=(select max(y.revision) from private.finance_v2_refund_commission_adjustments y where y.order_id=o.id)
   and x.cost_revision=(select max(y.revision) from private.finance_v2_commission_cost_reviews y where y.order_id=o.id)))
 )
$f$;
revoke all on function private.finance_v2_refund_review_reconciled(uuid) from public,anon,authenticated,service_role;
create or replace view private.finance_v2_payment_review with (security_invoker=true) as
 select order_id,captured_minor,refunded_minor,remaining_minor,refund_count,review_status,
 exists(select 1 from private.finance_v2_dispute_events d where d.order_id=r.order_id) has_dispute_history,
 (refund_count>0 and not private.finance_v2_refund_review_reconciled(r.order_id))
 or exists(select 1 from private.finance_v2_dispute_events d where d.order_id=r.order_id) review_required
 from private.finance_v2_refund_totals r;
commit;
