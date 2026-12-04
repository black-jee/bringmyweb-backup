# Production SECURITY DEFINER review — 2026-12-04

Status: read-only audit evidence and remediation plan. No Production grants, policies, functions, Auth settings, secrets, or release switches were changed.

Project: `bringmyweb-production` (`gttcbcmwibafbvkebhhh`), PostgreSQL 17.12, region `ap-south-1`.

## Live Supabase security advisor

The live Supabase security check completed and reported:

- 3 public-schema SECURITY DEFINER functions executable by `anon`.
- 15 public-schema SECURITY DEFINER functions executable by `authenticated`.
- Leaked-password protection disabled.
- No current health or performance issues.

The anon list is:
- `public.get_public_site_availability(text)`
- `public.get_published_site(text)`
- `public.site_project_has_public_entitlement(uuid)`

The authenticated list includes the above public read functions plus owner/admin operations, including `create_site_publishing_order`, `publish_site_version`, and `unpublish_site`. Advisor findings are review flags, not proof that every function is exploitable. Each owner/admin function must be reviewed for its internal authorization checks before any ACL change.

## Confirmed entitlement-helper call graph

The current live definitions show:

1. `public.site_project_has_public_entitlement(uuid)` is a SECURITY DEFINER wrapper around `private.site_project_has_public_entitlement_at(uuid,timestamptz)`. It is executable by anon, authenticated and service_role.
2. `public.get_published_site(text)` is SECURITY DEFINER and calls the public wrapper after requiring a published project, matching publication/version ownership, and a published slug.
3. `private.list_public_site_reviews(text,integer)` is SECURITY DEFINER and calls the public wrapper after requiring a published project, an active publication, and approved reviews.
4. The anon SELECT policy `public reads only active publication privacy snapshots` on `public.site_privacy_config_versions` directly calls the public wrapper. The separate authenticated owner-read policy is based on `owner_user_id = auth.uid()`.

The private predicate itself validates project status, publication/version owner consistency, and the current entitlement rules. Its current direct EXECUTE grant to anon/authenticated is absent. The `private` schema has USAGE for anon/authenticated, so the effective PostgREST exposed-schema list must be confirmed before deciding whether a private helper grant could also become a direct RPC surface.

## Other anonymous SECURITY DEFINER function

`public.get_public_site_availability(text)` does not call the entitlement wrapper. It returns only a coarse availability state and immediately returns `unavailable` while public enforcement is disabled. It still needs a separate intent/data-minimization review; do not revoke it solely because the advisor labels it SECURITY DEFINER.

## Verified live ACL details

| Function | anon | authenticated | service_role |
|---|---:|---:|---:|
| `create_site_publishing_order(uuid,text,uuid)` | no | yes | yes |
| `get_public_site_availability(text)` | yes | yes | no |
| `get_published_site(text)` | yes | yes | no |
| `publish_site_version(uuid,bigint)` | no | yes | no |
| `site_project_has_public_entitlement(uuid)` | yes | yes | yes |
| `unpublish_site(uuid)` | no | yes | no |

The inspected functions are owned by postgres and set an empty search_path. These are positive hardening properties, but do not replace per-function authorization review.

## Production state observed during this audit

- `public.site_projects`: 0 rows.
- `public.site_billing_accounts`: 0 rows.
- `public.site_publications`: 0 rows.
- `private.site_asset_release_settings`: public enforcement=false, preview publishing=false, private asset delivery=false.
- `pg_cron` 1.6.4: one active `site-entitlement-expiry` job, every minute. Ten recorded runs inspected; all succeeded, none failed.
- The live migration ledger currently contains one scheduler record, version `20261204094657`; do not infer that the second repository reconciliation file is applied.
- Supabase Auth leaked-password protection is currently disabled according to the live advisor.

## Remediation design — not implemented

1. Replace the entitlement-wrapper calls inside `get_published_site` and `list_public_site_reviews` with a trusted internal predicate call, preserving each caller's SECURITY DEFINER boundary and current row/ownership checks.
2. Replace the privacy-snapshot RLS policy's dependency on the public wrapper. A private policy helper or an equivalent carefully reviewed policy expression may be suitable, but first verify the effective PostgREST exposed schemas and the exact EXECUTE requirements under RLS. Do not assume that a schema named `private` is excluded from the API.
3. Only after the replacement policy and callers pass disposable PostgreSQL 17 regression tests, revoke anon/authenticated EXECUTE on the public boolean wrapper. Keep any required service-role behavior only if a real caller is identified.
4. Test anonymous published-site lookup, privacy snapshots, approved reviews, expired entitlements, unpublished projects, and owner-only reads. Verify no new direct RPC surface is introduced.
5. Review all 15 authenticated SECURITY DEFINER functions individually. Retain intended owner/admin RPCs where their internal checks are sound; do not blanket-revoke them.
6. Enable leaked-password protection through the supported Supabase Auth configuration surface after checking its user-facing impact. This audit did not change Auth settings.
7. Verify Google OAuth providers/redirects and effective PostgREST exposed schemas through Dashboard/Management configuration. SQL `current_setting('pgrst.db_schemas', true)` returned NULL, which is not proof of the effective runtime configuration.

## Guardrails

- No Production SQL, policy, grant, Auth, secret, function deployment, or release-switch change is authorized by this document.
- Do not modify the nine already-installed SQL modules as part of this remediation.
- Any proposed migration must be a separate review artifact, replayed against disposable PostgreSQL 17 and independently tested before requesting Production approval.
- No payment Edge Functions or frontend deployment until the payment/legal gates and browser E2E are complete.
