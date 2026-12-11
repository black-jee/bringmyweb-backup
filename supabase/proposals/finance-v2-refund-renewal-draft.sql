-- Phase 8: schedule a new purchase against retained time, not refunded expiry.
-- Draft only. Called under existing fulfillment account/project locks.
-- The caller must independently verify the current billing anchor, capture,
-- legal access, account review, and prior settlement before invoking.
begin;
create function private.finance_v2_refund_renewal_start(p_owner uuid,p_project uuid,p_package text,p_at timestamptz)
returns timestamptz language plpgsql stable security definer set search_path='' as $f$
declare cursor_at timestamptz:=p_at; v_interval record; trial_end timestamptz;
begin
 if p_owner is null or p_project is null or p_package is null or p_at is null or not isfinite(p_at) then raise exception 'refund_renewal_identity_required';end if;
 -- A pending refund or unresolved partial adjustment must not create another
 -- competing paid interval. Existing publication rights are evaluated separately.
 if exists(select 1 from private.finance_v2_orders o where o.account_id=p_owner and o.project_id=p_project and private.finance_v2_refund_request_hold(o.id)) then raise exception 'refund_renewal_open_request';end if;
 if exists(select 1 from private.finance_v2_legacy_carryovers l join private.finance_v2_settlements s on s.order_id=l.order_id where s.account_id=p_owner and s.project_id=p_project) then raise exception 'refund_renewal_legacy_review';end if;
 if exists(select 1 from private.finance_v2_settlements s where s.account_id=p_owner and s.project_id=p_project and
 (s.package_id is distinct from p_package or not exists(
 select 1 from private.finance_v2_refund_paid_intervals(p_owner,p_project) i
 join private.finance_v2_captures c on c.order_id=i.order_id
 join private.finance_v2_provider_orders po on po.order_id=i.order_id and po.provider_order_id=c.provider_order_id and po.status='captured'
 where i.order_id=s.order_id and not i.review_required and i.retained_end is not null and s.fulfilled_at<=p_at and c.recorded_at<=p_at))) then raise exception 'refund_renewal_evidence_review';end if;
 select c.trial_ends_at into trial_end from public.site_billing_accounts b join private.site_account_trial_claims c on c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id
 where b.project_id=p_project and b.owner_user_id=p_owner and b.pricing_version='bmw-finance-v2-test' and b.cancelled_at is null
 and b.first_published_at=c.claimed_at and b.trial_ends_at=c.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours' and c.claimed_at<=p_at and p_at<c.trial_ends_at;
 cursor_at:=greatest(cursor_at,trial_end);
 for v_interval in select x.starts_at,x.retained_end from private.finance_v2_refund_paid_intervals(p_owner,p_project) x where not x.review_required and x.retained_end>x.starts_at and x.retained_end>p_at order by x.starts_at,x.order_id loop
  -- A surviving future interval separated by a gap cannot be silently moved.
  -- Require review rather than selling time which would not begin as promised.
  if v_interval.starts_at>cursor_at then raise exception 'refund_renewal_future_gap_review';end if;
  cursor_at:=greatest(cursor_at,v_interval.retained_end);
 end loop;
 return cursor_at;
end $f$;
revoke all on function private.finance_v2_refund_renewal_start(uuid,uuid,text,timestamptz) from public,anon,authenticated,service_role;
commit;
