-- Uninstalled Testing001 candidate. Depends on all 28 rehearsed proposals.
-- Private, read-only preflight for an eventual atomic finalizer. NOT an authorization,
-- provider adapter, credit debit, settlement, entitlement activation or quarantine resolver.
-- A future trusted adapter must establish complete external refund/dispute evidence
-- and independently verify capture. Local absence of refunds is not that evidence.
create function private.commercial_test_validate_upgrade_capture(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r private.commercial_test_upgrade_reservations%rowtype;
 i private.commercial_test_upgrade_submission_intents%rowtype;
 po private.commercial_test_upgrade_provider_orders%rowtype;
 cp private.commercial_test_upgrade_captures%rowtype;
 actor uuid; as_of timestamptz; b public.site_billing_accounts%rowtype;
 pub public.site_publications%rowtype; v public.site_versions%rowtype;
 c private.commercial_test_settlements%rowtype; t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype; price private.commercial_price_revisions%rowtype;
 provider text; seen uuid[]:='{}'; expected_end timestamptz; credit bigint:=0; piece bigint;
 segments jsonb:='[]'; captures int; exact_capture bool; target_end timestamptz;
begin
 if p_reservation is null or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_preflight_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 actor:=r.account_id;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=actor)
 or exists(select 1 from private.commercial_test_access_bindings x where x.account_id=actor and x.project_id<>r.project_id)
 or exists(select 1 from private.commercial_test_upgrade_reservation_cancels x where x.reservation_id=r.id)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict i from private.commercial_test_upgrade_submission_intents where reservation_id=r.id;
 select * into strict po from private.commercial_test_upgrade_provider_orders where reservation_id=r.id;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 -- Capture timestamps are provider seconds; preserve evidence on all late captures
 -- but require manual review rather than automatically consuming stale credit.
 if po.amount_minor is distinct from r.amount_due_minor or cp.amount_minor is distinct from r.amount_due_minor
 or po.currency is distinct from 'INR' or cp.currency is distinct from 'INR'
 or i.recorded_at<r.created_at or i.recorded_at>r.expires_at
 or cp.provider_captured_at<date_trunc('second',i.recorded_at) or cp.provider_captured_at>r.expires_at
 or cp.verified_at>clock_timestamp() or cp.provider_captured_at>cp.verified_at
 then raise exception 'commercial_upgrade_capture_requires_review';end if;
 as_of:=(r.review->>'quote_as_of')::timestamptz;
 if as_of is null or not isfinite(as_of) or as_of>r.created_at
 or r.review->>'project_id' is distinct from r.project_id::text
 or r.review->>'package_id' is distinct from r.package_id
 or r.review->>'source_order_id' is distinct from r.source_order_id::text
 or r.review->>'target_revision' is distinct from r.target_revision::text
 or r.review->>'target_days' is distinct from r.target_days::text
 or r.review->>'target_amount_minor' is distinct from r.target_amount_minor::text
 or r.review->>'unused_credit_minor' is distinct from r.credit_minor::text
 or r.review->>'amount_due_minor' is distinct from r.amount_due_minor::text
 or r.review->>'currency' is distinct from 'INR'
 or r.review->>'commission_minor' is distinct from '0'
 then raise exception 'commercial_upgrade_frozen_review_invalid';end if;
 select * into strict b from public.site_billing_accounts x where x.project_id=r.project_id and x.owner_user_id=actor for update;
 if b.pricing_version is distinct from 'bmw-commercial-test-v1'
 or b.billing_plan_id is distinct from r.review->>'source_plan_id'
 or b.billing_period_end is distinct from (r.review->>'source_expires_at')::timestamptz
 or not private.commercial_test_billing_matches_settlement(b)
 or not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=actor and not a.needs_review)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict pub from public.site_publications x where x.project_id=r.project_id and x.owner_user_id=actor and x.is_published for update;
 select * into strict v from public.site_versions x where x.id=pub.version_id and x.project_id=r.project_id and x.owner_user_id=actor;
 if v.package_id is distinct from r.package_id or v.package_version is distinct from r.review->>'package_version'
 or v.schema_version::text is distinct from r.review->>'schema_version'
 or pub.version_id::text is distinct from r.review->>'published_version_id'
 or not coalesce(private.site_legal_public_access_allowed(r.project_id),false)
 or not coalesce(private.site_legal_action_allowed(actor,r.project_id,null,null),false)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict price from private.commercial_price_revisions x where x.package_id=r.package_id and x.days=r.target_days and x.revision=r.target_revision for share;
 if price.standard_minor is distinct from r.target_amount_minor then raise exception 'commercial_upgrade_frozen_review_invalid';end if;
 -- Use the exact immutable revision and quote timestamp, not today's price.
 provider:=b.razorpay_order_id;
 expected_end:=b.billing_period_end;
 loop
   select * into c from private.commercial_test_settlements x where x.provider_order_id=provider;
   if not found then raise exception 'commercial_upgrade_prior_period_requires_review' using errcode='55000'; end if;
   if c.order_id=any(seen) or cardinality(seen)>=32 or c.expires_at is distinct from expected_end then
     raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000';
   end if;
   seen:=array_append(seen,c.order_id);
   select * into strict t from private.commercial_test_order_terms x where x.order_id=c.order_id;
   select * into strict o from private.site_test_payment_orders x where x.id=c.order_id;
   if t.account_id is distinct from actor or t.project_id is distinct from r.project_id or t.package_id is distinct from v.package_id
   or t.payment_mode<>'test' or t.currency<>'INR' or o.currency<>'INR'
   or o.owner_user_id is distinct from actor or o.project_id is distinct from r.project_id
   or o.commercial_terms_id is distinct from t.order_id or o.client_request_id is distinct from t.request_id
   or o.amount_minor is distinct from t.amount_minor or o.plan_id is distinct from t.plan_id
   or o.duration_days is distinct from t.duration_days or c.duration_days is distinct from t.duration_days
   or o.status<>'paid' or o.verification_status<>'verified' or o.webhook_status<>'processed' or o.replaced_by is not null
   or o.provider_order_id is distinct from c.provider_order_id or o.provider_payment_id is distinct from c.provider_payment_id
   or o.paid_at is distinct from c.paid_at or c.paid_at>as_of
   or o.finalized_version_id is distinct from c.version_id or o.finalized_published_at is null
   or c.expires_at is distinct from c.starts_at+make_interval(hours=>c.duration_days*24)
   then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   select count(distinct e.provider_payment_id)::int,
     coalesce(bool_or(e.provider_payment_id=c.provider_payment_id and e.processing_status='processed' and e.processed_at<=as_of and e.event_created_at<=as_of),false)
   into captures,exact_capture from private.site_test_payment_webhook_events e
    where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api') and e.processing_status in ('received','processed');
   if captures<>1 or not exact_capture then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   -- Review-only: provider inventory and dispute completeness are not established.
   -- Do not credit a known refund or a payment flagged for reconciliation.
   -- Serialize with the existing verified-refund recorder for each source order.
   perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
   if exists(select 1 from private.site_customer_support_tickets k where k.owner_user_id=actor and k.test_refund_payment_id=c.provider_payment_id)
   or exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=c.order_id)
   then raise exception 'commercial_upgrade_refund_review_required' using errcode='55000'; end if;
   if c.duration_days>=r.target_days then raise exception 'commercial_upgrade_target_not_longer';end if;
   piece:=private.commercial_test_upgrade_segment_credit(t.amount_minor,c.starts_at,c.expires_at,as_of);
   credit:=credit+piece;
   segments:=segments||jsonb_build_array(jsonb_build_object('order_id',c.order_id,'amount_minor',t.amount_minor,
     'starts_at',c.starts_at,'expires_at',c.expires_at,'unused_credit_minor',piece));
   -- Previous purchased segment only contributes if it has not ended.
   -- A null prior link with a future start can be unused free trial time, never cash credit.
   exit when c.starts_at<=as_of or c.prior_provider_order_id is null;
   if c.prior_expires_at is distinct from c.starts_at then raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000'; end if;
   provider:=c.prior_provider_order_id;
   expected_end:=c.starts_at;
 end loop;
 if seen[1] is distinct from r.source_order_id or segments is distinct from r.review->'credit_segments'
 or credit<>r.credit_minor or credit<=0 or credit>=price.standard_minor or price.standard_minor-credit<>cp.amount_minor
 then raise exception 'commercial_upgrade_frozen_credit_mismatch';end if;
 target_end:=cp.provider_captured_at+make_interval(hours=>r.target_days*24);
 if target_end<=b.billing_period_end then raise exception 'commercial_upgrade_would_not_extend_access';end if;
 return jsonb_build_object('reservation_id',r.id,'account_id',actor,'project_id',r.project_id,
 'source_order_id',r.source_order_id,'provider_order_id',po.provider_order_id,'provider_payment_id',cp.provider_payment_id,
 'target_amount_minor',r.target_amount_minor,'credit_minor',credit,'captured_minor',cp.amount_minor,
 'credit_segments',segments,'target_expires_at',target_end,'commission_minor',0,
 'requires_external_refund_dispute_verification',true,'settlement_authorized',false);
end $$;
revoke all on function private.commercial_test_validate_upgrade_capture(uuid) from public,anon,authenticated,service_role;
