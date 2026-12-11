-- DRAFT, dependent on finance-v2-checkout-abandonment-draft.sql.
-- Only fully refunded, never fulfilled abandoned orders may have their own hold resolved.
-- No provider refund creation; no changes to customer validity or other financial holds.
begin;
create table private.finance_v2_abandonment_resolutions(
 order_id uuid not null references private.finance_v2_checkout_abandonments(order_id),
 revision integer not null check(revision>0),
 evidence_token text not null check(evidence_token ~ '^[a-f0-9]{32}$'),
 reason text not null check(length(btrim(reason)) between 8 and 500),
 reviewed_by uuid not null,
 reviewed_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision)
);
alter table private.finance_v2_abandonment_resolutions enable row level security;
revoke all on private.finance_v2_abandonment_resolutions from public,anon,authenticated,service_role;

-- Canonical evidence token exists only for a verified full refund and no remaining
-- competing attempts, disputes, uncertain refund status, fulfillment or commission.
-- Refund_reported observations are permitted: the complete refund ledger resolves them.
create function private.finance_v2_abandonment_resolution_token(p_order uuid)
returns text language sql stable set search_path='' as $token$
 select md5(jsonb_build_array(o.id,o.account_id,o.project_id,c.provider_order_id,c.provider_payment_id,c.amount_minor,c.evidence_sha256,
  (select jsonb_agg(jsonb_build_array(r.refund_id,r.amount_minor,r.evidence_sha256) order by r.refund_id) from private.finance_v2_refunds r where r.order_id=o.id),
  (select coalesce(jsonb_agg(jsonb_build_array(v.reason,v.evidence_sha256) order by v.reason,v.evidence_sha256),'[]'::jsonb) from private.finance_v2_provider_review_observations v where v.order_id=o.id))::text)
 from private.finance_v2_checkout_abandonments a
 join private.finance_v2_orders o on o.id=a.order_id and o.account_id=a.account_id and o.project_id=a.project_id
 join private.finance_v2_captures c on c.order_id=o.id and c.provider_order_id=a.provider_order_id
 join private.finance_v2_provider_orders p on p.order_id=o.id and p.provider_order_id=c.provider_order_id and p.status='captured'
 where o.id=p_order and o.status='cancelled' and o.payment_mode='test' and c.amount_minor=o.amount_minor and c.currency=o.currency
 and c.amount_minor>0 and (select sum(r.amount_minor) from private.finance_v2_refunds r where r.order_id=o.id)=c.amount_minor
 and not exists(select 1 from private.finance_v2_refunds r where r.order_id=o.id and (r.provider_payment_id is distinct from c.provider_payment_id or r.currency is distinct from c.currency))
 and not exists(select 1 from private.finance_v2_settlements s where s.order_id=o.id)
 and not exists(select 1 from private.finance_v2_first_acquisitions f where f.order_id=o.id)
 and not exists(select 1 from private.finance_v2_pending_disputes d where d.order_id=o.id)
 and not exists(select 1 from private.finance_v2_dispute_events d where d.order_id=o.id)
 and not exists(select 1 from private.finance_v2_provider_review_observations v where v.order_id=o.id and v.reason is distinct from 'refund_reported')
$token$;
create function private.finance_v2_abandonment_resolved(p_order uuid)
returns boolean language sql stable set search_path='' as $resolved$
 select coalesce((select r.evidence_token=private.finance_v2_abandonment_resolution_token(p_order) from private.finance_v2_abandonment_resolutions r where r.order_id=p_order order by r.revision desc limit 1),false)
$resolved$;
revoke all on function private.finance_v2_abandonment_resolution_token(uuid),private.finance_v2_abandonment_resolved(uuid) from public,anon,authenticated,service_role;

