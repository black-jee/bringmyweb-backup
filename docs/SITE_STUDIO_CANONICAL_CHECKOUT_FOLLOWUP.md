# Follow-up: canonical Test Mode checkout and migration source corrections

Date: 2026-11-29  
Branch: `fix/razorpay-testing001-preview-cors`

## Source corrections made

A line-by-line scan of all 18 Nov 29 migration files found one malformed PL/pgSQL dollar-quote delimiter in `20261129220000_site_test_payment_canonical_finalizer.sql`:

- `public.create_site_test_payment_order` opened its function body with `AS $` and closed it with `$;`.
- A bare dollar sign is not a valid PostgreSQL dollar-quote delimiter. This would make the migration fail to parse before it could install the canonical checkout function.
- Corrected both delimiters to `$function$` / `$function$;`.

A second fail-closed omission was found in the same replacement function:

- The prior `20261129180000` implementation checked `private.site_preview_publishing_release_ready()` before creating/reusing a provider order.
- The replacement `20261129220000` implementation omitted that pre-check, although the finalizer still checked readiness after payment verification.
- That gap could allow checkout/provider-order creation while publication readiness is false, only for the finalizer to reject after the provider payment is captured.
- Restored the readiness check in the canonical order-creation RPC, before it creates or reuses an order. The finalizer's independent readiness check remains in place.

A source-contract regression assertion was added to `tests/site-studio/test-mode-publish-flow-contract.test.js` to check the canonical checkout readiness guard, project advisory lock, and valid dollar-quote delimiter.

The stale lock-order comment was also corrected to say publication -> billing -> project. The Test Mode webhook wrapper was also moved onto the shared user -> project -> order lock hierarchy, and null webhook digests are now rejected. These are source-only corrections. They have not been executed in CI, PGlite, disposable PostgreSQL, Testing001, or Production.


## Test Mode webhook lock-order correction

The prior `complete_site_test_payment_from_webhook` wrapper (defined in the earlier verified-payment migration) locked the payment-order row and webhook-event row before calling the canonical finalizer. The finalizer acquires the per-user advisory lock, then project advisory lock, then payment-order row. A concurrent browser verification could therefore hold user lock while waiting for the order row as the webhook held the order row while waiting for user lock.

The canonical migration now replaces the webhook wrapper so it:
1. Reads the order's owner/project association without locking.
2. Acquires the per-user deletion advisory lock and rechecks Auth/deletion/suspension state.
3. Acquires the project advisory lock.
4. Locks and revalidates the order row.
5. Inserts/locks the webhook event row, validates event identity and payload digest, then invokes the same canonical finalizer.
6. Persists duplicate-delivery counters and processed markers only in the same transaction as successful finalization.

The replacement also explicitly rejects a null payload SHA-256 digest. A static regression assertion checks the lock ordering. This is source-level remediation only; two-session webhook-vs-verifier and webhook-vs-deletion tests remain mandatory.

## Additional unresolved functional mismatch: paid renewal / expired-trial checkout

The canonical finalizer in `20261129220000` explicitly supports:
- converting an exact expired, still-published 24-hour trial in place;
- restoring an exact expired, paused trial without changing its retained publication version or original `published_at`;
- exact paid-order retry without extending the paid term.

However, the replacement `create_site_test_payment_order` function in that same migration currently:
- requires `site_projects.status = 'draft'`;
- rejects any existing `site_billing_accounts` row;
- rejects any existing `site_publications` row;
- rejects an existing paid order.

That means the current checkout RPC cannot create/reuse the payment order needed to reach the finalizer's trial-conversion or paused-trial-restoration branches. The earlier `20261129120000_site_test_payment_expired_entitlement_renewal.sql` and `20261129180000` versions had a `private.site_test_payment_entitlement_renewable` path and broader renewal eligibility. The canonical replacement has not carried that behavior forward.

