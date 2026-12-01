# Production Site Studio private asset Storage baseline

Status: forward-only Production baseline candidate. Not a Supabase migration; not applied to Testing001 or Production.

## Install order

This module is ordered after identity, account state, Site Studio core, approved package releases, owner authorization/publication RPCs and immutable-version protections:

1. `001_identity.sql`
2. `002_account_state.sql`
3. `003_site_studio_core.sql`
4. `004_active_package_releases.sql`
5. `005_owner_access_and_publication_rpcs.sql`
6. `006_immutable_versions_and_unpublish.sql`
7. `007_private_site_asset_storage.sql`
8. `008_public_asset_proxy_budgets.sql`

The Storage policies depend on the active-account helpers and owner-scoped `site_projects` rows. Module 008 adds service-role-only per-project/global request and byte reservations used by the public asset proxy.

## Why this is a separate module

The clean Production project has no Storage buckets. The application already expects the existing Site Studio object-key contract:

`<project-uuid>/ast_<opaque-id>`

The current frontend uploads to `site-studio-assets-private` when private delivery is enabled. Owner previews create signed URLs from that bucket. The `site-public-asset` Edge Function uses service_role to check the current publication and entitlement before downloading the private object; it has a legacy-bucket fallback for older Testing001 objects.

Production is clean, so this baseline creates only `site-studio-assets-private`. It deliberately does not create the historical public bucket `site-studio-assets`, does not copy Testing001 objects, and does not reuse the payment-evidence bucket.

## Bucket contract

Module `007_private_site_asset_storage.sql` creates/verifies:

- ID: `site-studio-assets-private`
- Public: `false`
- Maximum object size: 3 MiB (3,145,728 bytes)
- Allowed MIME types: JPEG, PNG, WebP, AVIF
- Object path: exactly one project UUID folder and one opaque `ast_...` filename
- Browser overwrite: denied; frontend uploads use `upsert: false`
- Browser delete: denied; account deletion and cleanup remain service-role workflows

If the bucket already exists with a different configuration, the module raises an exception instead of silently changing it.

## RLS policies

- INSERT: authenticated, active account; Storage `owner_id` must match `auth.uid()`; path must match the strict project/asset pattern; project must belong to the caller; write path uses `private.is_active_account_for_write()`.
- SELECT: authenticated, active account; Storage `owner_id` and project owner must match the caller; read path uses `private.is_active_account()`.
- No UPDATE or DELETE policy is created.
- No anon policy is created.
- Public image delivery is not a direct Storage permission. It remains the separate service-role Edge Function, which checks current publication/entitlement and asset-ID membership in the published document before streaming bytes.

The SELECT policy is required for owner preview and signed-URL creation in private buckets. A private bucket does not become publicly readable merely because the browser can create owner-scoped signed URLs.

## Important release-gate dependencies not yet in this clean baseline

The current Edge Function expects additional database contracts that have not yet been reconstructed into this baseline:

- `site_public_asset_delivery_is_enabled()` — historical migration `20261128192904` checks the legacy bucket ID `site-studio-assets`, not the clean Production private bucket `site-studio-assets-private`. Do not copy that function verbatim: the clean baseline version must check the private bucket and the new singleton release setting.
- `site_project_has_preview_entitlement(uuid)`
- `reserve_site_public_asset_request_budget(...)`
- `reserve_site_public_asset_bytes(...)`
- the release settings row and project/publication entitlement dependencies

Do not set `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`, enable private asset delivery, or deploy the public asset Edge Function against Production until these dependencies, their RLS/ACLs, and the billing/release gates are installed and tested. The existing Edge Function also has a legacy-bucket fallback; in clean Production that bucket is intentionally absent, so only private-bucket objects can be delivered.

## Test coverage

The PGlite baseline contract now mocks the Storage catalog boundary and verifies:

- Private bucket flag, 3 MiB limit and exact MIME allowlist.
- Owner upload under an owned project succeeds.
- Cross-project/cross-owner upload is rejected.
- Anonymous upload and read are rejected.
- Owner can read their own private object.
- Browser UPDATE and DELETE are rejected by RLS.

The isolated PGlite contract passed on commit `635dfa7d9381c0c18496f4fcdd38a85cf51f56e5` (Production baseline identity, Site asset security and payment-evidence focused workflows all succeeded). Initial runs exposed and fixed a missing mock of Supabase's managed `auth` schema usage grant and an ambiguous PL/pgSQL publication upsert target; the RPC now targets the named primary-key constraint.

This test does not replace a real local Supabase Storage API test. Before Production installation, run the existing `scripts/test-storage-api-security.mjs` against an isolated disposable Supabase stack and verify actual signed URL creation, Storage ownership assignment, upload MIME/size enforcement and service-role cleanup.

## Public asset proxy budgets

Module `008_public_asset_proxy_budgets.sql` creates private fixed 60-second counters keyed by global scope and project UUID. It provides atomic request-count and reserved-byte reservations, with a fixed global-then-project row-lock order and a stale-window check after lock waits. Limits are supplied by the Edge Function but bounded by SQL validation; each byte reservation is capped at 5 MiB. A bounded 48-hour cleanup RPC is available but is not scheduled.

The counter table has RLS enabled and forced, with no direct table privileges for anon, authenticated or service_role. Only service_role can execute the three SECURITY DEFINER RPCs. The isolated PGlite contract verifies per-project and global request ceilings, byte ceilings, input bounds, and denial of direct table/RPC access to browser roles. It passed on commit `00718fca645116c5408b00f4bc1fa77544952f43` together with the identity, site asset security and payment-evidence workflows.

## Current evidence and limitations

- The module is based on the current branch's Site Studio bucket/path contract and Storage API behavior documented by Supabase.
- Supabase Storage object ownership uses `owner_id`; the legacy `owner` field is deprecated.
- Storage policies apply to object upload, download, list, move, copy, update, delete and signed URL creation. Public-bucket URL reads bypass Storage RLS; Production does not create a public bucket.
- No bucket, policy or object has been created in Production.

## References

- Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
- Supabase Storage ownership: https://supabase.com/docs/guides/storage/security/ownership
- Supabase private/public bucket behavior: https://supabase.com/docs/guides/storage/buckets/fundamentals
- Supabase Storage schema: https://supabase.com/docs/guides/storage/schema/design

## Remaining blockers

1. Verify this module in a real local Supabase Storage stack with the exact Supabase Storage version.
2. Complete clean-baseline entitlement/release settings and preview-entitlement RPCs. The public asset budget RPCs are now drafted in module 008, but still require real Supabase Storage/Edge Function integration testing.
3. Audit the public Edge Function's query fields and service-role access against the clean baseline.
4. Add two-session concurrency tests for asset upload versus account deletion and publication.
5. Add storage cleanup receipts/retries and prove the Auth deletion path.
6. Keep Production unchanged until the complete baseline replay and explicit approval.
