-- Review-only Test Mode candidate, after upgrade activation, refund and dispute proposals.
-- This is a funding-segment inventory, NOT an authorization decision or a billing writer.
-- Never use aggregate coverage_starts_at as the paid interval of a single renewal.
begin;
create view private.commercial_test_entitlement_reconciliation_segments with (security_invoker=true) as
 select 'ordinary'::text as lane,s.order_id as purchase_id,o.owner_user_id as account_id,o.project_id,
 s.provider_payment_id,s.starts_at,s.expires_at,t.amount_minor as captured_minor,
 coalesce(f.refunded_minor,0)::bigint as refunded_minor,
 coalesce(f.refund_count,0)::bigint as refund_count,
 exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=s.order_id) as dispute_review,
 c.reservation_id as replaced_by_upgrade,
 0::bigint as source_refunded_minor,
 false as source_dispute_review,
 case when c.reservation_id is not null then 'replaced_by_upgrade'
 when coalesce(f.refunded_minor,0)>t.amount_minor then 'evidence_conflict'
 when exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=s.order_id) then 'dispute_review'
 when f.refunded_minor=t.amount_minor then 'fully_refunded_review'
 when coalesce(f.refunded_minor,0)>0 then 'partial_refund_review'
 else 'independent_paid_segment' end as review_status
 from private.commercial_test_settlements s
 join private.commercial_test_order_terms t on t.order_id=s.order_id and t.payment_mode='test'
 join private.site_test_payment_orders o on o.id=s.order_id and o.commercial_terms_id=o.id
 and o.provider_payment_id=s.provider_payment_id and o.provider_order_id=s.provider_order_id and o.paid_at=s.paid_at
 and o.amount_minor=t.amount_minor and o.currency=t.currency and o.status='paid' and o.verification_status='verified'
 left join lateral (
  select u.reservation_id from private.commercial_test_upgrade_credit_consumptions u
  join private.commercial_test_upgrade_activations a on a.reservation_id=u.reservation_id where u.source_order_id=s.order_id
 ) c on true
 left join lateral (select sum(amount_minor) refunded_minor,count(*) refund_count from private.commercial_test_verified_refunds f where f.order_id=s.order_id) f on true
 union all
 select 'upgrade',s.reservation_id,s.account_id,s.project_id,s.provider_payment_id,s.starts_at,s.expires_at,s.captured_minor,
 coalesce(f.refunded_minor,0)::bigint,coalesce(f.refund_count,0)::bigint,
 exists(select 1 from private.commercial_test_dispute_events d where d.lane='upgrade' and d.purchase_id=s.reservation_id),
 null::uuid,coalesce(src.refunded_minor,0)::bigint,coalesce(src.dispute_review,false),
 case when coalesce(f.refunded_minor,0)>s.captured_minor then 'evidence_conflict'
 when coalesce(src.dispute_review,false) or exists(select 1 from private.commercial_test_dispute_events d where d.lane='upgrade' and d.purchase_id=s.reservation_id) then 'dispute_review'
 when coalesce(src.refunded_minor,0)>0 then 'consumed_source_refund_review'
 when f.refunded_minor=s.captured_minor then 'upgrade_capture_fully_refunded_review'
 when coalesce(f.refunded_minor,0)>0 then 'partial_refund_review'
 else 'independent_paid_segment' end
 from private.commercial_test_upgrade_settlements s
 join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
 join private.commercial_test_upgrade_captures cp on cp.reservation_id=s.reservation_id and cp.provider_payment_id=s.provider_payment_id and cp.amount_minor=s.captured_minor and cp.currency=s.currency
 join private.commercial_test_upgrade_provider_orders po on po.reservation_id=s.reservation_id and po.provider_order_id=s.provider_order_id and po.amount_minor=s.captured_minor and po.currency=s.currency
 left join lateral (select sum(amount_minor) refunded_minor,count(*) refund_count from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=s.reservation_id) f on true
 left join lateral (
 select sum(coalesce((select sum(f.amount_minor) from private.commercial_test_verified_refunds f where f.order_id=c.source_order_id),0)) refunded_minor,
 bool_or(exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=c.source_order_id)) dispute_review
 from private.commercial_test_upgrade_credit_consumptions c where c.reservation_id=s.reservation_id
 ) src on true;
revoke all on private.commercial_test_entitlement_reconciliation_segments from public,anon,authenticated,service_role;

