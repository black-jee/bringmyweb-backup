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
commit;
