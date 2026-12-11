-- Testing001 only: service-only routing for authenticated Razorpay order.paid events.
begin;
create function public.finance_v2_service_webhook_context(p_provider text,p_receipt text)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare o private.finance_v2_orders%rowtype; p private.finance_v2_provider_orders%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 if p_provider is null or p_provider !~ '^order_[A-Za-z0-9_-]{1,120}$' then raise exception 'finance_v2_invalid_provider_order';end if;
 select * into p from private.finance_v2_provider_orders where provider_order_id=p_provider;
 if not found then
  if p_receipt is null or p_receipt !~ '^fv2_[a-f0-9]{32}$' then return jsonb_build_object('matched',false);end if;
  select * into p from private.finance_v2_provider_orders where receipt=p_receipt;
  if not found or p.status not in ('requesting','provider_unknown') or p.provider_order_id is not null then raise exception 'finance_v2_webhook_route_unresolved';end if;
 end if;
 select * into strict o from private.finance_v2_orders where id=p.order_id;
 if o.payment_mode<>'test' or o.currency<>'INR' or (p_receipt is not null and p_receipt<>p.receipt)
 or exists(select 1 from private.site_test_payment_orders l where l.provider_order_id=p_provider)
 or exists(select 1 from private.site_test_payment_upgrade_orders l where l.provider_order_id=p_provider)
 or exists(select 1 from private.site_publishing_orders l where l.provider_order_id=p_provider) then raise exception 'finance_v2_webhook_identity_conflict';end if;
 return jsonb_build_object('matched',true,'actor',o.account_id,'order_id',o.id,'status',p.status,'provider_order_id',p.provider_order_id,'receipt',p.receipt,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days,'resume_allowed',false);
end $function$;
revoke all on function public.finance_v2_service_webhook_context(text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_service_webhook_context(text,text) to service_role;
commit;