**Release blocker:** do not treat paid renewal or expired-trial recovery as end-to-end functional until the checkout RPC is reconciled with the finalizer's accepted states. The fix must preserve the user deletion lock -> project advisory lock -> canonical row lock order, owner checks, exact plan/amount/duration, provider idempotency, and no-restart/no-period-extension protections. Add tests that call the real checkout RPC for (1) an expired still-published trial, (2) an expired paused trial, (3) an expired paid entitlement, and (4) stale/ambiguous payment evidence. Do not weaken the finalizer's strict trial-only predicates.

## Other lock-boundary observations

- The canonical publish/unpublish helpers take the per-user account-write guard and project advisory lock before their row writes.
- The canonical expiry worker uses a non-locking candidate scan, then per-user advisory lock, rechecks Auth/deletion state, project advisory lock, and publication -> billing -> project row locks. This is the intended direction and corrects the installed Testing001 billing-first worker, but still needs two-session PostgreSQL tests.
- The first-publication trial claim function is replaced in `20261129180000`; it uses the owner-keyed claim row but does not independently acquire the per-user advisory lock. Its safety therefore depends on every path that can cause first publication already holding the shared per-user lock. The normal authenticated publish helper does so, but privileged direct DML is still granted on project/publication tables in Testing001. The direct-DML caller inventory and revocation plan remain open.
- The canonical migration's opening expiry lock-order comment was corrected to publication -> billing -> project to match the executable worker.



## Fresh Testing001 live baseline and migration-ledger reconciliation

A read-only comparison of Testing001's current function definitions and migration ledger confirms that the 15 same-name migrations listed in `SITE_STUDIO_NOV29_MIGRATION_SEQUENCE_AUDIT.md` are not merely theoretical collisions: the corresponding objects are already installed.

Current Testing001 function characteristics:
- `public.create_site_test_payment_order` currently calls `private.site_test_payment_entitlement_renewable` and `private.site_preview_publishing_release_ready`, but does not yet take the new project advisory lock.
- `public.complete_site_test_payment_order` currently calls the renewal helper and Preview readiness gate, but does not yet take the new advisory lock hierarchy.
- `public.complete_site_test_payment_from_webhook` currently has no advisory-lock protocol.
- `public.expire_site_publication_entitlements` still uses `FOR UPDATE SKIP LOCKED` and has no user/project advisory lock.
- `private.claim_site_account_trial` checks Preview readiness but does not independently take the user advisory lock.
- `public.prepare_site_asset_deletion` already takes the per-user advisory lock and checks the durable deletion job.

Testing001 readiness/config snapshot:
- `public_enforcement_enabled=true`
- `private_asset_delivery_enabled=true`
- `preview_publishing_enabled=true`
- `private.site_preview_publishing_release_ready() = true`
- `public.site_public_asset_delivery_is_enabled() = true`
- `private.site_publication_release_ready() = false`
- Legacy bucket `site-studio-assets`: public, 5 MiB cap.
- Preview-private bucket `site-studio-assets-private`: private, 3 MiB cap, JPEG/PNG/WebP/AVIF allowlist.

This explains why the current Preview-specific gate can be ready while the legacy publication gate remains false. It also makes the duplicate 29160000 bucket-guard migration particularly dangerous: it redefines `public.site_public_asset_delivery_is_enabled()` to inspect the legacy bucket, which would make the currently true private-asset delivery gate false. The later 29180000 migration redefines that function against the private bucket. These conflicting definitions must be reconciled into one forward migration; do not apply either 29160000 file blindly.

The pending canonical migration's replacement checkout function also removes the live renewal-helper call and rejects any billing/publication history. Its replacement finalizer does not retain the earlier paid one-time renewal path. That is a behavior regression relative to the installed Testing001 implementation, in addition to the trial checkout mismatch already described. Keep paid renewal explicitly blocked until the canonical checkout and finalizer preserve a reviewed, strict renewal contract and tests prove it.



## Installed expiry worker runtime observation

