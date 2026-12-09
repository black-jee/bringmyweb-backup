-- TESTING001 proposal; apply after commercial settlement. No payment/refund
-- creation or entitlement changes. A service-only provider API adapter supplies facts.
create table private.commercial_test_verified_refunds(
 refund_id text primary key check(refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.commercial_test_order_terms(order_id),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor between 1 and 10000000),
 currency text not null check(currency='INR'),
 provider_created_at timestamptz not null,
 first_verified_at timestamptz not null default clock_timestamp(),
 check(provider_created_at<=first_verified_at)
);
alter table private.commercial_test_verified_refunds enable row level security;
revoke all on private.commercial_test_verified_refunds from public,anon,authenticated,service_role;
create trigger commercial_test_verified_refunds_immutable before update or delete on private.commercial_test_verified_refunds for each row execute function private.commercial_test_immutable_evidence();
create index commercial_test_verified_refunds_order_idx on private.commercial_test_verified_refunds(order_id);
create function public.commercial_test_record_verified_refund(p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o private.site_test_payment_orders%rowtype; prior private.commercial_test_verified_refunds%rowtype; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'refund_requires_read_committed';end if;
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_provider_order is null or p_provider_order !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_capture_amount is null or p_amount not between 1 and p_capture_amount or p_capture_amount>10000000 or p_currency is distinct from 'INR' or p_created_at is null or not isfinite(p_created_at) or p_created_at>clock_timestamp() then raise exception 'refund_evidence_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||p_refund,0));
 select o1.* into strict o from private.site_test_payment_orders o1
 join private.commercial_test_order_terms t on t.order_id=o1.id and t.payment_mode='test' and t.amount_minor=o1.amount_minor and t.currency=o1.currency
 join private.commercial_test_settlements s on s.order_id=o1.id and s.provider_payment_id=o1.provider_payment_id and s.provider_order_id=o1.provider_order_id and s.paid_at=o1.paid_at
 where o1.provider_payment_id=p_payment and o1.provider_order_id=p_provider_order and o1.commercial_terms_id=o1.id and o1.status='paid' and o1.verification_status='verified' and o1.currency=p_currency and o1.amount_minor=p_capture_amount;
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
 select * into prior from private.commercial_test_verified_refunds where refund_id=p_refund;
 if found then
  if (prior.order_id,prior.provider_payment_id,prior.amount_minor,prior.currency,prior.provider_created_at) is distinct from (o.id,p_payment,p_amount,p_currency,p_created_at) then raise exception 'refund_identity_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'order_id',o.id);
 end if;
 -- Provider refund creation can precede local settlement reconciliation, so do
 -- not misclassify a valid refund using local paid_at as provider capture time.
 select coalesce(sum(amount_minor),0) into cumulative from private.commercial_test_verified_refunds where order_id=o.id;
 if cumulative+p_amount>o.amount_minor then raise exception 'refund_exceeds_capture';end if;
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at) values(p_refund,o.id,p_payment,p_amount,p_currency,p_created_at);
 return jsonb_build_object('recorded',true,'duplicate',false,'order_id',o.id);
end $$;
revoke all on function public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz) to service_role;
-- Review view, not a payable balance or entitlement mutation.
create view private.commercial_test_verified_refund_totals with (security_invoker=true) as
 select t.order_id,t.amount_minor captured_minor,coalesce(sum(r.amount_minor),0)::bigint refunded_minor,
 t.amount_minor-coalesce(sum(r.amount_minor),0)::bigint remaining_minor,count(r.refund_id) refund_count
 from private.commercial_test_order_terms t join private.commercial_test_settlements s on s.order_id=t.order_id
 left join private.commercial_test_verified_refunds r on r.order_id=t.order_id
 where t.payment_mode='test' group by t.order_id,t.amount_minor;
revoke all on private.commercial_test_verified_refund_totals from public,anon,authenticated,service_role;
