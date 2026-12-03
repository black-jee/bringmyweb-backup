-- Production baseline draft 012: public published-site read and availability contracts.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Depends on 003 Site Studio core, 009 billing records, 010 release settings,
-- and 011 canonical public-site entitlement.
-- Public visitors must use the public entitlement predicate, never the Preview predicate.

begin;

-- Replace the four-column bootstrap RPC with the current frontend response shape.
-- The privacy snapshot object remains empty until the separately reviewed
-- unified-forms/privacy module is installed; public forms must stay disabled meanwhile.
drop function if exists public.get_published_site(text);

create function public.get_published_site(p_slug text)
returns table(
  project_id uuid,
  project_name text,
  document jsonb,
  published_at timestamptz,
  privacy_configs jsonb
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    project.id,
    project.name,
    version.document,
    publication.published_at,
    '{}'::jsonb
  from public.site_projects as project
  join public.site_publications as publication
    on publication.project_id = project.id
   and publication.owner_user_id = project.owner_user_id
   and publication.is_published is true
  join public.site_versions as version
    on version.id = publication.version_id
   and version.project_id = project.id
   and version.owner_user_id = project.owner_user_id
  where project.slug = pg_catalog.lower(pg_catalog.btrim(p_slug))
    and project.status = 'published'
    and public.site_project_has_public_entitlement(project.id)
  limit 1;
$function$;

revoke all on function public.get_published_site(text)
  from public, anon, authenticated, service_role;
grant execute on function public.get_published_site(text)
  to anon, authenticated;

-- Public-safe status hint. It returns no owner or billing details and does
-- not disclose whether an unpublished slug exists.
create or replace function public.get_public_site_availability(p_slug text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_enabled boolean;
  v_status text;
  v_trial_ends_at timestamptz;
  v_period_end timestamptz;
  v_grace_ends_at timestamptz;
begin
  if p_slug is null or pg_catalog.char_length(pg_catalog.btrim(p_slug)) not between 1 and 80 then
    return 'unavailable';
  end if;

  select settings.public_enforcement_enabled
    into v_enabled
    from private.site_asset_release_settings as settings
   where settings.singleton is true;

  -- While enforcement is off, the ordinary published-site lookup remains authoritative.
  if not coalesce(v_enabled, false) then
    return 'unavailable';
  end if;

  select billing.billing_status,
         billing.trial_ends_at,
         billing.billing_period_end,
         billing.grace_ends_at
    into v_status, v_trial_ends_at, v_period_end, v_grace_ends_at
    from public.site_projects as project
    join public.site_billing_accounts as billing
      on billing.project_id = project.id
     and billing.owner_user_id = project.owner_user_id
   where project.slug = pg_catalog.lower(pg_catalog.btrim(p_slug))
     and billing.first_published_at is not null
   limit 1;

  if not found then
    return 'unavailable';
  end if;

  if (v_status in ('trialing', 'paused') and v_trial_ends_at is not null
        and v_trial_ends_at <= pg_catalog.statement_timestamp())
     or (v_status in ('active', 'paused', 'cancelled', 'completed') and v_period_end is not null
        and v_period_end <= pg_catalog.statement_timestamp())
     or (v_status in ('grace', 'paused') and v_grace_ends_at is not null
        and v_grace_ends_at <= pg_catalog.statement_timestamp()) then
    return 'expired';
  end if;

  return 'unavailable';
end;
$function$;

revoke all on function public.get_public_site_availability(text)
  from public, anon, authenticated, service_role;
grant execute on function public.get_public_site_availability(text)
  to anon, authenticated;

comment on function public.get_published_site(text) is
  'Public published-site read. Requires the canonical public entitlement predicate and matching project/publication/version ownership.';
comment on function public.get_public_site_availability(text) is
  'Public-safe expiry hint. Returns only expired or unavailable; no owner or billing data.';

commit;