-- Private consistent project snapshot under the same transaction locks as
-- ordinary renewal, upgrade activation, refund and dispute writers.
-- Independent intervals remain separate: do not close gaps by using min/max.
-- Complimentary and trial access are outside this paid-segment inventory and
-- are never revoked by it. Review outcomes do not mutate publication or billing.
create function private.commercial_test_entitlement_reconciliation_snapshot(p_account uuid,p_project uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare facts jsonb; evidence jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_account is null or p_project is null then raise exception 'entitlement_reconciliation_identity_required';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_account) then raise exception 'entitlement_reconciliation_not_owned';end if;
 select coalesce(jsonb_agg(to_jsonb(s) order by s.starts_at,s.lane,s.purchase_id),'[]'::jsonb) into facts
 from private.commercial_test_entitlement_reconciliation_segments s where s.account_id=p_account and s.project_id=p_project;
 -- Bind every observed event, including late evidence that leaves aggregate
 -- totals or review status unchanged. Include unactivated upgrade captures.
 select jsonb_build_object(
 'ordinary_refunds',coalesce((select jsonb_agg(to_jsonb(f) order by f.refund_id)
 from private.commercial_test_verified_refunds f join private.site_test_payment_orders o on o.id=f.order_id
 where o.owner_user_id=p_account and o.project_id=p_project),'[]'::jsonb),
 'upgrade_refunds',coalesce((select jsonb_agg(to_jsonb(f) order by f.refund_id)
 from private.commercial_test_upgrade_verified_refunds f join private.commercial_test_upgrade_reservations r on r.id=f.reservation_id
 where r.account_id=p_account and r.project_id=p_project),'[]'::jsonb),
 'disputes',coalesce((select jsonb_agg(to_jsonb(d) order by d.event_id)
 from private.commercial_test_dispute_events d where d.account_id=p_account and d.project_id=p_project),'[]'::jsonb)
 ) into evidence;
 return jsonb_build_object('account_id',p_account,'project_id',p_project,'review_only',true,
 'authorization_changed',false,'paid_segments',facts,'financial_evidence',evidence);
end $$;
revoke all on function private.commercial_test_entitlement_reconciliation_snapshot(uuid,uuid) from public,anon,authenticated,service_role;

-- Append-only review acknowledgement. No API role or billing writer can
-- use this record to authorize a publishing change. A later decision must
-- obtain a fresh snapshot; stale review input cannot be recorded as current.
create table private.commercial_test_entitlement_review_records(
 request_id uuid primary key,
 account_id uuid not null, project_id uuid not null,
 disposition text not null check(disposition in ('preserve_access_pending_review','escalate_financial_review')),
 reason text not null check(length(btrim(reason)) between 1 and 1000),
 evidence jsonb not null check(jsonb_typeof(evidence)='object'),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_entitlement_review_records enable row level security;
revoke all on private.commercial_test_entitlement_review_records from public,anon,authenticated,service_role;
create trigger commercial_entitlement_review_immutable before update or delete
 on private.commercial_test_entitlement_review_records for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_record_entitlement_review(
 p_request uuid,p_account uuid,p_project uuid,p_disposition text,p_reason text,p_expected jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare fresh jsonb; prior private.commercial_test_entitlement_review_records%rowtype;
begin
 if p_request is null or p_disposition is null or p_disposition not in ('preserve_access_pending_review','escalate_financial_review')
 or p_reason is null or length(btrim(p_reason)) not between 1 and 1000
 or p_expected is null or jsonb_typeof(p_expected)<>'object' then raise exception 'entitlement_review_invalid';end if;
 fresh:=private.commercial_test_entitlement_reconciliation_snapshot(p_account,p_project);
 perform pg_advisory_xact_lock(hashtextextended('commercial-entitlement-review:'||p_request::text,0));
 select * into prior from private.commercial_test_entitlement_review_records where request_id=p_request;
 if found then
  if (prior.account_id,prior.project_id,prior.disposition,prior.reason,prior.evidence)
  is distinct from (p_account,p_project,p_disposition,btrim(p_reason),p_expected) then raise exception 'entitlement_review_identity_conflict';end if;
  return jsonb_build_object('request_id',p_request,'duplicate',true,'snapshot_current',fresh=p_expected,'authorization_changed',false);
 end if;
 if fresh is distinct from p_expected then raise exception 'entitlement_review_stale_snapshot';end if;
 if not exists(select 1 from jsonb_each(fresh->'financial_evidence') e where jsonb_array_length(e.value)>0) then raise exception 'entitlement_review_no_financial_evidence';end if;
 insert into private.commercial_test_entitlement_review_records(request_id,account_id,project_id,disposition,reason,evidence)
 values(p_request,p_account,p_project,p_disposition,btrim(p_reason),fresh);
 return jsonb_build_object('request_id',p_request,'duplicate',false,'snapshot_current',true,'authorization_changed',false);
end $$;
revoke all on function private.commercial_test_record_entitlement_review(uuid,uuid,uuid,text,text,jsonb) from public,anon,authenticated,service_role;

commit;
