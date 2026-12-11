-- Testing001 exact baseline only. Draft; preserve all existing deletion classifications.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.site_deletion_classification(uuid,uuid)'::regprocedure)) is distinct from 'c253835f0505a7138899c0ea97737352' then raise exception 'refund_site_deletion_baseline_changed';end if;
end $guard$;
CREATE OR REPLACE FUNCTION private.site_deletion_classification(p_project_id uuid, p_owner uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.site_projects%rowtype;
begin
 select * into p from public.site_projects where id=p_project_id and owner_user_id=p_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 -- Billing history, including failed/cancelled orders and agreements, stays attached.
 if exists(select 1 from private.finance_v2_orders where project_id=p_project_id and account_id=p_owner)
 or exists(select 1 from public.site_billing_accounts where project_id=p_project_id)
 or exists(select 1 from private.site_publishing_orders where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_orders where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_upgrade_orders where project_id=p_project_id)
 or exists(select 1 from private.site_account_trial_claims where claimed_project_id=p_project_id)
 or exists(select 1 from private.site_billing_agreements where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_lane_settings where fixture_project_id=p_project_id)
 then return 'financial_history';end if;
 -- Unpublish changes the project status to draft, so that status alone is never sufficient.
 if p.status<>'draft' or exists(select 1 from public.site_versions where project_id=p_project_id)
 or exists(select 1 from public.site_publications where project_id=p_project_id)
 then return 'publication_history';end if;
 if exists(select 1 from private.site_legal_cases where project_id=p_project_id)
 or exists(select 1 from private.site_legal_restrictions where project_id=p_project_id)
 or exists(select 1 from private.site_legal_acceptances where project_id=p_project_id)
 or exists(select 1 from private.site_legal_publication_holds where project_id=p_project_id)
 or exists(select 1 from private.platform_problem_reports where site_project_id=p_project_id)
 or exists(select 1 from private.platform_problem_report_events where site_project_id=p_project_id)
 or exists(select 1 from private.platform_problem_report_rate_limits where site_project_id=p_project_id)
 or exists(select 1 from private.site_customer_support_tickets where project_id=p_project_id)
 or exists(select 1 from public.site_enquiries where project_id=p_project_id)
 or exists(select 1 from public.site_form_submissions where project_id=p_project_id)
 or exists(select 1 from public.site_privacy_config_versions where project_id=p_project_id)
 or exists(select 1 from private.site_enquiry_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_form_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_customer_reviews where project_id=p_project_id)
 or exists(select 1 from private.site_customer_review_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_entitlement_notifications where project_id=p_project_id)
 then return 'dependent_history';end if;
 -- There is no cross-storage cleanup transaction yet. Do not orphan assets or discard pending reservations.
 if exists(select 1 from storage.objects where bucket_id in ('site-studio-assets','site-studio-assets-private') and split_part(name,'/',1)=p_project_id::text)
 or exists(select 1 from private.site_r2_asset_reservations where project_id=p_project_id)
 or exists(select 1 from private.site_r2_abandoned_retry where project_id=p_project_id)
 or exists(select 1 from private.site_r2_orphan_jobs where project_id=p_project_id)
 or exists(select 1 from private.site_r2_permanent_fences where project_id=p_project_id)
 or exists(select 1 from private.site_r2_retired_keys where project_id=p_project_id)
 or exists(select 1 from public.site_drafts where project_id=p_project_id and document::text ~ '"ast_[A-Za-z0-9_-]+"')
 then return 'asset_cleanup_required';end if;
 if not exists(select 1 from public.site_drafts where project_id=p_project_id and owner_user_id=p_owner)
 or exists(select 1 from public.site_privacy_draft_configs where project_id=p_project_id and owner_user_id<>p_owner)
 then return 'dependent_history';end if;
 return 'eligible';
end $function$;
commit;
