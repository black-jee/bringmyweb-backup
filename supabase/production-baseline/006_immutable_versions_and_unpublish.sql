-- Production baseline draft 006: immutable published snapshots and unpublish lifecycle.
-- Not a Supabase migration. Depends on modules 001-005.
-- No direct browser DML is granted; publication lifecycle remains RPC-only.

begin;

create or replace function private.protect_site_version_snapshot()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if tg_op = 'UPDATE' then
    raise exception using errcode = '55000', message = 'published site versions are immutable';
  end if;

  -- Permit only referential cascades (e.g. final Auth-user deletion after the
  -- deletion workflow has completed). A direct DELETE remains forbidden.
  if tg_op = 'DELETE' and pg_catalog.pg_trigger_depth() > 1 then
    return old;
  end if;

  raise exception using errcode = '55000', message = 'published site versions cannot be deleted directly';
end;
$function$;

revoke all on function private.protect_site_version_snapshot() from public, anon, authenticated, service_role;

create trigger site_versions_immutable
before update or delete on public.site_versions
for each row execute function private.protect_site_version_snapshot();

create or replace function public.unpublish_site_project(p_project_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_changed integer;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  perform 1
  from public.site_projects as project
  where project.id = p_project_id
    and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'project not found';
  end if;

  update public.site_publications as publication
  set is_published = false,
      updated_at = pg_catalog.now()
  where publication.project_id = p_project_id
    and publication.owner_user_id = v_user_id
    and publication.is_published;

  get diagnostics v_changed = row_count;

  update public.site_projects as project
  set status = 'draft',
      updated_at = pg_catalog.now()
  where project.id = p_project_id
    and project.owner_user_id = v_user_id
    and project.status = 'published';

  return v_changed = 1;
end;
$function$;

revoke all on function public.unpublish_site_project(uuid) from public, anon, authenticated, service_role;
grant execute on function public.unpublish_site_project(uuid) to authenticated;

comment on function public.unpublish_site_project(uuid) is
  'Owner-only unpublish operation. Retains immutable version history and draft for later republishing.';

commit;
