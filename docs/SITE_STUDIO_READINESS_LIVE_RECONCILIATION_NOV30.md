# Site Studio readiness: live Testing001 reconciliation — 30 Nov 2026

## Scope and safety

Read-only inspection of Supabase Testing001 (`vctyqqzedytovfsayqae`) and source branch `fix/razorpay-testing001-preview-cors`. This document records observed live state and does not authorize any database or hosted configuration change.

No SQL migration, table write, policy change, grant change, Storage mutation, Edge deployment, payment operation, environment change, CI run, Vercel/Render deployment, or merge was performed. Supabase Primary was not inspected or changed. Test Mode remains unchanged. PR #2 remains draft/open/unmerged.

## Live readiness predicates are not schema-install readiness

Testing001 has these existing functions:

- `private.site_preview_publishing_release_ready()`
- `private.site_publication_release_ready()`

The first checks `private.site_billing_enforcement_settings.private_asset_delivery_enabled`, `preview_publishing_enabled`, and the private bucket's privacy, 3 MiB size limit, and allowed image MIME types.
The second checks `public_enforcement_enabled`, `private_asset_delivery_enabled`, and bucket privacy/size/MIME settings for the legacy `site-studio-assets` bucket.

Neither function verifies that the complete Site Studio migration set, RPC contracts, RLS policies, grants, Storage protections, or Edge handler versions are installed. No dedicated schema-installation readiness predicate was returned by the read-only function-name search.

## Live Storage policy findings

Testing001 currently has the following Site Studio Storage policies on `storage.objects`:

- INSERT: `site studio owners upload assets for their own sites` for `site-studio-assets`.
- INSERT: `site studio owners upload private assets for their own sites` for `site-studio-assets-private`.
- DELETE: `site studio owners delete assets for their own sites` for `site-studio-assets`.
- DELETE: `site studio owners delete private assets for their own sites` for `site-studio-assets-private`.
- SELECT: owner-scoped private asset read policy for `site-studio-assets-private`.

Both upload policies check `private.is_active_account_for_write()` and project ownership, but neither checks a schema-install readiness predicate. Both browser-side DELETE policies remain present. These policies are not being changed here. Account-deletion cleanup must remain operable if browser DELETE policies are later removed.

The two existing upload policies must be reviewed together with the exact upload path, upsert behavior, folder ownership rule, and both bucket contracts. Do not add a readiness condition by replacing the active-account or ownership checks.

## Live Edge Function inventory

The Testing001 Edge Function list returned these active Site Studio-relevant functions:

- `create-site-test-payment-order`
- `verify-site-test-payment`
- `razorpay-test-order-webhook`
- `reconcile-site-test-payment-order`
- `create-site-publishing-order`
- `verify-site-publishing-payment`
- `razorpay-order-webhook`
- `reconcile-site-publishing-order`
- `site-public-asset`
- `delete-account` (safety/recovery path; must remain available while ordinary Site Studio writes are gated)

The deployed function inventory also includes other platform functions. This inventory records names/status/version metadata only; it does not prove deployed source equals the repository source. The source audits in `SITE_STUDIO_EDGE_SERVER_READINESS_AUDIT_NOV29.md` and `SITE_STUDIO_WRITE_ENTRYPOINT_READINESS_MATRIX_NOV29.md` found no independent schema-install readiness check in the nine payment/asset handlers.

Edge preflight is defense in depth only. Every mutation RPC must enforce readiness at its database write boundary; service-role callers cannot rely on RLS.

## Database function review implications

The live database contains a wide set of Site Studio mutation functions. Existing account-active/deletion checks are distinct from schema installation state. For example, draft creation checks `private.is_active_account_for_write()`; support-ticket creation also checks active-account state. Existing trial claim checks publication-release readiness, but that is a business/entitlement gate rather than a schema-install marker.

The next implementation inventory must classify each function by:
- mutation vs read-only;
- authenticated owner, anon/public, platform owner, or service-role caller;
- direct table writer vs delegated private internal;
- existing ownership, active-account, entitlement, provider-signature, idempotency, and lock-order guards;
- whether it is a recovery/cleanup exemption that must continue while schema readiness is false.

Do not blanket-wrap every function or add a gate to account deletion, deletion-job resumption, webhook retry/recovery, or security repair without understanding their recovery semantics.

