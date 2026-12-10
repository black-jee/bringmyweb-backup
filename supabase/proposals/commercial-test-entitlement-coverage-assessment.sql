-- TESTING001 candidate. Install only after entitlement reconciliation.
-- A non-authoritative assessment: not a publishing guard, not an entitlement
-- grant or revocation. The existing verified-capture / package / owner /
-- active-account / trial / complimentary checks remain mandatory.
begin;
create function private.commercial_test_assess_paid_coverage(p_account uuid,p_project uuid,p_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; assessment jsonb; clean_count bigint; review_count bigint; full_count bigint; next_start timestamptz;
begin
 if p_at is null or not isfinite(p_at) then raise exception 'entitlement_assessment_invalid_time';end if;
 snapshot:=private.commercial_test_entitlement_reconciliation_snapshot(p_account,p_project);
 -- Use actual funded intervals, never the cumulative renewal start and never
 -- merge across a gap. An activated upgrade retires the ordinary source,
 -- but its entire interval requires review if any consumed source is disputed
 -- or refunded. Full capture refund of an upgrade is NOT full target refund.
 select count(*) filter(where x.review_status='independent_paid_segment'),
 count(*) filter(where x.review_status not in ('independent_paid_segment','fully_refunded_review')),
 count(*) filter(where x.review_status='fully_refunded_review')
 into clean_count,review_count,full_count
 from jsonb_to_recordset(snapshot->'paid_segments') as x(
 starts_at timestamptz,expires_at timestamptz,review_status text,replaced_by_upgrade uuid)
 where x.replaced_by_upgrade is null and x.starts_at<=p_at and p_at<x.expires_at;
 select min(x.starts_at) into next_start
 from jsonb_to_recordset(snapshot->'paid_segments') as x(
 starts_at timestamptz,expires_at timestamptz,review_status text,replaced_by_upgrade uuid)
 where x.replaced_by_upgrade is null and x.review_status='independent_paid_segment'
 and x.starts_at>p_at and x.expires_at>x.starts_at;
 assessment:=jsonb_build_object('account_id',p_account,'project_id',p_project,'evaluated_at',p_at,
 'assessment_only',true,'authorization_changed',false,
 'paid_coverage_status',case
 when clean_count>0 then 'independent_segment_present'
 when review_count>0 then 'financial_review_required'
 when full_count>0 then 'fully_refunded_ordinary_only'
 else 'no_current_paid_segment_observed' end,
 'independent_segments',clean_count,'review_segments',review_count,
 'fully_refunded_ordinary_segments',full_count,'next_independent_segment_start',next_start,
 'trial_and_complimentary_evaluated',false,
 'requires_existing_entitlement_checks',true);
 return assessment;
end $$;
revoke all on function private.commercial_test_assess_paid_coverage(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
commit;
