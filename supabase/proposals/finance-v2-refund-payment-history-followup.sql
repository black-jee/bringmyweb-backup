-- Read-only history enrichment; does not change the original settlement, payment
-- status, billing mirror, publication, or customer data. Testing001 only.
begin;
create function public.finance_v2_my_refund_payment_history(p_project uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); base jsonb; result jsonb;
begin
 -- The underlying history function checks active account and site ownership.
 -- Keep verified refund evidence visible even when new refund intake is closed.
 base:=public.finance_v2_my_history(p_project);
 select coalesce(jsonb_agg(x.row||jsonb_build_object(
 'captured_minor',c.amount_minor,'refunded_minor',f.total,
 'net_paid_minor',case when c.amount_minor is not null and f.total<=c.amount_minor then c.amount_minor-f.total else null end,
 'refund_state',case when f.total=0 then 'none'
 when c.amount_minor is null or f.total>c.amount_minor then 'review_required'
 when f.total=c.amount_minor then 'full' else 'partial' end,
 'retained_end',i.retained_end,
 'validity_review_required',case when o.status='fulfilled' then i.order_id is null or i.review_required else false end)
 order by x.ordinality),'[]'::jsonb) into result
 from jsonb_array_elements(base->'rows') with ordinality x(row,ordinality)
 join private.finance_v2_orders o on o.id=(x.row->>'id')::uuid and o.account_id=actor and o.payment_mode='test'
 left join private.finance_v2_captures c on c.order_id=o.id and c.currency=o.currency and c.amount_minor=o.amount_minor
 cross join lateral(select coalesce(sum(amount_minor),0) total from private.finance_v2_refunds where order_id=o.id) f
 left join lateral(select z.* from private.finance_v2_refund_paid_intervals(o.account_id,o.project_id) z where z.order_id=o.id)i on true;
 if jsonb_array_length(result)<>jsonb_array_length(base->'rows') then raise exception 'refund_history_scope_changed';end if;
 return base||jsonb_build_object('rows',result,'refund_history_version',1);
end $f$;
revoke all on function public.finance_v2_my_refund_payment_history(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_refund_payment_history(uuid) to authenticated;
commit;
