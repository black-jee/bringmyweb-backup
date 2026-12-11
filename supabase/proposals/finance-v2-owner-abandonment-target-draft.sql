-- Draft, Testing001 only. Requires abandonment foundation and late-capture review.
-- Exact owner-MFA lookup; no write or service grant is introduced.
begin;
create function public.finance_v2_owner_abandonment_target(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); target jsonb;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 select jsonb_build_object('target','Testing001','mode','test','order_id',o.id,'account_id',o.account_id,'project_id',o.project_id,'receipt',p.receipt,'provider_order_id',p.provider_order_id,'amount_minor',o.amount_minor,'currency',o.currency)
 into target from private.finance_v2_orders o join private.finance_v2_provider_orders p on p.order_id=o.id
 where o.id=p_order and o.payment_mode='test' and o.currency='INR' and o.status='reserved' and p.status='created'
 and p.provider_order_id is not null and p.receipt='fv2_'||replace(o.id::text,'-','')
 and not private.finance_v2_account_payment_review(o.account_id)
 and not exists(select 1 from private.finance_v2_captures c where c.order_id=o.id)
 and not exists(select 1 from private.finance_v2_settlements s where s.order_id=o.id)
 and not exists(select 1 from private.finance_v2_checkout_abandonments a where a.order_id=o.id);
 if target is null then raise exception 'finance_v2_abandonment_review_required' using errcode='55000';end if;
 return target;
end $f$;
revoke all on function public.finance_v2_owner_abandonment_target(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_abandonment_target(uuid) to authenticated;
commit;
