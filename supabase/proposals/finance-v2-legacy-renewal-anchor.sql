-- Legacy validity anchor, stage 1. INTERNAL ONLY; not wired into checkout.
-- No migration of customer rows; no payment or publishing authorization.
-- Existing fixed Test Mode purchases and upgrades only. Commercial plans,
-- complimentary access, ambiguous records, refunds and disputes remain blocked.
create function private.finance_v2_legacy_anchor(p_project uuid,p_actor uuid,p_at timestamptz)
returns jsonb language sql stable set search_path='' as $$
 with candidates as (select jsonb_build_object(
  'project_id',b.project_id,'account_id',b.owner_user_id,'package_id',v.package_id,
  'source_kind',e.kind,'source_order_id',e.id,'source_paid_at',b.last_payment_at,
  'provider_order_id',b.razorpay_order_id,'provider_payment_id',b.razorpay_payment_id,
  'provider_amount_minor',e.captured_minor,'provider_receipt',e.receipt,
  'pricing_version',b.pricing_version,'plan_id',b.billing_plan_id,
  'amount_minor',b.amount_minor,'currency',b.currency,
  'starts_at',b.billing_period_start,'expires_at',b.billing_period_end,
  'first_purchase_order_id',a.order_id,'first_purchase_paid_at',a.paid_at,
  'captured_affiliate_id',a.captured_affiliate_id,'affiliate_rate_bps',a.rate_bps) as anchor
 from public.site_billing_accounts b
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id
 join private.commercial_test_acquisitions a on a.account_id=b.owner_user_id and not a.needs_review
 join lateral (
  select 'fixed_purchase'::text as kind,o.id,o.amount_minor as captured_minor,o.receipt
  from private.site_test_payment_orders o join public.site_versions ov on ov.id=o.finalized_version_id
   and ov.project_id=o.project_id and ov.owner_user_id=o.owner_user_id and ov.package_id=v.package_id
  where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id
   and o.status='paid' and o.verification_status='verified' and o.replaced_by is null
   and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id
   and o.paid_at=b.last_payment_at and o.finalized_published_at is not null
  union all
  select 'fixed_upgrade'::text,o.id,o.amount_due_minor,o.receipt
  from private.site_test_payment_upgrade_orders o
  join public.site_versions ov on ov.id=o.published_version_id and ov.project_id=o.project_id
   and ov.owner_user_id=o.owner_user_id and ov.package_id=v.package_id
  where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.package_id=v.package_id
   and o.status='paid' and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id
   and o.paid_at=b.last_payment_at
 ) e on true
 where b.project_id=p_project and b.owner_user_id=p_actor and p_at is not null
 and e.captured_minor>0 and e.receipt is not null and length(e.receipt) between 1 and 40
 and b.pricing_version='dimw-test-one-time-v1' and b.currency='INR'
 and b.billing_period_start<b.billing_period_end and b.last_payment_at<=p_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and not b.cancel_at_period_end and b.cancellation_requested_at is null and b.cancelled_at is null
 and private.test_checkout_state(p_project,p_actor,p_at) in ('active','renewal')
 and private.test_billing_has_verified_capture(p_project,p_actor,p_at)
 and private.site_legal_public_access_allowed(p_project)
 and private.site_legal_version_access_allowed(p_project,v.id)
 -- First purchase is an ACCOUNT-level event and may predate this project.
 and exists(select 1 from private.site_test_payment_orders f where f.id=a.order_id
  and f.owner_user_id=p_actor and f.status='paid' and f.paid_at=a.paid_at)
 -- Conservative: any prior recorded refund/dispute/pass needs separate review.
 and not exists(select 1 from private.commercial_test_access_claims c where c.account_id=p_actor)
 and not exists(select 1 from private.commercial_test_dispute_events d where d.account_id=p_actor)
 and not exists(select 1 from private.commercial_test_verified_refunds r
  join private.site_test_payment_orders o on o.id=r.order_id where o.owner_user_id=p_actor)
 and not exists(select 1 from private.commercial_test_upgrade_verified_refunds r
  join private.commercial_test_upgrade_settlements s on s.reservation_id=r.reservation_id where s.account_id=p_actor)
 and not exists(select 1 from private.commercial_test_refund_simulations r
  join private.site_test_payment_orders o on o.id=r.order_id where o.owner_user_id=p_actor))
 select case when count(*)=1 then (jsonb_agg(anchor)->0) else null end from candidates;
$$;
revoke all on function private.finance_v2_legacy_anchor(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
-- A non-null anchor establishes local historical identity ONLY.
-- Provider re-verification, immutable order binding, atomic carryover settlement
-- and refund/dispute continuity are required before this can authorize renewal.
