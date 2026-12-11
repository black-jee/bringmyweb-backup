begin;
lock table private.finance_v2_checkout_abandonments in access exclusive mode;
do $guard$ begin if exists(select 1 from private.finance_v2_checkout_abandonments) then raise exception 'finance_v2_abandonment_history_must_be_retained';end if;end $guard$;
CREATE OR REPLACE FUNCTION private.finance_v2_account_payment_review(p_account uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_provider_review_observations r on r.order_id=o.id where o.account_id=p_account)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_pending_disputes r on r.order_id=o.id where o.account_id=p_account)
$function$;
CREATE OR REPLACE FUNCTION public.finance_v2_my_history(p_project uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); rows jsonb; more boolean;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_project is not null and not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=actor) then raise exception 'finance_v2_project_not_owned' using errcode='42501';end if;
 with recent as (
  select o.*,p.status provider_status,c.recorded_at capture_recorded_at,s.starts_at,s.expires_at,s.fulfilled_at
  from private.finance_v2_orders o
  left join private.finance_v2_provider_orders p on p.order_id=o.id
  left join private.finance_v2_captures c on c.order_id=o.id
  left join private.finance_v2_settlements s on s.order_id=o.id
  where o.account_id=actor and (p_project is null or o.project_id=p_project)
  order by o.created_at desc,o.id desc limit 51
 ), numbered as (select *,row_number() over(order by created_at desc,id desc) rn from recent)
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',id,'project_id',project_id,'label',plan_label,'days',duration_days,
  'amount_minor',amount_minor,'currency',currency,'payment_mode',payment_mode,'created_at',created_at,
  'status',case when status='fulfilled' and fulfilled_at is not null then 'fulfilled'
   when status='cancelled' then 'cancelled'
   when capture_recorded_at is not null then 'captured_pending'
   when provider_status in ('requesting','provider_unknown') then 'reconciliation_required'
   when provider_status='created' then 'payment_pending' else 'reserved' end,
  'starts_at',starts_at,'expires_at',expires_at,'capture_recorded_at',capture_recorded_at
 ) order by created_at desc,id desc) filter(where rn<=50),'[]'::jsonb),coalesce(bool_or(rn=51),false)
 into rows,more from numbered;
 return jsonb_build_object('currency','INR','mode','test','rows',rows,'has_more',more);
