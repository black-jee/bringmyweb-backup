do $$begin
 if exists(select 1 from private.finance_v2_checkout_release where enabled or provider_ready or fulfillment_ready or cutover_ready or legacy_renewal_ready or pilot_account_id is not null) then raise exception 'finance_v2_global_install_requires_closed_release';end if;
 if md5(pg_get_functiondef('public.finance_v2_owner_release_status()'::regprocedure)) is distinct from '1170a486d9379cc9720d3fa892865fcd' then raise exception 'finance_v2_global_baseline_changed';end if;
 if md5(pg_get_functiondef('private.finance_v2_guard_legacy_initiation()'::regprocedure)) is distinct from '1cb23ed4342905e1ae06a1d1a438ec93' then raise exception 'finance_v2_global_baseline_changed';end if;
 if md5(pg_get_functiondef('private.finance_v2_pilot_allowed(uuid)'::regprocedure)) is distinct from '7370d537ed30f17bfea8a27a43586c75' then raise exception 'finance_v2_global_baseline_changed';end if;
end $$;
alter table private.finance_v2_checkout_release add column global_customer_checkout boolean not null default false;
alter table private.finance_v2_checkout_release drop constraint finance_v2_checkout_release_check1;
alter table private.finance_v2_checkout_release add constraint finance_v2_checkout_audience_check check ((not enabled) or pilot_account_id is not null or global_customer_checkout);
alter table private.finance_v2_checkout_release add constraint finance_v2_global_cutover_check check (not global_customer_checkout or (pilot_account_id is null and pilot_until is null and legacy_new_orders_retired and provider_ready and fulfillment_ready and cutover_ready));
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
 'checkout_audience',case when r.global_customer_checkout then 'all_eligible_customers' when r.pilot_account_id is not null then 'single_test_account' else 'closed' end,
 'global_customer_checkout',r.global_customer_checkout,'legacy_renewal_ready',r.legacy_renewal_ready,
 'pilot_selected',r.pilot_account_id is not null,'pilot_until',r.pilot_until,
 'legacy_new_orders_retired',r.legacy_new_orders_retired,
 'personal_offers',to_regprocedure('public.finance_v2_owner_offer_recipient(text)') is not null,
 'personal_rates',to_regprocedure('public.finance_v2_owner_affiliate_rates(integer,integer)') is not null,
 'commission_cost_review',to_regprocedure('public.finance_v2_owner_commission_review_queue(integer,integer)') is not null,
 'test_payout_simulation',to_regprocedure('public.finance_v2_owner_test_payout_queue(integer,integer)') is not null and to_regprocedure('public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text)') is not null,
 'financial_review_centre',to_regprocedure('public.finance_v2_owner_review_queue(integer,integer)') is not null and to_regprocedure('public.finance_v2_owner_record_review_note(uuid,integer,text,text,text,text)') is not null,
 'payouts_ready',false);
end $function$;
CREATE OR REPLACE FUNCTION private.finance_v2_guard_legacy_initiation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid; mode text:=tg_argv[0]; r private.commercial_test_upgrade_reservations%rowtype; block_old boolean;
begin
 if mode='order' then
  actor:=new.owner_user_id;
  if tg_op='UPDATE' then
   -- Recovery can attach existing references, reconcile, fail or finalize.
   -- Only an unstarted base-order transition to provider submission is new.
   if old.status is distinct from 'pending' or new.status is distinct from 'requesting' then return new;end if;
  end if;
 elsif mode='reservation' or mode='access' then actor:=new.account_id;
 elsif mode='upgrade_submission' then
  select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
  actor:=r.account_id;
 elsif mode='trial' then actor:=new.owner_user_id;
 else raise exception 'finance_v2_invalid_legacy_guard';end if;
 if actor is null then raise exception 'finance_v2_legacy_identity_required' using errcode='23514';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'finance_v2_requires_read_committed' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Serialize with changing the release flags; the account lock is shared with V2 reservation.
 select legacy_new_orders_retired or global_customer_checkout or (cutover_ready and pilot_account_id=actor) into strict block_old from private.finance_v2_checkout_release where singleton for share;
 if exists(select 1 from private.finance_v2_orders o where o.account_id=actor and o.status in ('reserved','fulfilled')) then
  raise exception 'finance_v2_legacy_initiation_blocked' using errcode='55000';
 end if;
 -- Trial and complimentary access are separately reviewed entitlements.
 -- Do not disable them globally merely because old paid checkout is retired.
 if mode not in ('trial','access') and coalesce(block_old,false) then
  raise exception 'finance_v2_legacy_checkout_retired' using errcode='55000';
 end if;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION private.finance_v2_pilot_allowed(p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce((select enabled and provider_ready and fulfillment_ready and cutover_ready and (global_customer_checkout or (pilot_account_id=p_actor and pilot_until>clock_timestamp())) and exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) from private.finance_v2_checkout_release where singleton),false)
$function$;
