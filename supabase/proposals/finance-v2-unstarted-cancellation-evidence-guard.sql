-- Review only. Preserve existing permission, account, project, lane and provider-claim checks.
-- Revalidate captured evidence and prior verification at the atomic update, not just the read model.
begin;
do $$ begin
 if md5(pg_get_functiondef('public.cancel_my_unclaimed_test_order(uuid,uuid)'::regprocedure)) is distinct from '36c18d2ec6f5ee8d504f0f3ca7d04a6e' then raise exception 'unstarted cancellation baseline changed';end if;
end $$;
CREATE OR REPLACE FUNCTION public.cancel_my_unclaimed_test_order(p_order_id uuid, p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not coalesce(private.is_active_account_for_write(), false)
     or not exists (select 1 from private.site_test_payment_lane_settings where singleton and enabled)
  then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:' || p_project_id::text, 0));
  -- The provider claimant also requires pending status. Only one update can win.
  update private.site_test_payment_orders
     set status = 'failed', updated_at = now()
   where id = p_order_id and project_id = p_project_id and owner_user_id = auth.uid()
     and status = 'pending' and provider_order_id is null and provider_payment_id is null
     and paid_at is null and checkout_verified_at is null
     and verification_status='pending' and replaced_by is null
     and not exists(select 1 from private.site_test_payment_webhook_events e
       where e.order_id=p_order_id);
  return found;
end;
$function$;
commit;