The active Testing001 cron jobs remain:
- `site-entitlement-expiry`: every minute, calling `public.expire_site_publication_entitlements()`.
- `dimw-expire-site-billing-grace-periods`: every five minutes, calling `public.expire_site_billing_grace_periods()`.

A read-only 24-hour snapshot of `cron.job_run_details` showed 1,440 successful runs for the site-entitlement expiry job and 288 successful runs for the grace-expiry job, with no non-success status returned for those two jobs in that window. This indicates the jobs are executing, but it does **not** prove deadlock freedom or correct entitlement outcomes. The installed site-expiry function still has the previously documented billing-first `FOR UPDATE SKIP LOCKED` lock order, so the concurrency release blocker remains despite successful scheduler runs.

## Privileged direct-DML boundary remains wider than the pending migration closes

A fresh read-only privilege query confirms Testing001 still grants `service_role` INSERT/UPDATE/DELETE on:
- `public.site_projects`
- `public.site_publications`
- `public.site_drafts`
- `public.site_versions`

It grants no direct DML on `public.site_billing_accounts`. The `authenticated` role has no direct INSERT/UPDATE/DELETE on the inspected five tables.

The canonical 29220000 migration revokes service-role direct DML only on `site_publications` (retaining SELECT). It does not revoke direct DML on `site_projects`, `site_drafts`, or `site_versions`. This leaves privileged paths that can bypass the shared user/project advisory-lock protocol or mutate a draft/version while publication is being finalized. Do not assume the publication-only revoke completes the boundary.

The current repository Edge Function source inventory found payment, webhook, reconciliation, deletion, and asset-delivery flows using guarded RPCs for Site Studio writes; `site-public-asset` reads project/publication/version rows but does not write them. This does not prove there are no external scripts, dashboard operators, or other service-role callers. Before revoking remaining grants, inventory all actual callers (including account deletion and administrative recovery), then either route them through guarded RPCs or document a tightly constrained exception. Add tests proving service-role direct DML denial for every table whose writes must be RPC-only.

## Lexical source scan after corrections

