-- Keep service_role from bypassing the intended table/RPC boundaries.
-- Internal SECURITY DEFINER functions owned by the database owner perform writes.
revoke all on table public.site_privacy_draft_configs from service_role;
revoke all on table public.site_privacy_config_versions from service_role;
revoke all on table public.site_form_submissions from service_role;
revoke all on table private.site_form_rate_limits from service_role;
