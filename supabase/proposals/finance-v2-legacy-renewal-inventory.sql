-- READ-ONLY inventory, not a payment authorization or migration.
-- Run only on the intended Testing001 database. No customer identifiers returned.
-- Candidate means locally recorded evidence merits further review; absence of
-- local refunds/disputes is NOT proof of the current provider's state.
with evaluated as (
 select p.id,p.owner_user_id,b.pricing_version,b.billing_status,b.billing_period_end,
 private.test_checkout_state(p.id,p.owner_user_id,statement_timestamp()) as state,
 private.site_project_has_preview_entitlement(p.id) as entitled,
 exists(select 1 from private.site_test_payment_orders o where o.project_id=p.id and o.owner_user_id=p.owner_user_id and o.status='paid' and o.verification_status='verified' and o.replaced_by is null and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at) as direct_order,
 exists(select 1 from private.commercial_test_verified_refunds r where r.provider_payment_id=b.razorpay_payment_id) as recorded_refund,
 exists(select 1 from private.commercial_test_dispute_events e where e.payment_id=b.razorpay_payment_id) as recorded_dispute,
 exists(select 1 from private.commercial_test_access_claims c where c.project_id=p.id and c.account_id=p.owner_user_id) as pass_history
 from public.site_projects p left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
), classified as (
 select case when state='new' then 'new_site'
 when state='trial' then 'trial_existing'
 when state in ('active','renewal') and pricing_version='bmw-finance-v2-test' then 'finance_v2'
 when state in ('active','renewal') and pricing_version='dimw-test-one-time-v1' and direct_order and not recorded_refund and not recorded_dispute and not pass_history and (state='renewal' or entitled) then 'fixed_legacy_candidate'
 when state in ('active','renewal') then 'paid_review'
 when state='complimentary' then 'complimentary_review'
 else 'other_review' end as category,entitled
 from evaluated
)
select category,count(*) as projects,count(*) filter(where entitled) as preview_entitled from classified group by category order by category;
