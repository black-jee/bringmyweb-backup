-- PRODUCTION COMPATIBILITY CANDIDATE / REVIEW ONLY. NOT VALIDATED ON PG17.
-- Do not execute against any hosted project or enable any Worker/feature flag.
-- Derived from r2-read-authorization.sql at 5093b37048b115877a7e20b7206e2d31b05ee45a; source blob c482fad6dcd6eca11a5b9fbffca20a4d434e8744.
-- Requires separate closed-install ACL review, shared quota allocation, and integrated release tests.
-- REVIEW ONLY: Production R2 read authorization candidate.
-- Depends on the Production-compatible quota foundation and strict Live/trial entitlement predicate.
-- SECURITY DEFINER is required for narrowly scoped auth.sessions and private
-- release settings reads. Both routines are service-role only, with no
-- direct browser execution and no dynamic SQL. Never pass caller-supplied owner
-- or session identifiers without validating the actual access token first.
begin;
create function public.authorize_site_r2_owner_read(
  p_owner_user_id uuid, p_session_id uuid, p_project_id uuid, p_asset_id text
) returns boolean language sql stable security definer set search_path=''
as $owner$
  select exists(
    select 1
    from private.site_r2_asset_reservations r
    join public.site_projects p on p.id=r.project_id and p.owner_user_id=r.owner_user_id
    join auth.sessions s on s.id=p_session_id and s.user_id=r.owner_user_id
    where r.project_id=p_project_id and r.asset_id=p_asset_id
      and r.owner_user_id=p_owner_user_id and r.state='stored'
      and (s.not_after is null or s.not_after>statement_timestamp())
      and private.site_r2_account_available(r.owner_user_id)
  );
$owner$;
revoke all on function public.authorize_site_r2_owner_read(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.authorize_site_r2_owner_read(uuid,uuid,uuid,text) to service_role;

-- Return only the currently published immutable document to the trusted Worker.
-- The Worker MUST check exact asset reference membership before object access
-- and repeat authorization after the storage read. Never expose this RPC result
-- directly to a browser. Legacy_review and permissive enforcement fallback
-- are deliberately excluded from the new R2 delivery lane.
create function public.get_site_r2_public_read_document(
  p_project_id uuid, p_asset_id text
) returns jsonb language sql stable security definer set search_path=''
as $published$
  select v.document
    from private.site_r2_asset_reservations r
    join public.site_projects p on p.id=r.project_id and p.owner_user_id=r.owner_user_id
    join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
    join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
    where r.project_id=p_project_id and r.asset_id=p_asset_id and r.state='stored'
      and p.status='published'
      and b.billing_status in ('trialing','active')
      and private.site_r2_account_available(r.owner_user_id)
      and exists(select 1 from private.site_asset_release_settings settings
        where settings.singleton and settings.public_enforcement_enabled and settings.private_asset_delivery_enabled)
      and private.site_project_has_public_entitlement_at(p.id,pg_catalog.statement_timestamp());
$published$;
revoke all on function public.get_site_r2_public_read_document(uuid,text) from public,anon,authenticated;
grant execute on function public.get_site_r2_public_read_document(uuid,text) to service_role;
commit;
