-- Uninstalled candidate after commercial-test-upgrade-activation.sql.
-- Preserve existing API shape and pagination; add distinct commercial_upgrade lane.
-- Quoted/captured/recorded amounts are difference cash, not full target value.
-- Submission is not payment; captured evidence is not fulfillment.
create or replace function public.get_my_commercial_test_billing_history(
 p_project_id uuid default null,
 p_limit integer default 50,
 p_before_created_at timestamptz default null,
 p_before_order_id uuid default null,
 p_before_lane text default null
) returns table(
 project_id uuid, order_id uuid, source_lane text, order_kind text,
 plan_id text, quoted_amount_minor integer, captured_amount_minor integer,
 recorded_paid_amount_minor integer, currency text, duration_days integer,
 order_status text, payment_status text, price_reason text,
 receipt_reference text, provider_order_reference_masked text, provider_payment_reference_masked text,
 order_created_at timestamptz, provider_order_created_at timestamptz,
 first_verified_event_at timestamptz, fulfilled_at timestamptz,
 purchased_starts_at timestamptz, purchased_expires_at timestamptz,
 period_source text, is_current_billing_order boolean,
 refund_review_status text, capture_count integer
) language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 at_time timestamptz:=statement_timestamp();
 page_size int:=least(greatest(coalesce(p_limit,50),1),100);
