-- Testing001 candidate only: install after both abandonment drafts and the 26-module refund foundation.
-- This does not grant closure execution or enable the refund release.
begin;
do $guard$ begin
 if private.finance_v2_refund_release_ready() or to_regclass('private.finance_v2_checkout_abandonments') is null or to_regclass('private.finance_v2_abandonment_resolutions') is null or has_function_privilege('service_role','public.finance_v2_service_abandon_checkout(uuid,uuid,text,timestamptz,text)','execute') then raise exception 'abandonment_integration_not_closed';end if;
end $guard$;
create or replace function private.finance_v2_abandonment_resolution_token(p_order uuid)
returns text language sql stable set search_path='' as $token$
 select md5(jsonb_build_array(o.id,o.account_id,o.project_id,c.provider_order_id,c.provider_payment_id,c.amount_minor,c.evidence_sha256,
  (select jsonb_agg(jsonb_build_array(r.refund_id,r.amount_minor,r.evidence_sha256) order by r.refund_id) from private.finance_v2_refunds r where r.order_id=o.id),
  (select coalesce(jsonb_agg(jsonb_build_array(v.reason,v.evidence_sha256) order by v.reason,v.evidence_sha256),'[]'::jsonb) from private.finance_v2_provider_review_observations v where v.order_id=o.id))::text)
 from private.finance_v2_checkout_abandonments a
 join private.finance_v2_orders o on o.id=a.order_id and o.account_id=a.account_id and o.project_id=a.project_id
 join private.finance_v2_captures c on c.order_id=o.id and c.provider_order_id=a.provider_order_id
 join private.finance_v2_provider_orders p on p.order_id=o.id and p.provider_order_id=c.provider_order_id and p.status='captured'
 where o.id=p_order and o.status='cancelled' and o.payment_mode='test' and c.amount_minor=o.amount_minor and c.currency=o.currency
 and c.amount_minor>0 and (select sum(r.amount_minor) from private.finance_v2_refunds r where r.order_id=o.id)=c.amount_minor
 and not exists(select 1 from private.finance_v2_refunds r where r.order_id=o.id and (r.provider_payment_id is distinct from c.provider_payment_id or r.currency is distinct from c.currency))
 and not private.finance_v2_refund_request_hold(o.id)
 and not exists(select 1 from private.finance_v2_settlements s where s.order_id=o.id)
 and not exists(select 1 from private.finance_v2_first_acquisitions f where f.order_id=o.id)
 and not exists(select 1 from private.finance_v2_pending_disputes d where d.order_id=o.id)
 and not exists(select 1 from private.finance_v2_dispute_events d where d.order_id=o.id)
 and not exists(select 1 from private.finance_v2_provider_review_observations v where v.order_id=o.id and v.reason is distinct from 'refund_reported')
$token$;
revoke all on function private.finance_v2_abandonment_resolution_token(uuid) from public,anon,authenticated,service_role;
create trigger finance_v2_abandonment_immutable before update or delete on private.finance_v2_checkout_abandonments for each row execute function private.finance_v2_refund_commission_immutable();
create trigger finance_v2_abandonment_resolution_immutable before update or delete on private.finance_v2_abandonment_resolutions for each row execute function private.finance_v2_refund_commission_immutable();
commit;
