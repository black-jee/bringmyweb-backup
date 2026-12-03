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


## Section 2 — Superseding correction after tracing the complete 18:00–22:00 chain

**The candidate timestamp sequence in Section 1 is withdrawn. Do not use it for renaming or replay.** It stopped too early and would have left a later full-function replacement in control.

### Canonical payment finalizer wins over the earlier text patches

The exact source review of `20261129180000_site_studio_preview_private_asset_bucket.sql` confirms that it replaces all three trial/payment functions again, including `public.complete_site_test_payment_order`. The later `20261129220000_site_test_payment_canonical_finalizer.sql` replaces checkout/finalization once more and is the authoritative final implementation. Consequently:

- `20261129130000_repair_paid_trial_publication_finalization.sql` is a transient text patch. Its changes are overwritten by later full function definitions and must not be treated as the durable repair.
- `20261129150000_repair_expired_trial_paid_order_recovery.sql` is also a transient text patch. The canonical finalizer supersedes it.
- The canonical finalizer itself contains explicit handling for an expired exact 24-hour trial in both states: still-published `trialing` converts in place, and expiry-worker-paused `paused` restores the retained publication/version in place. It rejects stale payment/subscription/cancellation references and malformed trial timestamps. Existing PGlite coverage in `tests/site-studio/test-mode-payment-ledger-pglite.test.ts` exercises paused-trial restoration, already-published trial conversion, replay identity and malformed historical references.
- This does **not** establish support for renewal after an already-paid one-time entitlement has expired. The canonical finalizer explicitly rejects a paid retry whose derived entitlement period has already expired and requires reconciliation for other paid billing states. Treat expired paid-term renewal as a distinct unresolved product/payment rule; do not confuse it with expired free-trial recovery.

The right action is not to move the old text patches after the canonical migration: their exact anchors target an earlier function body and are not a safe post-canonical patch. Determine from every target migration ledger whether either transient migration was already applied. For a clean future baseline, decide whether to retire these transient source files or preserve them only as historical reconstruction artifacts, with explicit provenance; do not silently replay them as effective finalizer changes.

### The 16:00 release files also need a semantic decision, not just timestamp sorting

The complete sequence shows:

- `29180000_site_studio_preview_private_asset_bucket` creates the dedicated private bucket and defines `private.site_preview_publishing_release_ready()` against that private bucket.
- `29190000_site_studio_preview_publish_activation_switch` adds `preview_publishing_enabled` and tightens that predicate.
- The 18:00 migration also replaces `public.site_public_asset_delivery_is_enabled()` to inspect the private Preview bucket, superseding the 16:00 guard's version that inspected the legacy public bucket.
- `29160000_enable_site_public_entitlement_enforcement` calls the preview readiness predicate and the asset-delivery predicate, so it cannot execute before the 18:00 and 19:00 definitions. It sets `public_enforcement_enabled=true` and performs a data-dependent inventory assertion; keep this rollout operation separately reviewed and last after all required schema/function/ACL/Storage prerequisites.
- `29160000_site_studio_asset_delivery_bucket_guard` checks `site-studio-assets` (the legacy bucket) for `public=false`, while the verified live legacy bucket is intentionally public for compatibility. The later private-preview design uses `site-studio-assets-private`. This 16:00 guard is therefore not simply a harmless prerequisite: its legacy-bucket predicate is incompatible with the known legacy-bucket state and is superseded for the Preview delivery path by the 18:00 migration. Do not apply it without deciding whether its legacy readiness function is still referenced and replacing or retiring it safely.

### Corrected high-level dependency facts (not a final timestamp proposal)

1. The private Preview bucket and owner-scoped Storage policies must exist before Preview readiness can be true.
2. The Preview activation setting/predicate must exist before payment checkout/finalization can pass its Preview gate.
3. The canonical Test Mode finalizer at 22:00 must remain after those Preview readiness definitions. It is the authoritative finalizer and already includes expired free-trial restoration; the two older exact-text repairs are not durable after it.
4. Account-deletion private-asset support and version-asset delete guards must be reconciled with both buckets and the final cleanup manifest before release.
5. The public-entitlement activation side effect must occur only after the complete final public-read predicates, finalizer, bucket predicates, Edge function parity, and published-site inventory checks are validated. Its current 16:00 version prefix is not a safe dependency order.
6. The 16:00 legacy-bucket guard and the 13:00/15:00 transient finalizer patches need explicit disposition. Do not force them into a numbered chain merely to eliminate duplicate prefixes.

No migration filenames, database objects, migration ledgers, flags, Edge Functions, or deployments were changed by this review. Full clean disposable PostgreSQL replay remains outstanding.


## Section 3 — Test filename pins and missing full-chain replay

### Existing test references that must be updated if filenames change

The branch has direct filename references in these tests/scripts:

- `tests/site-studio/public-asset-budget-migration-order.test.js` reads `20261129150000_site_studio_public_asset_abuse_budget.sql`.
- `tests/site-studio/test-mode-payment-ledger-pglite.test.ts` reads the canonical finalizer at `20261129220000_site_test_payment_canonical_finalizer.sql`; it also reads the pre-existing 28 Nov payment migrations and 26 Nov expiry worker.
- `tests/site-studio/expired-trial-publication-lifecycle-pglite.test.ts` reads the 22:00 canonical migration.
- `tests/site-studio/account-deletion-private-assets-migration-contract.test.js` reads `20261129200000_site_studio_account_deletion_private_assets.sql`.
- `tests/site-studio/site-asset-version-delete-guard.test.js` reads `20261129210000_site_studio_version_asset_delete_guard.sql`.
- `tests/site-studio/canonical-finalizer-validation.test.js` reads the 22:00 canonical finalizer.
- `tests/site-studio/billing-migration-history.test.js` pins the applied historical Billing migration names; those are separate from the 29 Nov collisions and must remain unchanged.

