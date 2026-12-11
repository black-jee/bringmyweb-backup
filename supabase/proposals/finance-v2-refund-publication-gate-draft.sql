-- Phase 7B: refund-aware publishing proof. Draft only; do not install.
-- Keep original billing identity and renewal verification unchanged here.
-- Public read, paid republish, renewal scheduling and owner status must be
-- reviewed together before activating refund intake.
begin;
create function private.finance_v2_refund_current_paid_access(p_owner uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $f$
 select coalesce(exists(
 select 1 from private.finance_v2_refund_paid_intervals(p_owner,p_project) i
 join private.finance_v2_orders o on o.id=i.order_id and o.package_id=p_package
 join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=p_owner and s.project_id=p_project
 join private.finance_v2_captures c on c.order_id=o.id
 join private.finance_v2_provider_orders po on po.order_id=o.id and po.provider_order_id=c.provider_order_id and po.status='captured'
 where not i.review_required and i.retained_end is not null
 and i.starts_at<=p_at and p_at<i.retained_end
 and s.fulfilled_at<=p_at and c.recorded_at<=p_at
 ),false)
$f$;

-- No refund means no change to the existing verification behavior.
-- When refund evidence exists, require independent current paid interval
-- or a still-active exact original trial claim. Never treat cumulative coverage
-- as proof of paid time after a refund. Legacy carryover requires explicit
-- independent proof in the subsequent renewal integration.
create function private.finance_v2_refund_publication_gate(p_owner uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $f$
 select case when p_owner is null or p_project is null or p_package is null or p_at is null then false
 when not exists(select 1 from private.finance_v2_orders o join private.finance_v2_refunds f on f.order_id=o.id
  where o.account_id=p_owner and o.project_id=p_project and o.status='fulfilled' and o.payment_mode='test') then true
 else private.finance_v2_refund_current_paid_access(p_owner,p_project,p_package,p_at)
 or exists(select 1 from public.site_billing_accounts b
  join private.site_account_trial_claims c on c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id
  where b.project_id=p_project and b.owner_user_id=p_owner and b.pricing_version='bmw-finance-v2-test'
   and b.cancelled_at is null and b.first_published_at=c.claimed_at and b.trial_ends_at=c.trial_ends_at
   and c.trial_ends_at=c.claimed_at+interval '24 hours' and c.claimed_at<=p_at and p_at<c.trial_ends_at
   and exists(select 1 from private.finance_v2_settlements s join private.finance_v2_orders o on o.id=s.order_id
    where s.project_id=p_project and s.account_id=p_owner and o.package_id=p_package and s.starts_at=c.trial_ends_at))
 end
$f$;
revoke all on function private.finance_v2_refund_current_paid_access(uuid,uuid,text,timestamptz),private.finance_v2_refund_publication_gate(uuid,uuid,text,timestamptz) from public,anon,authenticated,service_role;
commit;
