-- Disabled-by-default TESTING001 candidate. Apply after reconciliation and coverage assessment.
-- Narrow hold on a fully refunded ordinary CURRENT billing segment only.
-- Does not change public visibility, publishing writes, renewal calculations,
-- legacy/trial access or any billing rows. Do not enable before full end-to-end
-- authorization integration. In particular a future renewal pointer can hide
-- an earlier refunded segment; that case remains review-only here.
begin;
create table private.commercial_test_refund_entitlement_release(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.commercial_test_refund_entitlement_release(singleton,enabled) values(true,false);
alter table private.commercial_test_refund_entitlement_release enable row level security;
revoke all on private.commercial_test_refund_entitlement_release from public,anon,authenticated,service_role;

-- Read path must use a single statement MVCC snapshot, not transaction locks.
-- This is a restriction, never a new permission. An ambiguous or incomplete
-- classification is left to existing authorization and human review.
create function private.commercial_test_full_refund_read_hold(p_account uuid,p_project uuid,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(
 exists(select 1 from private.commercial_test_refund_entitlement_release where singleton and enabled)
 and exists(
 select 1 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join private.commercial_test_entitlement_reconciliation_segments s
  on s.account_id=b.owner_user_id and s.project_id=b.project_id and s.provider_payment_id=b.razorpay_payment_id
 where b.owner_user_id=p_account and b.project_id=p_project
 and b.pricing_version='bmw-commercial-test-v1' and b.billing_status='active'
 and private.commercial_test_billing_matches_settlement(b)
 and s.lane='ordinary' and s.replaced_by_upgrade is null
 and s.review_status='fully_refunded_review' and s.refunded_minor=s.captured_minor
 and s.starts_at=b.billing_period_start and s.expires_at=b.billing_period_end
 and s.starts_at<=p_at and p_at<s.expires_at
 and not exists(
 select 1 from private.commercial_test_entitlement_reconciliation_segments other
 where other.account_id=p_account and other.project_id=p_project and other.replaced_by_upgrade is null
 and other.purchase_id<>s.purchase_id and other.starts_at<=p_at and p_at<other.expires_at
 and other.review_status<>'fully_refunded_review'
 )
 ),false);
$$;
revoke all on function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- Owner reader only. Retain all original checks, and fall through to the
-- existing independently validated complimentary access path before any hold.
CREATE OR REPLACE FUNCTION public.get_my_site_publishing_entitlement(p_project_id uuid)
 RETURNS TABLE(entitlement_status text, entitlement_type text, starts_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); b public.site_billing_accounts%rowtype; state text; refund_hold boolean:=false;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 state:=private.test_checkout_state(p_project_id,v_owner,v_now);
 select x.* into b from public.site_billing_accounts x where x.project_id=p_project_id and x.owner_user_id=v_owner;
 if state='active' and b.pricing_version='bmw-commercial-test-v1' then
   refund_hold:=private.commercial_test_full_refund_read_hold(v_owner,p_project_id,v_now);
 end if;
 if state='active' and not refund_hold then
   if b.pricing_version='bmw-commercial-test-v1' then
     return query select 'active'::text,'paid'::text,private.commercial_test_paid_coverage_start(b),b.billing_period_end
     where private.commercial_test_paid_coverage_start(b) is not null;
   else
     return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end;
   end if;
   return;
 end if;
 if exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner and x.project_id=p_project_id) then
   return query select 'active'::text,'complimentary'::text,min(t.starts_at),(select max(z.expires_at) from private.commercial_test_access_periods z where z.pass_id=c.pass_id)
    from private.commercial_test_access_claims c join private.commercial_test_access_periods t on t.pass_id=c.pass_id
    where c.account_id=v_owner and c.project_id=p_project_id and t.starts_at<=v_now and t.expires_at>v_now
    and private.commercial_test_has_access_pass(v_owner,p_project_id,c.package_id,v_now) group by c.pass_id having count(*)>0;
   if found then return;end if;
   if exists(select 1 from private.commercial_test_access_claims c where c.account_id=v_owner and c.project_id=p_project_id
     and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
     and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id))
    and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
     return query select 'eligible'::text,'complimentary'::text,null::timestamptz,null::timestamptz;return;
   end if;
 end if;
 if refund_hold then return query select 'unavailable'::text,'paid'::text,null::timestamptz,null::timestamptz; return; end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner) and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;

commit;
