begin;

create function public.cancel_my_unclaimed_test_order(p_order_id uuid, p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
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
     and paid_at is null;
  return found;
end;
$function$;

revoke all on function public.cancel_my_unclaimed_test_order(uuid,uuid) from public, anon;
grant execute on function public.cancel_my_unclaimed_test_order(uuid,uuid) to authenticated;
commit;