A rename plan is incomplete until every exact path reference is updated in the same source change and the relevant tests are run.

### Full-chain integration gap

The payment-ledger PGlite test applies a sequence of historical Test Mode migrations and then loads the 22:00 canonical finalizer. It does not apply the 29 Nov 13:00–19:00 Preview release/bucket/activation migrations. At the readiness-gate assertions it replaces `private.site_preview_publishing_release_ready()` with a test stub returning false and then true. This validates fail-closed finalizer behavior against the predicate contract, but it does not validate the real predicate definition, Storage bucket row/configuration, policy creation, feature flags, or migration ordering together.

The expired-trial lifecycle PGlite test similarly extracts the canonical expiry-worker function from the 22:00 migration; it is a focused function test, not a full migration replay.

**Required additional test before release:** create a disposable PostgreSQL/PGlite integration harness that applies the actual Preview bucket, release-gate, activation-switch, asset-delivery and canonical-finalizer SQL in the proposed dependency order. Supply realistic `storage.buckets`, `storage.objects`, auth, project, publication, version, billing, private settings and role fixtures. Assert:

1. missing/private-bucket misconfiguration keeps readiness false;
2. exact private bucket configuration plus explicit Preview flag enables only the intended Preview gate;
3. the legacy public bucket is not accidentally made private or required to be private for Preview readiness;
4. no payment finalization or publication occurs while readiness is false;
5. canonical finalizer succeeds only after readiness is true and preserves payment idempotency;
6. entitlement enforcement remains disabled until the final activation migration, and activation refuses when any existing published site is incompatible;
7. RLS/Storage policy grants and function ACLs remain least-privilege after the complete sequence.

No test execution is claimed here. No migration filename, test, database object, feature flag, migration ledger, Edge Function, or deployment was changed by this analysis.

### Timestamp-collision operational warning

Four duplicate 14-digit prefixes remain. In particular, lexicographic filename ordering within the 16:00 group places `enable_site_public_entitlement_enforcement` before `site_studio_asset_delivery_bucket_guard`; the former calls readiness functions and enables enforcement, while the latter changes one of those functions. The current 16:00 entitlement migration also predates the 18:00 private Preview bucket and 19:00 Preview switch that define/tighten its Preview readiness dependency. This is a concrete reason not to run the current directory through a migration push, not merely a cosmetic duplicate-prefix issue.


## Section 4 — Testing001 migration ledger cross-check (read-only, 30 Nov 2026)

A fresh read-only `list_migrations` against Testing001 (`vctyqqzedytovfsayqae`) changes the interpretation of the duplicate groups materially. The following logical migration names are ALREADY recorded as applied in Testing001 under earlier, unique versions:

| Current branch file prefix | Current branch migration | Testing001 applied version | Testing001 ledger name |
|---|---|---:|---|
| `29130000` | `site_studio_publish_activation_release_gate` | `20261128192208` | `site_studio_publish_activation_release_gate` |
| `29130000` | `repair_paid_trial_publication_finalization` | `20261128204136` | `repair_paid_trial_publication_finalization` |
| `29140000` | `site_studio_private_asset_release_gate` | `20261128192904` | `site_studio_private_asset_release_gate` |
| `29140000` | `owner_scoped_test_payment_reconciliation` | `20261128204338` | `owner_scoped_test_payment_reconciliation` |
| `29150000` | `site_studio_public_asset_abuse_budget` | `20261128193326` | `site_studio_public_asset_abuse_budget` |
| `29150000` | `repair_expired_trial_paid_order_recovery` | `20261128204724` | `repair_expired_trial_paid_order_recovery` |
| `29160000` | `site_studio_asset_delivery_bucket_guard` | `20261128193640` | `site_studio_asset_delivery_bucket_guard` |
| `29160000` | `enable_site_public_entitlement_enforcement` | `20261128205310` | `enable_site_public_entitlement_enforcement` |
| `29180000` | `site_studio_preview_private_asset_bucket` | `20261128194539` | `site_studio_preview_private_asset_bucket` |
| `29190000` | `site_studio_preview_publish_activation_switch` | `20261128194915` | `site_studio_preview_publish_activation_switch` |

This is not merely a filename collision inside the branch: these branch files have logical migration names already present in the Testing001 migration ledger at older versions. Do NOT rename them to fresh timestamps and reapply them. That would create new ledger entries and replay already-applied DDL/side effects. First compare each branch SQL body to the exact applied migration body using an authoritative archive/backup or a database source that can retrieve the applied definitions. If the bodies are identical, remove the duplicate branch copies from the executable migration directory and retain provenance in a non-executable reconstruction/audit location as appropriate. If they differ, treat them as explicit follow-up migrations with new unique timestamps only after reviewing idempotency, state transitions, data effects, and tests; do not reuse the historical name as if it were the same migration.

### Corrected missing historical bodies

The Testing001 ledger confirms the two applied migration bodies that are absent from the branch are:

- `20261127050231_site_studio_one_time_publishing_orders`
- `20261128064423_site_studio_test_payment_ledger`

Correction: the previously repeated reference to `20261128064423_require_pyq_source_page_before_publish` was incorrect for Testing001. That filename is not in the current branch tree and does not match the Testing001 ledger record. The branch does contain `supabase/validation/site_studio_test_payment_ledger_proposal.sql`, but that is explicitly a validation proposal, not the missing applied migration body and must not be promoted as a reconstruction without evidence.

Testing001 currently reports 110 applied migration records and latest version `20261128205310`. The current branch migration tree count must be compared by both version and logical name, not just total file count. No Testing001 or Production migration was applied during this cross-check.