## Important migration-history constraints remain

The branch currently contains duplicate version prefixes:
- `20261129130000` (2 files)
- `20261129140000` (2 files)
- `20261129150000` (3 files)
- `20261129160000` (2 files)

The migration dependency review identifies function-replacement ordering, a conflicting 3 MiB/5 MiB asset-budget definition, and a public-enforcement activation dependency inversion. The current dual-bucket Edge path reserves 5 MiB for legacy fallback while serving no object larger than 3 MiB; these are separate limits.

Two applied migration bodies remain unrecovered:
- `20261127050231_site_studio_one_time_publishing_orders`
- `20261128064423_site_studio_test_payment_ledger`

Do not invent their original SQL, rewrite the live migration ledger, or replay already-installed objects merely to make repository history appear contiguous.

## Safe next sequence

1. Finish the exact RPC/function and trigger inventory, including all Site Studio public wrappers and private mutation internals.
2. Trace every service-role direct DML caller and every privileged RPC caller before reducing any direct grants.
3. Build one object-level migration dependency graph against the live Testing001 ledger; preserve missing-history uncertainty explicitly.
4. Design the readiness marker/predicate and all database, RLS, Storage, and Edge checks as one coherent contract with narrowly enumerated recovery exemptions.
5. Reconcile duplicate migration versions and missing migration provenance without fabricating history.
6. Run disposable PostgreSQL replay, RLS/grant/Storage tests, Edge runtime tests, and real two-session concurrency tests.
7. Present an exact reviewed bundle for explicit Testing001 installation approval. Keep readiness false after installation.
8. Verify all negative/positive paths. Ask separately before setting readiness true.
9. Ask separately before each Vercel or Render deployment. Keep PR #2 draft/open/unmerged until separately approved.

## Verification status

- Live Testing001 inspection: read-only queries completed for existing release-readiness functions, Storage object policies, and Edge Function inventory.
- Existing schema-install readiness gate: not found in the queried function-name set.
- Storage upload policies lack a schema-ready condition; two browser DELETE policies remain.
- Edge function list metadata is current as returned by Supabase, but deployed source parity is not established.
- No runtime, disposable PostgreSQL, or multi-session test was performed in this continuation.
- No live change or deployment was made.


## Testing001 live read-only verification — 30 Nov 2026

A fresh read-only Supabase MCP inspection was performed against Testing001 (`vctyqqzedytovfsayqae`). No writes were issued.

### Migration ledger

- 110 migration records; latest applied version `20261128205310` (`enable_site_public_entitlement_enforcement`).
- The ten logical migration names in the 29 Nov collision groups plus 18:00/19:00 Preview files are already recorded in Testing001 under the earlier 28 Nov versions listed in the migration collision audit Section 4.
- The two historical applied SQL bodies absent from the branch are `20261127050231_site_studio_one_time_publishing_orders` and `20261128064423_site_studio_test_payment_ledger`.

### Runtime settings and storage

The singleton `private.site_billing_enforcement_settings` row currently has:
- `preview_publishing_enabled=true`
- `private_asset_delivery_enabled=true`
- `public_enforcement_enabled=true`

Storage bucket configuration currently observed:
- `site-studio-assets`: public=true, 5 MiB limit, JPEG/PNG/WebP/AVIF.
- `site-studio-assets-private`: public=false, 3 MiB limit, JPEG/PNG/WebP/AVIF.

Actual readiness function results:
- `private.site_preview_publishing_release_ready()` = true.
- `public.site_public_asset_delivery_is_enabled()` = true.
- `private.site_publication_release_ready()` = false.

The false publication predicate is explained by its current live function body requiring the legacy `site-studio-assets` bucket to be private, while the actual legacy bucket remains public for backward compatibility. The Preview readiness predicate instead checks the dedicated private bucket and explicit Preview switch. Do not change the legacy bucket to private to satisfy the stale predicate: it could break the existing published sites.

### Published-site and asset inventory

- 20 projects currently have status `published`.
- 20 publication rows currently have `is_published=true`.
- Legacy public bucket contains 4 objects.
- Dedicated private bucket contains 0 objects.

