-- REVIEW ONLY. Requires site-restrictions.sql. Partial public visibility integration only.
-- No activation until checkout, public assets, submission races and cache review are complete.
begin;
do $preflight$ begin
 if md5(pg_get_functiondef('private.site_project_has_public_entitlement_at(uuid,timestamp with time zone)'::regprocedure)) <> '972f2547ede46dd2d705565f3c865afb' then raise exception 'legal_visibility_source_drift'; end if;
end $preflight$;
CREATE OR REPLACE FUNCTION private.site_project_has_public_entitlement_at(p_project_id uuid, p_checked_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications pub on pub.project_id=p.id and pub.owner_user_id=p.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_public_access_allowed(p.id) and p.status='published' and pub.is_published
 and exists(select 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled)
 and (private.site_project_has_paid_publishing_entitlement(p.id,p.owner_user_id,p_checked_at)
 or private.site_project_has_active_trial(p.id,p.owner_user_id,p_checked_at)));
$function$;
commit;
