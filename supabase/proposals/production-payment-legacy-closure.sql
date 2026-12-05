-- Production-only review candidate, after all nine prior modules.
-- Test evidence must never be stranded by closing its original recovery lane.
begin;
do $guard$
begin
 if exists(select 1 from private.site_publishing_orders where payment_mode='test')
 or exists(select 1 from private.site_publishing_payment_evidence where payment_mode='test')
 then raise exception 'legacy_test_payment_history_requires_reconciliation' using errcode='55000';end if;
end;$guard$;
-- Keep definitions for historical review; revoke every externally reachable legacy entry point.
revoke all on function public.attach_site_publishing_provider_order(uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.claim_site_publishing_provider_request(uuid) from public,anon,authenticated,service_role;
revoke all on function public.complete_site_publishing_order(text,text,integer,text) from public,anon,authenticated,service_role;
revoke all on function public.create_site_publishing_order(uuid,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.fail_site_publishing_order(uuid) from public,anon,authenticated,service_role;
revoke all on function public.fulfill_site_publishing_payment_evidence(text) from public,anon,authenticated,service_role;
revoke all on function public.get_my_site_publishing_order_reconciliation_context(uuid,uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.get_site_publishing_order_checkout_context(uuid) from public,anon,authenticated,service_role;
revoke all on function public.get_site_publishing_order_reconciliation_context(uuid) from public,anon,authenticated,service_role;
revoke all on function public.mark_site_publishing_order_provider_unknown(uuid) from public,anon,authenticated,service_role;
revoke all on function public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text) from public,anon,authenticated,service_role;
do $verify$
declare sig text; r text;
begin
 foreach sig in array array['public.attach_site_publishing_provider_order(uuid,text)',
'public.claim_site_publishing_provider_request(uuid)',
'public.complete_site_publishing_order(text,text,integer,text)',
'public.create_site_publishing_order(uuid,text,uuid)',
'public.fail_site_publishing_order(uuid)',
'public.fulfill_site_publishing_payment_evidence(text)',
'public.get_my_site_publishing_order_reconciliation_context(uuid,uuid,uuid)',
'public.get_site_publishing_order_checkout_context(uuid)',
'public.get_site_publishing_order_reconciliation_context(uuid)',
'public.mark_site_publishing_order_provider_unknown(uuid)',
'public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)']
 loop
  foreach r in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(r,sig,'execute') then raise exception 'legacy_payment_rpc_not_closed: % %',r,sig;end if;
  end loop;
 end loop;
end;$verify$;
commit;
