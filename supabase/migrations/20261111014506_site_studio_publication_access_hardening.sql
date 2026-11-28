
drop policy if exists "public reads published site projects" on public.site_projects;
create policy "public reads published site projects" on public.site_projects
for select to anon using (
  exists (select 1 from public.site_publications pub where pub.project_id = id and pub.is_published = true)
);

drop policy if exists "public reads published site publications" on public.site_publications;
create policy "public reads published site publications" on public.site_publications
for select to anon using (is_published = true);

drop policy if exists "public reads only published site versions" on public.site_versions;
create policy "public reads only published site versions" on public.site_versions
for select to anon using (
  exists (select 1 from public.site_publications pub where pub.version_id = id and pub.is_published = true)
);

grant select (id, name, slug, status) on public.site_projects to anon;
grant select (project_id, version_id, is_published, published_at) on public.site_publications to anon;
grant select (id, project_id, document) on public.site_versions to anon;

create or replace function public.get_published_site(p_slug text)
returns table(project_id uuid, project_name text, document jsonb, published_at timestamptz)
language sql
security invoker
set search_path = public, pg_temp
as $$
  select p.id, p.name, v.document, pub.published_at
  from public.site_projects p
  join public.site_publications pub on pub.project_id = p.id and pub.is_published = true
  join public.site_versions v on v.id = pub.version_id and v.project_id = p.id
  where p.slug = p_slug and p.status = 'published'
  limit 1
$$;

revoke all on function public.get_published_site(text) from public;
grant execute on function public.get_published_site(text) to anon, authenticated;

create index if not exists site_drafts_package_release_idx on public.site_drafts(package_id, package_version, schema_version);
create index if not exists site_versions_package_release_idx on public.site_versions(package_id, package_version, schema_version);
create index if not exists site_enquiries_project_idx on public.site_enquiries(project_id);
create index if not exists site_enquiries_version_idx on public.site_enquiries(version_id);
create index if not exists site_publications_version_idx on public.site_publications(version_id);
