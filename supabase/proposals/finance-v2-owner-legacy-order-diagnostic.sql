-- Review-only proposal for Testing001. Read-only owner/MFA diagnostic.
-- Provider identity never comes from the browser. No status changes or payment operations.
begin;
create function public.finance_v2_owner_legacy_order_targets(p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); records jsonb; total bigint;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>10000 then raise exception 'finance_v2_diagnostic_offset_invalid' using errcode='22023';end if;
 select count(*) into total from private.site_test_payment_orders o where o.status in ('pending','requesting','provider_unknown','created');
 select coalesce(jsonb_agg(jsonb_build_object('order_id',x.id,'project_id',x.project_id,'status',x.status,'receipt',x.receipt,'provider_order_id',x.provider_order_id,'amount_minor',x.amount_minor,'currency',x.currency,'created_at',x.created_at) order by x.created_at,x.id),'[]'::jsonb) into records
 from (select o.id,o.project_id,o.status,o.receipt,o.provider_order_id,o.amount_minor,o.currency,o.created_at
 from private.site_test_payment_orders o where o.status in ('pending','requesting','provider_unknown','created')
 order by o.created_at,o.id offset p_offset limit 4) x;
 return jsonb_build_object('target','Testing001','offset',p_offset,'total',total,'records',records);
end $$;
revoke all on function public.finance_v2_owner_legacy_order_targets(integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_legacy_order_targets(integer) to authenticated;
commit;
