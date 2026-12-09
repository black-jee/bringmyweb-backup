-- REVIEW ONLY. Requires site-restrictions.sql. Partial public visibility integration only.
-- No activation until checkout, public assets, submission races and cache review are complete.
begin;
do $preflight$ begin
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure)) <> 'fbc14947b360ad6791c1c93e3b511b84' then raise exception 'legal_visibility_source_drift'; end if;
end $preflight$;
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;
do $preflight$ begin
 if md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure)) <> 'a8fcbf5779467a009705ac2558e7bfa7' then raise exception 'legal_visibility_source_drift'; end if;
end $preflight$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and p.status='published') then return false;end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
commit;