end $function$;
CREATE OR REPLACE FUNCTION public.finance_v2_record_capture(p_order uuid, p_provider text, p_payment text, p_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s private.finance_v2_provider_orders%rowtype; o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; affiliate_review boolean:=false;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into s from private.finance_v2_provider_orders where order_id=p_order for update;
 if not found or s.status not in ('created','captured') then raise exception 'finance_v2_provider_not_attached' using errcode='55000';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 if p_provider is distinct from s.provider_order_id or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_amount is distinct from o.amount_minor or p_currency is distinct from o.currency or p_created is null or not isfinite(p_created) or p_created<s.claimed_at-interval '5 minutes' or p_created>clock_timestamp()+interval '5 minutes' or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'finance_v2_capture_mismatch' using errcode='23514';end if;
 select * into c from private.finance_v2_captures where order_id=p_order;
 if found then
  if (c.provider_order_id,c.provider_payment_id,c.amount_minor,c.currency,c.provider_created_at,c.evidence_sha256) is distinct from (p_provider,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_capture_conflict' using errcode='23505';end if;
  begin perform private.finance_v2_record_first_acquisition(o.id);exception when others then affiliate_review:=true;end;
  return jsonb_build_object('recorded',true,'duplicate',true,'publication_pending',true,'affiliate_review_required',affiliate_review);
 end if;
 if exists(select 1 from private.site_test_payment_orders l where l.provider_order_id=p_provider or l.provider_payment_id=p_payment)
 or exists(select 1 from private.site_test_payment_upgrade_orders l where l.provider_order_id=p_provider or l.provider_payment_id=p_payment)
 or exists(select 1 from private.site_publishing_orders l where l.provider_order_id=p_provider or l.provider_payment_id=p_payment)
 then raise exception 'finance_v2_legacy_capture_collision' using errcode='23505';end if;
 insert into private.finance_v2_captures(order_id,provider_order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values(p_order,p_provider,p_payment,p_amount,p_currency,p_created,p_hash);
 update private.finance_v2_provider_orders set status='captured' where order_id=p_order;
 begin perform private.finance_v2_record_first_acquisition(o.id);exception when others then affiliate_review:=true;end;
 return jsonb_build_object('recorded',true,'duplicate',false,'publication_pending',true,'affiliate_review_required',affiliate_review);
end $function$;
CREATE OR REPLACE FUNCTION private.finance_v2_review_case(p_order uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('order_id',o.id,'account_id',o.account_id,'project_id',o.project_id,'package_id',o.package_id,'plan_label',o.plan_label,'amount_minor',o.amount_minor,'created_at',o.created_at,'order_status',o.status,'provider_status',p.status,'provider_order_id',p.provider_order_id,'provider_payment_id',c.provider_payment_id,
 'captured_minor',c.amount_minor,'settled',s.order_id is not null,
 'account_hold',private.finance_v2_account_payment_review(o.account_id),
 'status',case when e.dispute_count>0 or e.pending_count>0 then 'dispute_review' when e.refund_count>0 or e.observation_count>0 then 'provider_review' when c.order_id is not null and s.order_id is null then 'captured_pending_publication' when p.status in ('requesting','provider_unknown') then 'provider_order_uncertain' when p.status='created' and o.status='reserved' then 'payment_pending' else 'not_in_review' end,
 'refund_count',e.refund_count,'refunded_minor',e.refunded_minor,'dispute_count',e.dispute_count,'pending_dispute_count',e.pending_count,'observation_count',e.observation_count,
 'evidence_fingerprint',md5(jsonb_build_array(o.status,p.status,p.provider_order_id,c.provider_payment_id,c.evidence_sha256,s.order_id,e.refund_ids,e.dispute_ids,e.pending_ids,e.observation_ids)::text),
 'latest_review',case when n.order_id is null then null else jsonb_build_object('revision',n.revision,'decision',n.decision,'reference',n.reference,'reason',n.reason,'reviewed_at',n.reviewed_at,'evidence_fingerprint',n.evidence_fingerprint) end,
 'payment_mode','test','hold_release_available',false)
 from private.finance_v2_orders o
 left join private.finance_v2_provider_orders p on p.order_id=o.id
 left join private.finance_v2_captures c on c.order_id=o.id
 left join private.finance_v2_settlements s on s.order_id=o.id
 left join lateral(select * from private.finance_v2_owner_review_notes x where x.order_id=o.id order by revision desc limit 1)n on true
 cross join lateral(select
 (select count(*) from private.finance_v2_refunds x where x.order_id=o.id) refund_count,
 (select coalesce(sum(x.amount_minor),0) from private.finance_v2_refunds x where x.order_id=o.id) refunded_minor,
 (select coalesce(jsonb_agg(x.refund_id order by x.refund_id),'[]'::jsonb) from private.finance_v2_refunds x where x.order_id=o.id) refund_ids,
 (select count(*) from private.finance_v2_dispute_events x where x.order_id=o.id) dispute_count,
 (select coalesce(jsonb_agg(x.event_id order by x.event_id),'[]'::jsonb) from private.finance_v2_dispute_events x where x.order_id=o.id) dispute_ids,
 (select count(*) from private.finance_v2_pending_disputes x where x.order_id=o.id) pending_count,
 (select coalesce(jsonb_agg(x.event_id order by x.event_id),'[]'::jsonb) from private.finance_v2_pending_disputes x where x.order_id=o.id) pending_ids,
 (select count(*) from private.finance_v2_provider_review_observations x where x.order_id=o.id) observation_count,
 (select coalesce(jsonb_agg(jsonb_build_array(x.reason,x.evidence_sha256) order by x.reason,x.evidence_sha256),'[]'::jsonb) from private.finance_v2_provider_review_observations x where x.order_id=o.id) observation_ids)e
 where o.id=p_order and o.payment_mode='test';
$function$;
drop function public.finance_v2_service_abandon_checkout(uuid,uuid,text,timestamptz,text);
drop table private.finance_v2_checkout_abandonments;
commit;
