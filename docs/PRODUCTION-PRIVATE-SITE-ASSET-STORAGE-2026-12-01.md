# Production Site Studio private asset Storage baseline

Status: forward-only Production baseline candidate. Not a Supabase migration; not applied to Testing001 or Production.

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

- `site_public_asset_delivery_is_enabled()`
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

This test does not replace a real local Supabase Storage API test. Before Production installation, run the existing `scripts/test-storage-api-security.mjs` against an isolated disposable Supabase stack and verify actual signed URL creation, Storage ownership assignment, upload MIME/size enforcement and service-role cleanup.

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
2. Complete the clean-baseline entitlement/release settings and public asset budget RPCs.
3. Audit the public Edge Function's query fields and service-role access against the clean baseline.
4. Add two-session concurrency tests for asset upload versus account deletion and publication.
5. Add storage cleanup receipts/retries and prove the Auth deletion path.
6. Keep Production unchanged until the complete baseline replay and explicit approval.
