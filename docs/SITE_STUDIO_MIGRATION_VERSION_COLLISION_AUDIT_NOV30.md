# Site Studio migration version-collision audit — 30 Nov 2026

## Scope

Read-only source inspection of the eight SQL files sharing four migration versions on `fix/razorpay-testing001-preview-cors`. No migration was applied and no migration filename was changed.

## Findings

### 1. Version 20261129130000 — two distinct changes

- `repair_paid_trial_publication_finalization.sql`: rewrites the Test Mode paid-order finalizer to repair trial-published sites without duplicating publication/version history.
- `site_studio_publish_activation_release_gate.sql`: replaces trial-claim and Test Mode order creation/finalization paths with a database-side release gate.

These are not interchangeable. The release-gate migration's functions must be in place before any activation step. The repair migration's `pg_get_functiondef` anchor assumptions must be replayed against the exact function definition produced by the preceding canonical migrations; it is not safe to assume the two can be applied in either order.

### 2. Version 20261129140000 — owner reconciliation and private asset release gate

- `owner_scoped_test_payment_reconciliation.sql` adds a user-scoped read RPC for the owner's own Test Mode payment reconciliation context.
- `site_studio_private_asset_release_gate.sql` adds `private_asset_delivery_enabled`, defines release predicates, and replaces trial/payment functions with variants that check the release predicate.

The second file's `private.site_publication_release_ready()` currently checks the public-enforcement setting, private-delivery setting, and that `site-studio-assets` is non-public. It does not, in this definition, check the bucket's 3 MiB size limit or allowed MIME types. The later bucket-guard file adds those checks.

### 3. Version 20261129150000 — conflicting definitions of identical budget RPCs

Both files create the same `private.site_public_asset_budget_windows` table and the same three public RPC signatures:

- `public.reserve_site_public_asset_request_budget(uuid, integer, integer)`
- `public.reserve_site_public_asset_bytes(uuid, bigint, bigint, bigint)`
- `public.prune_site_public_asset_budget_windows(integer)`

But the definitions are not equivalent:

- `site_public_asset_proxy_budget.sql` caps each byte reservation at 3,145,728 bytes (3 MiB), and its integration contract explicitly says the handler must reserve the full 3 MiB maximum.
- `site_studio_public_asset_abuse_budget.sql` caps each byte reservation at 5,242,880 bytes (5 MiB).

The bucket-guard migration later requires `storage.buckets.file_size_limit = 3145728` and a specific image MIME allowlist. The 5 MiB version therefore conflicts with the later storage invariant and should not be treated as an interchangeable duplicate. A single canonical 3 MiB budget implementation is the consistent candidate, but the Edge handler integration and every upload path still need proof before activation.

Both budget files explicitly grant the reservation/prune RPCs to `service_role`; their table is RLS-enabled and all table privileges are revoked. Their duplicated version would also make migration history ambiguous even where the later SQL happens to replace the earlier function bodies.

### 4. Version 20261129160000 — activation can precede the stricter bucket guard

- `enable_site_public_entitlement_enforcement.sql` sets `public_enforcement_enabled=true` after checking `private.site_preview_publishing_release_ready()` and `public.site_public_asset_delivery_is_enabled()`, then checks that no existing published site would become ineligible.
- `site_studio_asset_delivery_bucket_guard.sql` replaces both readiness predicates with stricter versions that additionally require the bucket to be non-public, have an exact 3 MiB size limit, and allow the expected image MIME types.

With normal lexicographic filename ordering for equal versions, `enable_site_public_entitlement_enforcement.sql` sorts before `site_studio_asset_delivery_bucket_guard.sql`. More importantly, the activation file's checks are evaluated using whichever function definition exists at that point in the migration sequence. The 20261129140000 predicate does not enforce the 3 MiB cap or MIME allowlist. The later guard cannot retroactively make the earlier activation check safe.

Therefore these two files must not share an ambiguous version or be applied in the current filename order. The strict bucket guard must be installed and independently verified before any enforcement-activation migration is eligible to run. Given the live legacy bucket currently has customer assets and is public, the activation migration remains blocked regardless of filename correction.

## Safe remediation plan (not executed)

1. Preserve the original migration files and the remote migration ledger as evidence; do not rewrite already-applied history.
2. Resolve the duplicate versions into unique, dependency-ordered new migration versions only after the full branch migration graph and live migration history have been reconciled.
3. Keep the 3 MiB budget variant as the only candidate consistent with the later bucket invariant; remove the competing 5 MiB definition from the new unapplied migration set rather than running both. Confirm all Edge upload paths, service-role writes, legacy objects, and proxy code enforce the same cap.
4. Place the strict bucket guard before any entitlement activation step. Do not run the activation migration until the private bucket transition, MIME/size controls, asset proxy integration, current published inventory, and fail-closed tests are verified.
5. Replay the entire ordered migration bundle on disposable PostgreSQL and run real multi-session concurrency tests. PGlite/source-contract checks alone are insufficient.
6. Obtain separate explicit approval before applying reviewed migrations to Testing001. Production remains a later, separately approved step.

## Status

- Source inspection only; no live database changes.
- No migration version was modified in this audit.
- No Edge Function or Storage policy was changed.
- No deployment was triggered.
- PR #2 remains required to stay draft/open/unmerged.


## Follow-up correction: Edge proxy reservation mismatch

A subsequent exact-source inspection found that the current `supabase/functions/site-public-asset/index.ts` already rejects individual objects above 3 MiB, but its separate reservation constant was still 5 MiB. The 3 MiB SQL budget RPC rejects a reservation larger than 3 MiB, so the proxy could return an asset-byte-budget-unavailable response even for a valid 1-byte to 3-MiB object. This is a concrete caller/RPC contract mismatch, not merely a duplicate migration concern.

