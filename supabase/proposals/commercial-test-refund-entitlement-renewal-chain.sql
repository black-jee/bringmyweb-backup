-- TESTING001 only, after refund-entitlement-publication. Same disabled gate.
-- Follow only exact, contiguous, ordinary settlement links from the verified
-- billing head. A missing link or upgrade boundary is not grounds for denial.
-- Never infer a refund from aggregate coverage_starts_at.
begin;
create or replace function private.commercial_test_full_refund_read_hold(p_account uuid,p_project uuid,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 with recursive chain as (
 select s.order_id,s.provider_order_id,s.prior_provider_order_id,s.prior_expires_at,
 s.starts_at,s.expires_at,1 as depth
 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join private.commercial_test_settlements s on s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=s.order_id and f.account_id=b.owner_user_id and f.project_id=b.project_id
 where b.owner_user_id=p_account and b.project_id=p_project
 and b.pricing_version='bmw-commercial-test-v1' and b.billing_status='active'
 and private.commercial_test_billing_matches_settlement(b)
 and f.replaced_by_upgrade is null and s.starts_at=b.billing_period_start and s.expires_at=b.billing_period_end
 and p_at<b.billing_period_end
 union all
 select parent.order_id,parent.provider_order_id,parent.prior_provider_order_id,parent.prior_expires_at,
 parent.starts_at,parent.expires_at,child.depth+1
 from chain child join private.commercial_test_settlements parent on parent.provider_order_id=child.prior_provider_order_id
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=parent.order_id and f.account_id=p_account and f.project_id=p_project
 where child.depth<128 and p_at<child.starts_at
 and parent.expires_at=child.prior_expires_at and parent.expires_at=child.starts_at
 and parent.starts_at<child.starts_at and f.replaced_by_upgrade is null
 )
 select coalesce(
 exists(select 1 from private.commercial_test_refund_entitlement_release where singleton and enabled)
 and exists(select 1 from chain c
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=c.order_id and f.account_id=p_account and f.project_id=p_project
 where c.starts_at<=p_at and p_at<c.expires_at
 and f.review_status='fully_refunded_review' and f.refunded_minor=f.captured_minor and f.replaced_by_upgrade is null
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments other
 where other.account_id=p_account and other.project_id=p_project and other.replaced_by_upgrade is null
 and other.starts_at<=p_at and p_at<other.expires_at
 and (other.lane,other.purchase_id) is distinct from (f.lane,f.purchase_id)
 and other.review_status<>'fully_refunded_review')
 -- Unknown/unmatched overlapping raw evidence is a reason for manual review,
 -- not an excuse to suppress independently purchased access.
 and not exists(select 1 from private.commercial_test_settlements raw
 join private.site_test_payment_orders o on o.id=raw.order_id
 where o.owner_user_id=p_account and o.project_id=p_project
 and raw.starts_at<=p_at and p_at<raw.expires_at
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments seen
 where seen.lane='ordinary' and seen.purchase_id=raw.order_id and seen.account_id=p_account and seen.project_id=p_project))
 and not exists(select 1 from private.commercial_test_upgrade_settlements raw
 join private.commercial_test_upgrade_activations a on a.reservation_id=raw.reservation_id
 where raw.account_id=p_account and raw.project_id=p_project and raw.starts_at<=p_at and p_at<raw.expires_at
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments seen
 where seen.lane='upgrade' and seen.purchase_id=raw.reservation_id and seen.account_id=p_account and seen.project_id=p_project))
 ),false);
$$;
revoke all on function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
commit;
