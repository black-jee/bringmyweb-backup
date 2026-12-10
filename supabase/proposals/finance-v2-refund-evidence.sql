-- Finance V2 refund evidence foundation. Proposal, not a migration or refund API.
-- Only a trusted server that verifies Razorpay Test Mode processed refunds may
-- call the private ingestion helper. No refund issuance or entitlement mutation.
create table private.finance_v2_refunds(
 refund_id text primary key check(refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.finance_v2_captures(order_id),
 provider_payment_id text not null,
 amount_minor integer not null check(amount_minor>0),
 currency text not null check(currency='INR'),
 provider_created_at timestamptz not null check(isfinite(provider_created_at)),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp()
);
create index finance_v2_refund_order on private.finance_v2_refunds(order_id);
alter table private.finance_v2_refunds enable row level security;
revoke all on private.finance_v2_refunds from public,anon,authenticated,service_role;
create function private.finance_v2_refund_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'finance_v2_refund_evidence_immutable' using errcode='23514';end $$;
revoke all on function private.finance_v2_refund_immutable() from public,anon,authenticated,service_role;
create trigger finance_v2_refund_immutable before update or delete on private.finance_v2_refunds
for each row execute function private.finance_v2_refund_immutable();

create function private.finance_v2_record_processed_refund(p_order uuid,p_refund text,p_payment text,p_amount integer,p_currency text,p_created timestamptz,p_hash text)
returns jsonb language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; existing private.finance_v2_refunds%rowtype; total bigint;
begin
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_amount<=0 or p_created is null or not isfinite(p_created) or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $$;
revoke all on function private.finance_v2_record_processed_refund(uuid,text,text,integer,text,timestamptz,text) from public,anon,authenticated,service_role;

create view private.finance_v2_refund_totals with(security_invoker=true) as
select c.order_id,c.amount_minor as captured_minor,coalesce(sum(r.amount_minor),0) as refunded_minor,
 c.amount_minor-coalesce(sum(r.amount_minor),0) as remaining_minor,count(r.refund_id) as refund_count,
 case when count(r.refund_id)=0 then 'no_recorded_refund' when sum(r.amount_minor)=c.amount_minor then 'fully_refunded_review' else 'partially_refunded_review' end as review_status
from private.finance_v2_captures c left join private.finance_v2_refunds r on r.order_id=c.order_id group by c.order_id,c.amount_minor;
revoke all on private.finance_v2_refund_totals from public,anon,authenticated,service_role;
-- No recorded refund is not proof of no provider refund.
-- This ledger does not decide access, disputes, commission or refund policy.
