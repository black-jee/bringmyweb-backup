-- Owner-only read model. No release flags, orders, or entitlements are changed.
create function public.finance_v2_owner_release_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); r private.finance_v2_checkout_release%rowtype;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 select * into strict r from private.finance_v2_checkout_release where singleton;
 return jsonb_build_object('target','Testing001','catalogue_plans',(select count(*) from private.finance_v2_plans),
 'enabled',r.enabled,'provider_ready',r.provider_ready,'fulfillment_ready',r.fulfillment_ready,'cutover_ready',r.cutover_ready,
 'pilot_selected',r.pilot_account_id is not null,'pilot_until',r.pilot_until,
 'legacy_new_orders_retired',r.legacy_new_orders_retired,
 'personal_offers',to_regprocedure('public.finance_v2_owner_offer_recipient(text)') is not null,
 'personal_rates',to_regprocedure('public.finance_v2_owner_affiliate_rates(integer,integer)') is not null,
 'payouts_ready',false);
end $$;
revoke all on function public.finance_v2_owner_release_status() from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_release_status() to authenticated;
