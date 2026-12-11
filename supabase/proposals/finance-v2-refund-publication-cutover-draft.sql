-- Testing001 exact baseline only. Draft; do not install until renewal and legacy/trial proof acceptance.
-- Preserve existing ACLs and all previous legal, payment and publication checks.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.finance_v2_verified_paid_republish(uuid,uuid,text,timestamp with time zone)'::regprocedure)) is distinct from '0c5e95603e683cdd8bb693f507d24782' then raise exception 'refund_publication_baseline_changed'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION private.finance_v2_verified_paid_republish(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id
 where b.project_id=p_project and b.owner_user_id=p_owner and v.package_id=p_package
 and p.status in ('draft','published') and b.pricing_version='bmw-finance-v2-test' and b.billing_status='active'
 and b.cancelled_at is null and b.billing_period_end>p_at
 and private.finance_v2_has_verified_capture(p_project,p_owner,p_at)
 and private.finance_v2_refund_publication_gate(p_owner,p_project,p_package,p_at)
 and not private.commercial_test_full_refund_read_hold(p_owner,p_project,p_at)
 -- Only the new binding exception is restricted by Finance V2 review evidence.
 -- A different website's review must not remove this website's proven access.
 and not exists(select 1 from private.finance_v2_orders o
   where o.account_id=p_owner and o.project_id=p_project
   and (exists(select 1 from private.finance_v2_payment_review r where r.order_id=o.id and r.review_required)
     or exists(select 1 from private.finance_v2_provider_review_observations r where r.order_id=o.id)
     or exists(select 1 from private.finance_v2_pending_disputes r where r.order_id=o.id)))
 and private.site_legal_public_access_allowed(p_project))
$function$;

do $guard$ begin
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure)) is distinct from 'a1b02229e2d706db72f3f3e37f6b6c04' then raise exception 'refund_publication_baseline_changed'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and not private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp()) and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp())
 and (b.pricing_version is distinct from 'bmw-finance-v2-test' or private.finance_v2_refund_publication_gate(p.owner_user_id,p.id,v.package_id,statement_timestamp())))));
$function$;

commit;
