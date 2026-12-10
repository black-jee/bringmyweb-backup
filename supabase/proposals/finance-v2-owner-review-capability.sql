do $$begin if md5(pg_get_functiondef('public.finance_v2_owner_release_status()'::regprocedure)) is distinct from 'd76a5a0edfadf3a98e78ec09db7068b2' then raise exception 'finance_v2_release_status_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_owner_release_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 'commission_cost_review',to_regprocedure('public.finance_v2_owner_commission_review_queue(integer,integer)') is not null,
 'test_payout_simulation',to_regprocedure('public.finance_v2_owner_test_payout_queue(integer,integer)') is not null and to_regprocedure('public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text)') is not null,
 'financial_review_centre',to_regprocedure('public.finance_v2_owner_review_queue(integer,integer)') is not null and to_regprocedure('public.finance_v2_owner_record_review_note(uuid,integer,text,text,text,text)') is not null,
 'payouts_ready',false);
end $function$;