begin
 if actor is null or not coalesce(private.is_active_account(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_project_id is not null and not exists(
   select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=actor
 ) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if (p_before_created_at is null)::int+(p_before_order_id is null)::int+(p_before_lane is null)::int not in (0,3)
   or (p_before_lane is not null and p_before_lane not in ('test_base','test_upgrade','legacy_publishing','commercial_upgrade')) then
   raise exception 'invalid_billing_history_cursor' using errcode='22023';
 end if;

 return query
 with orders as (
   select o.project_id,o.id,'test_base'::text lane,'publishing'::text kind,o.plan_id,
     o.amount_minor,o.currency,o.duration_days,o.status,o.receipt,o.provider_order_id,o.provider_payment_id,
     o.created_at,o.provider_order_created_at,o.paid_at,o.verification_status,o.webhook_status,
     o.commercial_terms_id,o.replaced_by,o.finalized_version_id
   from private.site_test_payment_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   union all
   select o.project_id,o.id,'test_upgrade','upgrade',o.target_plan_id,o.amount_due_minor::integer,'INR',
     o.target_duration_days,o.status,o.receipt,o.provider_order_id,o.provider_payment_id,
     o.created_at,null::timestamptz,o.paid_at,null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.site_test_payment_upgrade_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   union all
   select r.project_id,r.id,'commercial_upgrade','upgrade',
     case when r.target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end,
     r.amount_due_minor,'INR',r.target_days,
     case when a.reservation_id is not null then 'paid' when po.reservation_id is not null then 'created' else 'provider_unknown' end,
     r.id::text,po.provider_order_id,cp.provider_payment_id,
     i.recorded_at,po.recorded_at,a.activated_at,null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.commercial_test_upgrade_submission_intents i
   join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id
   join public.site_projects p on p.id=r.project_id and p.owner_user_id=actor
   left join private.commercial_test_upgrade_provider_orders po on po.reservation_id=r.id
   left join private.commercial_test_upgrade_captures cp on cp.reservation_id=r.id
   left join private.commercial_test_upgrade_activations a on a.reservation_id=r.id
   where r.account_id=actor and (p_project_id is null or r.project_id=p_project_id)
   union all
   select o.project_id,o.id,'legacy_publishing','publishing',o.plan_id,o.amount_minor,o.currency,o.duration_days,
     o.status,o.receipt,o.provider_order_id,o.provider_payment_id,o.created_at,o.provider_order_created_at,o.paid_at,
     null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.site_publishing_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   -- Suppress only an exact historical mirror, not conflicting financial facts.
   and not exists(select 1 from private.site_test_payment_orders x
      where x.owner_user_id=actor and x.project_id=o.project_id and x.commercial_terms_id is null
       and (x.id=o.id or (x.provider_order_id is not null and x.provider_order_id=o.provider_order_id))
       and x.provider_order_id is not distinct from o.provider_order_id
       and x.provider_payment_id is not distinct from o.provider_payment_id
       and x.plan_id=o.plan_id and x.amount_minor=o.amount_minor and x.currency=o.currency
       and x.duration_days=o.duration_days and x.status=o.status and x.paid_at is not distinct from o.paid_at)
 ), page as (
   select x.* from orders x
   where p_before_created_at is null or
    (x.created_at,x.id,x.lane)<(p_before_created_at,p_before_order_id,p_before_lane)
   order by x.created_at desc,x.id desc,x.lane desc limit page_size
 ), facts as (
   select x.*,t.price_reason as frozen_reason,
     coalesce(s.starts_at,us.starts_at) as frozen_start,coalesce(s.expires_at,us.expires_at) as frozen_end,
     coalesce(x.lane='commercial_upgrade' and ua.reservation_id=x.id and ua.activated_at=x.paid_at
       and us.reservation_id=x.id and us.project_id=x.project_id and us.account_id=actor
       and us.captured_minor=x.amount_minor and us.currency=x.currency and us.target_days=x.duration_days
       and us.provider_order_id=x.provider_order_id and us.provider_payment_id=x.provider_payment_id
       and us.expires_at=us.starts_at+make_interval(hours=>x.duration_days*24),false) as upgrade_match,
     (x.lane='test_base' and x.commercial_terms_id=x.id and t.order_id=x.id
        and t.account_id=actor and t.project_id=x.project_id and t.payment_mode='test'
        and t.plan_id=x.plan_id and t.amount_minor=x.amount_minor and t.currency=x.currency
        and t.duration_days=x.duration_days) as commercial_terms_match,
     (s.order_id=x.id and s.provider_order_id=x.provider_order_id
       and s.provider_payment_id=x.provider_payment_id and s.paid_at=x.paid_at
       and s.version_id=x.finalized_version_id and s.duration_days=x.duration_days
       and s.expires_at=s.starts_at+make_interval(hours=>x.duration_days*24)) as settlement_match,
     ev.n as captures,ev.event_at,ev.processed_match,ev.payment_ref,ev.review_status,
     b.billing_period_start as current_start,b.billing_period_end as current_end,
     coalesce(b.razorpay_order_id=x.provider_order_id and b.razorpay_payment_id=x.provider_payment_id
       and b.billing_plan_id=x.plan_id and b.currency=x.currency
       and b.last_payment_at=case when x.lane='commercial_upgrade' then us.starts_at else x.paid_at end
       and x.status='paid' and x.paid_at is not null
       and (x.lane='test_upgrade' or (x.lane='commercial_upgrade' and b.amount_minor=us.target_amount_minor) or (x.lane<>'commercial_upgrade' and b.amount_minor=x.amount_minor)),false) as current_order,
     case when b.project_id is null then false else private.test_billing_has_verified_capture(b.project_id,b.owner_user_id,at_time) end as current_test_proof
   from page x
   left join private.commercial_test_order_terms t on x.lane='test_base' and t.order_id=x.commercial_terms_id
   left join private.commercial_test_settlements s on x.lane='test_base' and s.order_id=t.order_id
   left join private.commercial_test_upgrade_settlements us on x.lane='commercial_upgrade' and us.reservation_id=x.id
   left join private.commercial_test_upgrade_activations ua on x.lane='commercial_upgrade' and ua.reservation_id=x.id
   left join public.site_billing_accounts b on b.project_id=x.project_id and b.owner_user_id=actor
   left join lateral (
      select count(distinct e.payment_id)::int as n,min(e.event_at) as event_at,
       coalesce(bool_or(e.payment_id=x.provider_payment_id and e.processed_at is not null and e.processed_at<=at_time and e.state='processed'),false) as processed_match,
       case when count(distinct e.payment_id)=1 then min(e.payment_id) end as payment_ref,
       case when coalesce(bool_or(k.status in ('new','in_progress')),false) then 'open'
            when coalesce(bool_or(k.status in ('resolved','closed')),false) then 'closed'
            else null end as review_status
      from (
         select e.provider_payment_id as payment_id,e.event_created_at as event_at,e.processed_at,e.processing_status as state
          from private.site_test_payment_webhook_events e
          where x.lane='test_base' and e.order_id=x.id
            and e.received_at<=at_time and e.event_created_at<=at_time
            and e.verification_source in ('webhook','checkout_api','reconciliation_api')
            and e.processing_status in ('received','processed')
         union all
         select e.provider_payment_id,e.event_created_at,e.processed_at,e.processing_status
          from private.site_test_payment_upgrade_webhook_events e
          where x.lane='test_upgrade' and e.upgrade_order_id=x.id
            and e.created_at<=at_time and e.event_created_at<=at_time
            and e.verification_source in ('webhook','checkout_api','reconciliation_api')
            and e.processing_status in ('received','processed')
         union all
         select cp.provider_payment_id,cp.verified_at,ua.activated_at,
            case when ua.reservation_id is not null then 'processed' else 'received' end
          from private.commercial_test_upgrade_captures cp
          join private.commercial_test_upgrade_provider_orders po on po.reservation_id=cp.reservation_id
          left join private.commercial_test_upgrade_activations ua on ua.reservation_id=cp.reservation_id
          where x.lane='commercial_upgrade' and cp.reservation_id=x.id and cp.verified_at<=at_time
            and cp.amount_minor=x.amount_minor and po.amount_minor=x.amount_minor
            and cp.currency=x.currency and po.currency=x.currency and po.provider_order_id=x.provider_order_id
            and cp.provider_payment_id=x.provider_payment_id
      ) e left join private.site_customer_support_tickets k
          on k.test_refund_payment_id=e.payment_id and k.owner_user_id=actor and k.project_id=x.project_id
   ) ev on true
 ), verified as (
   select f.*,
    coalesce(f.lane in ('test_base','test_upgrade','commercial_upgrade') and f.status='paid'
      and f.paid_at<=at_time and f.captures=1 and f.processed_match
      and f.provider_order_id is not null and f.provider_payment_id is not null and f.currency='INR'
      and (f.lane='test_upgrade' or (f.lane='commercial_upgrade' and f.upgrade_match) or (f.lane='test_base' and f.verification_status='verified' and f.webhook_status='processed'))
      and f.replaced_by is null
      and (f.commercial_terms_id is null or (f.commercial_terms_match and f.settlement_match)),false) as verified_paid
   from facts f
 )
 select v.project_id,v.id,v.lane,v.kind,v.plan_id,v.amount_minor,
   case when v.captures=1 and v.currency='INR'
     and (v.commercial_terms_id is null or v.commercial_terms_match) then v.amount_minor end,
   case when v.verified_paid or (v.lane='legacy_publishing' and v.status='paid' and v.paid_at<=at_time
      and v.provider_order_id is not null and v.provider_payment_id is not null) then v.amount_minor end,
   v.currency,v.duration_days,v.status,
   case
    when v.captures>1 or (v.commercial_terms_id is not null and not coalesce(v.commercial_terms_match,false)) then 'payment_review'
    when v.review_status is not null or (v.replaced_by is not null and v.captures>0) then 'refund_review'
    when v.verified_paid then 'paid'
    when v.captures=1 then 'captured_pending_fulfillment'
    when v.lane='legacy_publishing' and v.status='paid' and v.paid_at<=at_time
      and v.provider_order_id is not null and v.provider_payment_id is not null then 'historical_recorded_paid'
    when v.status='paid' then 'checking_payment'
    when v.status='failed' then 'failed'
    when v.status in ('requesting','provider_unknown') then 'checking_payment'
    when v.status='created' then 'awaiting_payment'
    else 'preparing'
   end,
   case when v.lane='commercial_upgrade' then 'upgrade' when v.commercial_terms_match then v.frozen_reason end,
   case when length(v.receipt)>12 then left(v.receipt,8)||'…'||right(v.receipt,4) else '…' end,
   case when v.provider_order_id is null then null when length(v.provider_order_id)>11 then left(v.provider_order_id,7)||'…'||right(v.provider_order_id,4) else '…' end,
   case when coalesce(v.provider_payment_id,v.payment_ref) is null then null
     when length(coalesce(v.provider_payment_id,v.payment_ref))>10 then
       left(coalesce(v.provider_payment_id,v.payment_ref),6)||'…'||right(coalesce(v.provider_payment_id,v.payment_ref),4)
     else '…' end,
   v.created_at,v.provider_order_created_at,v.event_at,
   case when v.verified_paid then v.paid_at end,
   case when v.verified_paid and (v.upgrade_match or (v.commercial_terms_match and v.settlement_match)) then v.frozen_start
        when v.verified_paid and v.current_order and v.current_test_proof then v.current_start end,
   case when v.verified_paid and (v.upgrade_match or (v.commercial_terms_match and v.settlement_match)) then v.frozen_end
        when v.verified_paid and v.current_order and v.current_test_proof then v.current_end end,
   case when v.verified_paid and (v.upgrade_match or (v.commercial_terms_match and v.settlement_match)) then 'frozen_settlement'
        when v.verified_paid and v.current_order and v.current_test_proof then 'verified_current_billing'
        else 'unavailable' end,
   v.current_order and v.current_test_proof and v.verified_paid,
   v.review_status,v.captures
 from verified v
 order by v.created_at desc,v.id desc,v.lane desc;
end $$;
revoke all on function public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text) to authenticated;
