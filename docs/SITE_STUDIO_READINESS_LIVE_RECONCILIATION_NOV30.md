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
