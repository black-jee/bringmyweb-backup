-- Test-only global checkout switch. Operational readiness remains separate.
do $$begin
 if md5(pg_get_functiondef('public.finance_v2_owner_release_status()'::regprocedure)) is distinct from 'a93b9b464ea4bf82a00d848b84b36b6d' then raise exception 'finance_v2_release_baseline_changed';end if;
end $$;
alter table private.finance_v2_checkout_release add column owner_switch_revision integer not null default 0 check(owner_switch_revision>=0);
create table private.finance_v2_checkout_switch_events(
 revision integer primary key check(revision>0), actor uuid not null,
 enabled boolean not null, reason text not null check(length(reason) between 8 and 500),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.finance_v2_checkout_switch_events enable row level security;
revoke all on private.finance_v2_checkout_switch_events from public,anon,authenticated,service_role;
create trigger finance_v2_checkout_switch_events_immutable before update or delete on private.finance_v2_checkout_switch_events for each row execute function private.finance_v2_legacy_append_only();
create function private.finance_v2_set_global_checkout(p_actor uuid,p_expected_revision integer,p_enabled boolean,p_reason text) returns jsonb
language plpgsql set search_path='' as $$
declare r private.finance_v2_checkout_release%rowtype; why text:=btrim(p_reason);
begin
 if p_actor is null or not exists(select 1 from public.profiles p join auth.users u on u.id=p.id where p.id=p_actor and p.platform_role='owner' and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_expected_revision is null or p_expected_revision<0 or p_enabled is null or why is null or length(why) not between 8 and 500 then raise exception 'finance_v2_switch_invalid' using errcode='22023';end if;
 select * into strict r from private.finance_v2_checkout_release where singleton for update;
 if r.owner_switch_revision<>p_expected_revision then raise exception 'finance_v2_switch_revision_conflict' using errcode='40001';end if;
 -- A connectivity probe is not proof of fulfillment, financial security or cutover.
 -- Owner can open only a previously certified and staged global Test lane.
 if p_enabled and (not r.global_customer_checkout or not r.provider_ready or not r.fulfillment_ready or not r.cutover_ready or not r.legacy_new_orders_retired or r.pilot_account_id is not null or not exists(select 1 from private.finance_v2_plans p cross join lateral(select v.enabled from private.finance_v2_plan_revisions v where v.plan_id=p.id order by revision desc limit 1) v where v.enabled)) then raise exception 'finance_v2_global_release_not_ready' using errcode='55000';end if;
 if r.enabled is distinct from p_enabled then
  update private.finance_v2_checkout_release set enabled=p_enabled,owner_switch_revision=r.owner_switch_revision+1 where singleton returning * into r;
  insert into private.finance_v2_checkout_switch_events(revision,actor,enabled,reason) values(r.owner_switch_revision,p_actor,p_enabled,why);
 end if;
 return jsonb_build_object('target','Testing001','enabled',r.enabled,'revision',r.owner_switch_revision,'global_customer_checkout',r.global_customer_checkout);
end $$;
revoke all on function private.finance_v2_set_global_checkout(uuid,integer,boolean,text) from public,anon,authenticated,service_role;
create function public.finance_v2_owner_stop_checkout(p_expected_revision integer,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner();
begin
 return private.finance_v2_set_global_checkout(actor,p_expected_revision,false,p_reason);
end $$;
revoke all on function public.finance_v2_owner_stop_checkout(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_stop_checkout(integer,text) to authenticated;
create function public.finance_v2_service_enable_global_checkout(p_actor uuid,p_expected_revision integer,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 return private.finance_v2_set_global_checkout(p_actor,p_expected_revision,true,p_reason);
end $$;
revoke all on function public.finance_v2_service_enable_global_checkout(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_service_enable_global_checkout(uuid,integer,text) to service_role;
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
 'release_revision',r.owner_switch_revision,'global_switch_installed',true,'global_customer_checkout',r.global_customer_checkout,'legacy_renewal_ready',r.legacy_renewal_ready,
 'pilot_selected',r.pilot_account_id is not null,'pilot_until',r.pilot_until,
 'legacy_new_orders_retired',r.legacy_new_orders_retired,
 'personal_offers',to_regprocedure('public.finance_v2_owner_offer_recipient(text)') is not null,
 'personal_rates',to_regprocedure('public.finance_v2_owner_affiliate_rates(integer,integer)') is not null,
 'commission_cost_review',to_regprocedure('public.finance_v2_owner_commission_review_queue(integer,integer)') is not null,
 'test_payout_simulation',to_regprocedure('public.finance_v2_owner_test_payout_queue(integer,integer)') is not null and to_regprocedure('public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text)') is not null,
 'financial_review_centre',to_regprocedure('public.finance_v2_owner_review_queue(integer,integer)') is not null and to_regprocedure('public.finance_v2_owner_record_review_note(uuid,integer,text,text,text,text)') is not null,
 'payouts_ready',false);
end $function$;
