-- Cover foreign keys used by structured submission and published privacy lookups.
create index if not exists site_form_submissions_privacy_config_version_idx
  on public.site_form_submissions(privacy_config_version_id);
create index if not exists site_form_submissions_site_version_idx
  on public.site_form_submissions(site_version_id);
create index if not exists site_privacy_config_versions_project_idx
  on public.site_privacy_config_versions(project_id);
