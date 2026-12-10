-- Owner review centre. Records decisions against current evidence without
-- clearing financial holds, changing entitlements, issuing refunds or paying affiliates.
create table private.finance_v2_owner_review_notes(
 order_id uuid not null references private.finance_v2_orders(id),
 revision integer not null check(revision>0),
 evidence_fingerprint text not null check(evidence_fingerprint ~ '^[a-f0-9]{32}$'),
 decision text not null check(decision in ('investigating','provider_followup','retain_hold','escalate')),
 reference text not null check(length(reference) between 5 and 180),
 reason text not null check(length(reason) between 8 and 500),
 reviewed_by uuid not null,
 reviewed_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision)
);
alter table private.finance_v2_owner_review_notes enable row level security;
revoke all on private.finance_v2_owner_review_notes from public,anon,authenticated,service_role;
create trigger finance_v2_owner_review_note_immutable before update or delete on private.finance_v2_owner_review_notes for each row execute function private.finance_v2_refund_immutable();

create function private.finance_v2_review_case(p_order uuid) returns jsonb
language sql stable set search_path='' as $$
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
$$;
revoke all on function private.finance_v2_review_case(uuid) from public,anon,authenticated,service_role;

create function public.finance_v2_owner_review_queue(p_limit integer,p_offset integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); rows jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'finance_v2_invalid_page' using errcode='22023';end if;
 select coalesce(jsonb_agg(q.case_data order by q.created_at desc,q.id),'[]'::jsonb) into rows from (
 select o.id,o.created_at,private.finance_v2_review_case(o.id) case_data from private.finance_v2_orders o
 where o.payment_mode='test' and (
 exists(select 1 from private.finance_v2_provider_orders p where p.order_id=o.id and p.status in ('requesting','provider_unknown','created') and o.status='reserved')
 or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id and not exists(select 1 from private.finance_v2_settlements s where s.order_id=o.id))
 or exists(select 1 from private.finance_v2_refunds r where r.order_id=o.id)
 or exists(select 1 from private.finance_v2_dispute_events d where d.order_id=o.id)
 or exists(select 1 from private.finance_v2_pending_disputes d where d.order_id=o.id)
 or exists(select 1 from private.finance_v2_provider_review_observations r where r.order_id=o.id))
 order by o.created_at desc,o.id limit p_limit offset p_offset)q;
 return rows;
end $$;
revoke all on function public.finance_v2_owner_review_queue(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_review_queue(integer,integer) to authenticated;

create function public.finance_v2_owner_record_review_note(p_order uuid,p_expected_revision integer,p_fingerprint text,p_decision text,p_reference text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); o private.finance_v2_orders%rowtype; data jsonb; rev integer; n private.finance_v2_owner_review_notes%rowtype;
begin
 if p_expected_revision is null or p_expected_revision<0 or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{32}$' or p_decision is null or p_decision not in ('investigating','provider_followup','retain_hold','escalate') or p_reference is null or length(btrim(p_reference)) not between 5 and 180 or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'finance_v2_review_note_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order and payment_mode='test';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 data:=private.finance_v2_review_case(p_order);
 if data->>'status'='not_in_review' then raise exception 'finance_v2_case_not_in_review' using errcode='55000';end if;
 if data->>'evidence_fingerprint' is distinct from p_fingerprint then raise exception 'finance_v2_review_evidence_changed' using errcode='40001';end if;
 select coalesce(max(revision),0) into rev from private.finance_v2_owner_review_notes where order_id=p_order;
 if rev<>p_expected_revision then raise exception 'finance_v2_review_revision_conflict' using errcode='40001';end if;
 insert into private.finance_v2_owner_review_notes(order_id,revision,evidence_fingerprint,decision,reference,reason,reviewed_by) values(p_order,rev+1,p_fingerprint,p_decision,btrim(p_reference),btrim(p_reason),actor) returning * into n;
 return jsonb_build_object('order_id',p_order,'revision',n.revision,'evidence_fingerprint',n.evidence_fingerprint,'decision',n.decision,'hold_release_available',false);
end $$;
revoke all on function public.finance_v2_owner_record_review_note(uuid,integer,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_record_review_note(uuid,integer,text,text,text,text) to authenticated;
