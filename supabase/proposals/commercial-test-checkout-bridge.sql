-- Test-only base checkout bridge, installed after the earlier commercial proposals.
-- The switch starts OFF. Do not enable until the combined database, Edge and client
-- acceptance tests pass. Existing legacy checkout and verified capture recovery stay available.
create table private.commercial_test_checkout_release(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.commercial_test_checkout_release(singleton,enabled) values(true,false);
alter table private.commercial_test_checkout_release enable row level security;
revoke all on private.commercial_test_checkout_release from public,anon,authenticated,service_role;

create function public.commercial_test_submit_reservation(p_quote uuid,p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t jsonb; o private.site_test_payment_orders%rowtype; result_status text;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_quote is null or p_reservation is null then raise exception 'commercial_request_invalid' using errcode='22023'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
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
   'order_status',result_status,'provider_order_id',o.provider_order_id);
end $$;
revoke all on function public.commercial_test_submit_reservation(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_submit_reservation(uuid,uuid) to authenticated;

-- Backstop the shared service-role provider claim. Disabling the release prevents
-- new provider POSTs, but does not block evidence, attachment or fulfillment of
-- an already-claimed order.
create function private.commercial_test_guard_checkout_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.commercial_terms_id is null then return new; end if;
 if tg_op='INSERT' or (old.status='pending' and new.status='requesting') then
   perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
   if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_checkout_release before insert or update of status on private.site_test_payment_orders
 for each row execute function private.commercial_test_guard_checkout_release();
revoke all on function private.commercial_test_guard_checkout_release() from public,anon,authenticated,service_role;

-- Customer context for the gated commercial client. The old review RPC stays compatible.
create function public.commercial_test_my_checkout_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled)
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
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'reservation',r);
end $$;
revoke all on function public.commercial_test_my_checkout_state() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_checkout_state() to authenticated;