A read-only scan of all 18 Nov 29 SQL files now finds:
- no bare `AS # Follow-up: canonical Test Mode checkout and migration source corrections

Date: 2026-11-29  
Branch: `fix/razorpay-testing001-preview-cors`

## Source corrections made

A line-by-line scan of all 18 Nov 29 migration files found one malformed PL/pgSQL dollar-quote delimiter in `20261129220000_site_test_payment_canonical_finalizer.sql`:

- `public.create_site_test_payment_order` opened its function body with `AS $` and closed it with `$;`.
- A bare dollar sign is not a valid PostgreSQL dollar-quote delimiter. This would make the migration fail to parse before it could install the canonical checkout function.
- Corrected both delimiters to `$function$` / `$function$;`.

A second fail-closed omission was found in the same replacement function:

- The prior `20261129180000` implementation checked `private.site_preview_publishing_release_ready()` before creating/reusing a provider order.
- The replacement `20261129220000` implementation omitted that pre-check, although the finalizer still checked readiness after payment verification.
- That gap could allow checkout/provider-order creation while publication readiness is false, only for the finalizer to reject after the provider payment is captured.
- Restored the readiness check in the canonical order-creation RPC, before it creates or reuses an order. The finalizer's independent readiness check remains in place.

A source-contract regression assertion was added to `tests/site-studio/test-mode-publish-flow-contract.test.js` to check the canonical checkout readiness guard, project advisory lock, and valid dollar-quote delimiter.

The stale lock-order comment was also corrected to say publication -> billing -> project. The Test Mode webhook wrapper was also moved onto the shared user -> project -> order lock hierarchy, and null webhook digests are now rejected. These are source-only corrections. They have not been executed in CI, PGlite, disposable PostgreSQL, Testing001, or Production.


## Test Mode webhook lock-order correction

The prior `complete_site_test_payment_from_webhook` wrapper (defined in the earlier verified-payment migration) locked the payment-order row and webhook-event row before calling the canonical finalizer. The finalizer acquires the per-user advisory lock, then project advisory lock, then payment-order row. A concurrent browser verification could therefore hold user lock while waiting for the order row as the webhook held the order row while waiting for user lock.

The canonical migration now replaces the webhook wrapper so it:
1. Reads the order's owner/project association without locking.
2. Acquires the per-user deletion advisory lock and rechecks Auth/deletion/suspension state.
3. Acquires the project advisory lock.
4. Locks and revalidates the order row.
5. Inserts/locks the webhook event row, validates event identity and payload digest, then invokes the same canonical finalizer.
6. Persists duplicate-delivery counters and processed markers only in the same transaction as successful finalization.

The replacement also explicitly rejects a null payload SHA-256 digest. A static regression assertion checks the lock ordering. This is source-level remediation only; two-session webhook-vs-verifier and webhook-vs-deletion tests remain mandatory.

## Additional unresolved functional mismatch: paid renewal / expired-trial checkout

The canonical finalizer in `20261129220000` explicitly supports:
- converting an exact expired, still-published 24-hour trial in place;
- restoring an exact expired, paused trial without changing its retained publication version or original `published_at`;
- exact paid-order retry without extending the paid term.

However, the replacement `create_site_test_payment_order` function in that same migration currently:
- requires `site_projects.status = 'draft'`;
- rejects any existing `site_billing_accounts` row;
- rejects any existing `site_publications` row;
- rejects an existing paid order.

That means the current checkout RPC cannot create/reuse the payment order needed to reach the finalizer's trial-conversion or paused-trial-restoration branches. The earlier `20261129120000_site_test_payment_expired_entitlement_renewal.sql` and `20261129180000` versions had a `private.site_test_payment_entitlement_renewable` path and broader renewal eligibility. The canonical replacement has not carried that behavior forward.

**Release blocker:** do not treat paid renewal or expired-trial recovery as end-to-end functional until the checkout RPC is reconciled with the finalizer's accepted states. The fix must preserve the user deletion lock -> project advisory lock -> canonical row lock order, owner checks, exact plan/amount/duration, provider idempotency, and no-restart/no-period-extension protections. Add tests that call the real checkout RPC for (1) an expired still-published trial, (2) an expired paused trial, (3) an expired paid entitlement, and (4) stale/ambiguous payment evidence. Do not weaken the finalizer's strict trial-only predicates.

## Other lock-boundary observations

- The canonical publish/unpublish helpers take the per-user account-write guard and project advisory lock before their row writes.
- The canonical expiry worker uses a non-locking candidate scan, then per-user advisory lock, rechecks Auth/deletion state, project advisory lock, and publication -> billing -> project row locks. This is the intended direction and corrects the installed Testing001 billing-first worker, but still needs two-session PostgreSQL tests.
- The first-publication trial claim function is replaced in `20261129180000`; it uses the owner-keyed claim row but does not independently acquire the per-user advisory lock. Its safety therefore depends on every path that can cause first publication already holding the shared per-user lock. The normal authenticated publish helper does so, but privileged direct DML is still granted on project/publication tables in Testing001. The direct-DML caller inventory and revocation plan remain open.
- The canonical migration's opening expiry lock-order comment was corrected to publication -> billing -> project to match the executable worker.

 / `$;` function delimiters;
- no odd-count dollar-quote tags in any migration;
- exactly one top-level `COMMIT;` in each file;
- the canonical webhook wrapper's user -> project -> order -> event lock sequence appears in source.

This is only a lexical/source-integrity scan. It is not PostgreSQL parsing, migration replay, PGlite execution, or concurrency validation. In particular, the renewal-checkout mismatch described above remains unresolved.

## Verification and safety boundary

- Source files and migration definitions were read from the branch only.
- The two source corrections and one static test assertion were committed to the existing PR branch.
- No tests were executed; the added assertion is not claimed to pass.
- No SQL, migration, grant, Storage, Auth, account, billing, payment, cron, Edge Function, CI, deployment, or merge operation was performed.
- PR #2 remains draft/open/unmerged.
