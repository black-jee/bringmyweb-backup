-- Resolve the publication upsert's output-parameter ambiguity without
-- changing the public RPC signature, authorization boundary, or behavior.
-- This is a forward-only replacement; historical applied migrations stay immutable.
create or replace function private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
returns table(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_draft public.site_drafts%rowtype; v_version_id uuid; v_version_number integer; v_slug text; v_published_at timestamptz;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode = '28000'; end if;
  select * into v_draft from public.site_drafts d
  where d.id = p_site_draft_id and d.owner_user_id = v_owner for update;
  if not found then raise exception 'site_operation_not_authorized' using errcode = '42501'; end if;
  if v_draft.revision <> p_expected_revision then raise exception 'site_draft_revision_conflict' using errcode = '40001'; end if;
  select coalesce(max(v.version_number), 0) + 1 into v_version_number
  from public.site_versions v where v.project_id = v_draft.project_id and v.owner_user_id = v_owner;
  insert into public.site_versions(project_id, owner_user_id, version_number, package_id, package_version, schema_version, document)
  values (v_draft.project_id, v_owner, v_version_number, v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document)
  returning id into v_version_id;
  insert into public.site_publications(project_id, version_id, owner_user_id, is_published, published_at, updated_at)
  values (v_draft.project_id, v_version_id, v_owner, true, now(), now())
  on conflict on constraint site_publications_pkey do update set version_id = excluded.version_id, is_published = true, published_at = now(), updated_at = now()
  returning public.site_publications.published_at into v_published_at;
  update public.site_projects set status = 'published', updated_at = now()
  where id = v_draft.project_id and owner_user_id = v_owner;
  select p.slug into v_slug from public.site_projects p where p.id = v_draft.project_id and p.owner_user_id = v_owner;
  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$$;

revoke all on function private.publish_site_version_internal(uuid,bigint) from public, anon;
grant execute on function private.publish_site_version_internal(uuid,bigint) to authenticated;
