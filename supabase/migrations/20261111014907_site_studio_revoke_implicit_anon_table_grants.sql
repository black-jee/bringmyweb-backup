
revoke all on table public.site_package_releases from anon, public;
revoke all on table public.site_projects from anon, public;
revoke all on table public.site_drafts from anon, public;
revoke all on table public.site_versions from anon, public;
revoke all on table public.site_publications from anon, public;
revoke all on table public.site_enquiries from anon, public;

grant select on public.site_package_releases to anon;
grant select (id, name, slug, status) on public.site_projects to anon;
grant select (project_id, version_id, is_published, published_at) on public.site_publications to anon;
grant select (id, project_id, document) on public.site_versions to anon;