create function public.finance_v2_owner_abandonment_resolution(p_order uuid,p_expected_revision integer,p_expected_token text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $decision$
declare actor uuid:=private.finance_v2_require_owner(); o private.finance_v2_orders%rowtype; token text; rev integer;
begin
 if p_expected_revision is null or p_expected_revision<0 or p_expected_token is null or p_expected_token !~ '^[a-f0-9]{32}$' or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_invalid_abandonment_resolution';end if;
 select * into strict o from private.finance_v2_orders where id=p_order and payment_mode='test';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 token:=private.finance_v2_abandonment_resolution_token(p_order);
 if token is null or token is distinct from p_expected_token then raise exception 'finance_v2_abandonment_evidence_changed' using errcode='40001';end if;
 select coalesce(max(revision),0) into rev from private.finance_v2_abandonment_resolutions where order_id=p_order;
 if rev<>p_expected_revision then raise exception 'finance_v2_abandonment_revision_changed' using errcode='40001';end if;
 insert into private.finance_v2_abandonment_resolutions(order_id,revision,evidence_token,reason,reviewed_by) values(p_order,rev+1,token,btrim(p_reason),actor);
 return jsonb_build_object('order_id',p_order,'revision',rev+1,'resolved',true,'account_hold',private.finance_v2_account_payment_review(o.account_id));
end $decision$;
revoke all on function public.finance_v2_owner_abandonment_resolution(uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_abandonment_resolution(uuid,integer,text,text) to authenticated;

create or replace function private.finance_v2_account_payment_review(p_account uuid)
returns boolean language sql stable set search_path='' as $function$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required and not private.finance_v2_abandonment_resolved(o.id))
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_provider_review_observations r on r.order_id=o.id where o.account_id=p_account and not private.finance_v2_abandonment_resolved(o.id))
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_pending_disputes r on r.order_id=o.id where o.account_id=p_account)
 or exists(select 1 from private.finance_v2_checkout_abandonments a join private.finance_v2_captures c on c.order_id=a.order_id where a.account_id=p_account and not private.finance_v2_abandonment_resolved(a.order_id))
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
   when status='cancelled' and capture_recorded_at is not null and private.finance_v2_abandonment_resolved(numbered.id) then 'refunded_abandoned'
   when status='cancelled' and capture_recorded_at is not null then 'late_payment_review'
   when status='cancelled' and exists(select 1 from private.finance_v2_checkout_abandonments a where a.order_id=numbered.id) then 'abandoned'
   when status='cancelled' then 'cancelled'
   when capture_recorded_at is not null then 'captured_pending'
   when provider_status in ('requesting','provider_unknown') then 'reconciliation_required'
   when provider_status='created' then 'payment_pending' else 'reserved' end,
  'starts_at',starts_at,'expires_at',expires_at,'capture_recorded_at',capture_recorded_at
 ) order by created_at desc,id desc) filter(where rn<=50),'[]'::jsonb),coalesce(bool_or(rn=51),false)
 into rows,more from numbered;
 return jsonb_build_object('currency','INR','mode','test','rows',rows,'has_more',more);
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
 'status',case when e.dispute_count>0 or e.pending_count>0 then 'dispute_review' when e.refund_count>0 or e.observation_count>0 or (c.order_id is not null and exists(select 1 from private.finance_v2_checkout_abandonments a where a.order_id=o.id)) then 'provider_review' when c.order_id is not null and s.order_id is null then 'captured_pending_publication' when p.status in ('requesting','provider_unknown') then 'provider_order_uncertain' when p.status='created' and o.status='reserved' then 'payment_pending' else 'not_in_review' end,
 'refund_count',e.refund_count,'refunded_minor',e.refunded_minor,'dispute_count',e.dispute_count,'pending_dispute_count',e.pending_count,'observation_count',e.observation_count,
 'evidence_fingerprint',md5(jsonb_build_array(o.status,p.status,p.provider_order_id,c.provider_payment_id,c.evidence_sha256,s.order_id,e.refund_ids,e.dispute_ids,e.pending_ids,e.observation_ids)::text),
 'latest_review',case when n.order_id is null then null else jsonb_build_object('revision',n.revision,'decision',n.decision,'reference',n.reference,'reason',n.reason,'reviewed_at',n.reviewed_at,'evidence_fingerprint',n.evidence_fingerprint) end,
 'payment_mode','test','hold_release_available',false,
 'abandonment_resolution',case when exists(select 1 from private.finance_v2_checkout_abandonments a where a.order_id=o.id) then jsonb_build_object(
 'resolved',private.finance_v2_abandonment_resolved(o.id),
 'revision',coalesce((select max(v.revision) from private.finance_v2_abandonment_resolutions v where v.order_id=o.id),0),
 'token',private.finance_v2_abandonment_resolution_token(o.id)
 ) else null end)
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
commit;
