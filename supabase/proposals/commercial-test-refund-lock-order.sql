-- Review-only Test Mode candidate. Apply after BOTH verified-refund proposals.
-- Align ordinary refund writer with upgrade account/project/refund lock order.
-- No entitlement edits, payouts or provider requests. Validate before installation.
begin;
create or replace function public.commercial_test_record_verified_refund(p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o private.site_test_payment_orders%rowtype; prior private.commercial_test_verified_refunds%rowtype; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'refund_requires_read_committed';end if;
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_provider_order is null or p_provider_order !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_capture_amount is null or p_amount not between 1 and p_capture_amount or p_capture_amount>10000000 or p_currency is distinct from 'INR' or p_created_at is null or not isfinite(p_created_at) or p_created_at>clock_timestamp() then raise exception 'refund_evidence_invalid';end if;
 select o1.* into strict o from private.site_test_payment_orders o1
 join private.commercial_test_order_terms t on t.order_id=o1.id and t.payment_mode='test' and t.amount_minor=o1.amount_minor and t.currency=o1.currency
 join private.commercial_test_settlements s on s.order_id=o1.id and s.provider_payment_id=o1.provider_payment_id and s.provider_order_id=o1.provider_order_id and s.paid_at=o1.paid_at
 where o1.provider_payment_id=p_payment and o1.provider_order_id=p_provider_order and o1.commercial_terms_id=o1.id and o1.status='paid' and o1.verification_status='verified' and o1.currency=p_currency and o1.amount_minor=p_capture_amount;
 perform pg_advisory_xact_lock(hashtextextended(o.owner_user_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||o.project_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||p_refund,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
 if not exists(select 1 from private.site_test_payment_orders current_order
 where current_order.id=o.id and current_order.owner_user_id=o.owner_user_id and current_order.project_id=o.project_id
 and current_order.provider_payment_id=p_payment and current_order.provider_order_id=p_provider_order
 and current_order.status='paid' and current_order.verification_status='verified'
 and current_order.amount_minor=p_capture_amount and current_order.currency=p_currency
 and current_order.paid_at=o.paid_at and current_order.commercial_terms_id=o.id) then
 raise exception 'refund_evidence_changed';end if;
 if exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.refund_id=p_refund) then raise exception 'refund_identity_conflict';end if;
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
commit;
