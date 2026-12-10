-- Testing001-only closed-by-default, expiring single-account pilot.
-- No Production rollout, no general checkout activation.
do $$begin
 if exists(select 1 from private.commercial_test_checkout_release where enabled) then raise exception 'pilot_requires_closed_global_release';end if;
 if md5(pg_get_functiondef('private.commercial_test_guard_checkout_release()'::regprocedure)) is distinct from '0628027b9c7b442130bb3f495193a295' then raise exception 'pilot_baseline_changed_commercial_test_guard_checkout_release';end if;
 if md5(pg_get_functiondef('public.commercial_test_my_checkout_state()'::regprocedure)) is distinct from '866c28ecd20ab03390ac83b48579e280' then raise exception 'pilot_baseline_changed_commercial_test_my_checkout_state';end if;
 if md5(pg_get_functiondef('public.commercial_test_submit_reservation(uuid,uuid)'::regprocedure)) is distinct from '095b4c69456ab6d28c167ffa94fc01bb' then raise exception 'pilot_baseline_changed_commercial_test_submit_reservation';end if;
 if md5(pg_get_functiondef('public.commercial_test_template_catalogue(text)'::regprocedure)) is distinct from '6626e417f5704815ba567385e447cbec' then raise exception 'pilot_baseline_changed_commercial_test_template_catalogue';end if;
end $$;
alter table private.commercial_test_checkout_release
 add column pilot_account_id uuid,
 add column pilot_until timestamptz,
 add constraint commercial_checkout_pilot_pair check ((pilot_account_id is null)=(pilot_until is null));
CREATE OR REPLACE FUNCTION private.commercial_test_guard_checkout_release()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.commercial_terms_id is null then return new; end if;
 if tg_op='INSERT' or (old.status='pending' and new.status='requesting') then
   perform 1 from private.commercial_test_checkout_release where singleton and (enabled or (pilot_account_id=new.owner_user_id and pilot_until>clock_timestamp())) for share;
   if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 end if;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_my_checkout_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and (enabled or (pilot_account_id=actor and pilot_until>clock_timestamp())))
   and exists(select 1 from private.site_test_payment_lane_settings where singleton and enabled)
   and coalesce(private.site_preview_publishing_release_ready(),false)
   and coalesce(private.site_studio_schema_installation_ready(),false) into enabled_now;
 r:=public.commercial_test_my_reservation();
 if r is not null then
   select * into strict q from private.commercial_test_quotes x where x.id=(r->>'quote_id')::uuid and x.account_id=actor;
   if not exists(select 1 from public.site_projects p where p.id=q.project_id and p.owner_user_id=actor) then
     raise exception 'commercial_reservation_site_unavailable' using errcode='42501';
   end if;
   r:=r||jsonb_build_object('project_id',q.project_id,'draft_id',q.draft_id,'currency','INR',
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason,'flex_daily_minor',q.flex_daily_minor,'exception_discount_bps',q.exception_discount_bps);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'flex_enabled',enabled_now and exists(select 1 from private.commercial_test_flex_release where singleton and enabled),'exception_enabled',enabled_now and exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled),'monthly_enabled',enabled_now and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled),'reservation',r);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_submit_reservation(p_quote uuid, p_reservation uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); t jsonb; o private.site_test_payment_orders%rowtype; result_status text;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_quote is null or p_reservation is null then raise exception 'commercial_request_invalid' using errcode='22023'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.commercial_test_checkout_release where singleton and (enabled or (pilot_account_id=actor and pilot_until>clock_timestamp())) for share;
 if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 -- Existing conversion checks the quote/reservation relationship, current ownership,
 -- legal and release gates, frozen server price, and exact project/draft identity.
 t:=private.commercial_test_accept_reservation(p_reservation,p_quote);
 select * into strict o from private.site_test_payment_orders x
 where x.id=(t->>'order_id')::uuid and x.commercial_terms_id=x.id and x.owner_user_id=actor and x.project_id=(t->>'project_id')::uuid;
 if not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=actor) then
   raise exception 'site_operation_not_authorized' using errcode='42501';
 end if;
 result_status:=o.status;
 -- A durable capture must be recovered, never treated as an invitation to pay again.
 if o.status<>'paid' and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
    and e.verification_source in ('webhook','checkout_api','reconciliation_api')
    and e.processing_status in ('received','processed')) then
   result_status:='captured_pending_fulfillment';
 end if;
 return jsonb_build_object('order_id',o.id,'quote_id',p_quote,'reservation_id',p_reservation,
   'project_id',o.project_id,'plan_id',o.plan_id,'amount_minor',o.amount_minor,'currency',o.currency,
   'duration_days',o.duration_days,'receipt',o.receipt,'payment_mode','test',
   'exception_discount_bps',(t->>'exception_discount_bps')::int,'renewal_minor',(t->>'renewal_minor')::int,'price_reason',t->>'price_reason','flex_daily_minor',(t->>'flex_daily_minor')::int,'order_status',result_status,'provider_order_id',o.provider_order_id);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_template_catalogue(p_package text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare prices jsonb; monthly jsonb; flex jsonb; checkout_enabled boolean;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and (enabled or (pilot_account_id=auth.uid() and pilot_until>clock_timestamp()))) into checkout_enabled;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'regular_minor',b.amount_minor,'campaign',case when m.campaign_base_revision is not null then jsonb_build_object('title',m.campaign_title,'ends_at',m.campaign_ends_at) end,'review_only',true,'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled))
 into monthly from private.commercial_test_monthly_catalogue m join private.commercial_test_monthly_catalogue b on b.package_id=m.package_id and b.revision=coalesce(m.campaign_base_revision,m.revision) where m.package_id=p_package and m.revision=private.commercial_test_short_effective_revision(p_package,'monthly');
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'regular_minor',b.daily_minor,'campaign',case when f.campaign_base_revision is not null then jsonb_build_object('title',f.campaign_title,'ends_at',f.campaign_ends_at) end,'max_days',30,'review_only',true,
 'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_flex_release where singleton and enabled)) into flex from private.commercial_test_flex_prices f join private.commercial_test_flex_prices b on b.package_id=f.package_id and b.revision=coalesce(f.campaign_base_revision,f.revision) where f.package_id=p_package and f.revision=private.commercial_test_short_effective_revision(p_package,'flex');
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'payment_enabled',checkout_enabled,'prices',prices,'monthly',monthly,'flex',flex);
end $function$;
-- Preserve existing function ACLs; no new API grants.
do $$begin
 if has_table_privilege('authenticated','private.commercial_test_checkout_release','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('anon','private.commercial_test_checkout_release','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('service_role','private.commercial_test_checkout_release','SELECT,INSERT,UPDATE,DELETE') then raise exception 'pilot_gate_acl';end if;
end $$;