This means the private bucket is correctly configured but no objects have been migrated into it yet; the four legacy objects and 20 published sites still need URL/reference and compatibility review before any attempt to retire legacy delivery.

### Function security observations

The seven inspected key functions are all `SECURITY DEFINER` with empty search_path. Their observed ACLs are restrictive:
- `public.create_site_test_payment_order`: authenticated + service_role + postgres.
- `public.complete_site_test_payment_order`, `public.expire_site_publication_entitlements`, and `public.site_public_asset_delivery_is_enabled`: service_role + postgres only.
- private readiness and trial-claim helpers: postgres only.

The live payment finalizer independently checks provider reference formats, amount/currency, order ownership, Preview readiness, Test Mode lane, project ownership, and immutable paid-period reconciliation. This is source-level evidence only; full payment Edge Function parity and live end-to-end payment testing remain open.

### Release interpretation

Testing001's Preview gate currently evaluates true, and its private asset delivery gate evaluates true. This does not make Production activated: Production still has a separate build-time `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY` fail-closed setting and has not received the reviewed schema/Edge/Storage rollout. Nor does the true Testing001 Preview flag prove that every Edge Function has been updated to the evidence-first payment flow.

No database changes, bucket changes, data migration, policy changes, Edge Function deployments, or website deployment occurred during this verification.


### Legacy asset object and document-reference follow-up

A further read-only inventory of the four legacy objects returned four JPEGs sized 36,196; 737,546; 336,196; and 164,370 bytes (total 1,274,308 bytes, approximately 1.22 MiB). Their paths are owner/project-prefixed opaque asset IDs. A simple JSON-text scan found zero matches for the literal `site-studio-assets` string in 110 draft documents and 37 version documents. This scan is not a complete URL/reference proof: asset URLs may be normalized, stored in other columns/tables, or embedded through indirect identifiers. Therefore it is insufficient to migrate/delete the objects or make the legacy bucket private. The next safe step is to trace the frontend URL generation and asset metadata/manifest tables, then map each object to project/publication/version references before any storage mutation.


### Asset-ID reference scan using the migration helper's source model

The migration helper `scripts/migrate-site-studio-assets.mjs` identifies four authoritative reference sources: `site_drafts.document`, `site_versions.document`, `site_privacy_config_versions.config_snapshot`, and `site_privacy_draft_configs.config`. A read-only recursive JSON scan of those same columns looked for every `assetId` / `asset_id` key and matched IDs against all four legacy Storage object paths. Result: no reference was found for any of the four object IDs in any of the four sources. The single serialized `treeJson` field found in a draft was also scanned for all four exact IDs; none appeared there.

This supports classifying the four legacy objects as **unreferenced by the migration helper's current document/config reference model**, not as safe to delete. The source script still requires a full dry-run inventory and SHA-256 verification; preserve the objects until that dry run, ownership/path checks, and human review confirm the manifest. The migration script's apply mode copies objects only and deliberately does not rewrite references or change bucket visibility.


### Complete reference inventory including serialized editor trees

The first SQL scan inspected JSONB keys but did not parse serialized `treeJson` strings, so it was intentionally treated as incomplete. The asset migration helper's `collectAssetIds()` does parse `treeJson`; its four configured sources are drafts, versions, privacy config versions and privacy draft configs. A follow-up read-only SQL scan found one serialized `treeJson` field in `site_drafts.document` (27,166 characters) and no `assetId`/`asset_id` key in that serialized JSON; no serialized tree fields were found in the other three sources.

A second recursive JSONB scan across all four source columns, matching project UUID + asset ID against each of the four legacy Storage object paths, returned zero references for all four objects. Thus the current known reference stores report all four legacy objects as unreferenced. This is stronger evidence than the earlier literal bucket-name scan, but it is still limited to the four reference stores explicitly read by the migration helper and does not prove no external copies/bookmarks or undocumented consumers exist. Preserve the objects; do not delete them. Since the public asset proxy retains a legacy-bucket fallback and the objects are not referenced by current known documents, there is no need to copy them or change bucket visibility to unblock the Preview release.

The migration helper remains a dry-run-first, Testing001-only tool. Its apply mode copies verified sources additively and deliberately does not rewrite references, change bucket visibility, or delete source objects. No script was run against the live project in this inspection.