Source-only correction committed on the branch:
- Shared constants now define the 3 MiB object maximum and make the reservation maximum equal to it.
- The proxy imports both constants and reserves 3 MiB, matching the private bucket and 3 MiB SQL RPC ceiling.
- The proxy's metadata and downloaded-object size checks use the shared 3 MiB constant.
- A Deno test asserts the object limit and reservation ceiling remain equal.

Verification status: exact committed source was fetched back and inspected. The Deno test has not yet been executed. No Edge Function deployment or database change occurred. The active Testing001 Edge Function remains unchanged until the corresponding reviewed SQL and handler release sequence is approved.


## Correction to the proxy-reservation follow-up

The initial follow-up above incorrectly treated the 5 MiB reservation as a defect. Review of the existing PGlite budget test and the current proxy's explicit metadata-race rationale shows the distinction is intentional:

- Maximum object served by the proxy: 3 MiB.
- Conservative byte reservation: 5 MiB, matching the legacy bucket's documented upload ceiling and the 5 MiB SQL budget variant.
- The 3 MiB draft SQL budget variant is incompatible with that caller because it rejects reservations above 3 MiB.

The shared constants refactor is retained, but the reservation constant is 5 MiB and the object-size constant remains 3 MiB. The proxy reserves 5 MiB before download and independently enforces the 3 MiB object limit. The Deno and Node contract tests now assert this distinction. The 5 MiB SQL budget definition is the compatible candidate; the 3 MiB duplicate must not be applied after it or substituted without redesigning the reservation protocol.

Verification boundary: files were fetched back and inspected; no test execution is claimed. The PGlite test itself still requires execution. No live database or Edge Function was changed.


## Migration-directory cleanup: inert 3 MiB proposal

The 3 MiB file `20261129150000_site_public_asset_proxy_budget.sql` explicitly states it is a release-gated proposal, must not be applied independently, and that the then-current Edge handler does not call its reservation RPCs. The active branch handler now does call the reservation RPCs, but its actual contract is Preview entitlement plus a 5 MiB conservative reservation while serving objects up to 3 MiB. The 5 MiB migration is the compatible executable candidate.

To prevent the inert 3 MiB proposal from being mistaken for an executable migration, its complete SQL body was preserved as `supabase/validation/legacy_site_public_asset_proxy_budget_inert.sql` and the timestamped file was removed from `supabase/migrations`. The Node contract test now reads the preserved validation file. No remote migration ledger or live database was modified.

This cleanup does not resolve the other duplicate version groups. A fresh recursive migration-tree scan still finds duplicate timestamps 20261129130000, 20261129140000, 20261129150000, and 20261129160000. The 1500 collision now concerns expired-trial paid-order recovery versus the 5 MiB asset budget. The 1600 bucket guard must precede entitlement enforcement. Do not apply any of these migrations until a dependency-correct unique timestamp plan and disposable replay are complete.


## Dependency-derived execution sequence (source review, not yet applied)

A fresh read of the actual function definitions establishes these dependencies:

1. `site_studio_publish_activation_release_gate` defines the initial trial/payment write gates. It must precede the private-asset gate that replaces those functions.
2. `site_studio_private_asset_release_gate` adds `private_asset_delivery_enabled`, defines `private.site_publication_release_ready()`, and replaces `private.claim_site_account_trial`, `public.create_site_test_payment_order`, and `public.complete_site_test_payment_order`.
3. `repair_paid_trial_publication_finalization` patches the body of `public.complete_site_test_payment_order`. It must run AFTER the private-asset gate, otherwise the latter overwrites the patch.
4. `repair_expired_trial_paid_order_recovery` patches the same finalizer and depends on the paid-trial repair's `trialing` branch shape. It must run after the paid-trial repair.
5. `owner_scoped_test_payment_reconciliation` is independent of those function replacements and can run before the private-asset gate.
6. `site_studio_public_asset_abuse_budget` is independent of the payment-finalizer patches. Its 5 MiB reservation limit matches the Edge caller.
7. `site_studio_asset_delivery_bucket_guard` tightens both `private.site_publication_release_ready()` and `public.site_public_asset_delivery_is_enabled()` with the private bucket, 3 MiB object maximum and MIME allowlist. It must precede entitlement activation.
8. `enable_site_public_entitlement_enforcement` must run last among this set. It checks `private.site_preview_publishing_release_ready()`, calls the now-stricter `public.site_public_asset_delivery_is_enabled()`, enables enforcement, and then verifies every current publication retains entitlement.

Candidate unique timestamp order for a disposable replay (proposed only; not committed to migration filenames):

| Proposed version | Migration |
|---|---|
| `20261129130000` | `site_studio_publish_activation_release_gate` |
| `20261129131000` | `owner_scoped_test_payment_reconciliation` |
| `20261129140000` | `site_studio_private_asset_release_gate` |
| `20261129141000` | `repair_paid_trial_publication_finalization` |
| `20261129142000` | `repair_expired_trial_paid_order_recovery` |
| `20261129150000` | `site_studio_public_asset_abuse_budget` |
| `20261129160000` | `site_studio_asset_delivery_bucket_guard` |
| `20261129161000` | `enable_site_public_entitlement_enforcement` |

This is a dependency plan only. It has NOT been applied to branch filenames, Testing001, Production, or any remote migration ledger. Before renaming files, the full set must be checked against all other branch migrations, and the exact ordered bundle must pass a clean disposable PostgreSQL replay, including the data-dependent entitlement rollout guard. The historical missing migrations still block treating the branch as a complete reconstruction.
