# Site Studio migration release-blocker audit

Status: source review only. No migration was applied and no database setting was changed.

Reviewed against PR #2 branch `fix/razorpay-testing001-preview-cors` on 2026-11-29.

## Blocking findings

### 1. Duplicate migration versions

The branch contains multiple migration files with the same version prefix:

- `20261129130000`: `repair_paid_trial_publication_finalization` and `site_studio_publish_activation_release_gate`
- `20261129140000`: `owner_scoped_test_payment_reconciliation` and `site_studio_private_asset_release_gate`
- `20261129150000`: `site_public_asset_proxy_budget` and `site_studio_public_asset_abuse_budget`
- `20261129160000`: `enable_site_public_entitlement_enforcement` and `site_studio_asset_delivery_bucket_guard`

Supabase migration versions must be unique. Do not run this pending batch until each migration has a unique, dependency-correct version and the migration history has been reconciled.

### 2. Enablement migration depends on functions introduced later

`20261129160000_enable_site_public_entitlement_enforcement.sql` invokes:

- `private.site_preview_publishing_release_ready()`
- `public.site_public_asset_delivery_is_enabled()`
- `public.site_project_has_public_entitlement(uuid)`

The preview readiness function is introduced by later private-bucket / preview-publishing migrations (`29180000` and `29190000`). The enablement migration therefore cannot safely precede those definitions. Its rollout update also enables public enforcement inside the migration transaction, so it must remain a separately reviewed final release action after the entire predicate and inventory are validated.

### 3. Conflicting public asset budget definitions — concrete integration mismatch

The two `29150000` budget migrations define the same table and reservation RPCs but disagree on the maximum `p_bytes` reservation accepted:

- `site_public_asset_proxy_budget`: 3 MiB (3,145,728 bytes)
- `site_studio_public_asset_abuse_budget`: 5 MiB (5,242,880 bytes)

The current `site-public-asset/index.ts` source sets `MAX_ASSET_BYTES` to 3 MiB but `MAX_ASSET_RESERVATION_BYTES` to 5 MiB, and calls `reserve_site_public_asset_bytes` with that 5 MiB reservation before downloading. Therefore, the 3 MiB SQL variant rejects the current handler's reservation and can fail every otherwise-valid asset request. The 5 MiB SQL bound matches the reservation constant; it is not the public upload/object-size limit. Preserve the separate 3 MiB object validation and private-bucket cap.

The same handler calls both reservation RPCs, and the deployed Testing001 `site-public-asset` function was previously verified at ACTIVE version 3 with request/byte budget enforcement. Both budget migration files contain stale/inconsistent integration commentary: the 3 MiB variant says the handler does not call the RPCs, while source inspection confirms it does. Consolidate to one canonical budget migration that accepts the 5 MiB reservation while preserving the 3 MiB asset-size check, and add/retain an integration test that asserts these values stay aligned.

### 4. Legacy and private bucket readiness predicates are inconsistent

`20261129160000_site_studio_asset_delivery_bucket_guard.sql` defines readiness against `site-studio-assets` (the legacy bucket), while `20261129180000_site_studio_preview_private_asset_bucket.sql` creates `site-studio-assets-private` and later replaces delivery readiness to use the private bucket.

The final canonical readiness functions must consistently validate the private bucket for Preview delivery. Legacy-bucket visibility should be a separate, explicit retirement gate after verified asset copy and delivery testing. Do not make the legacy bucket private as part of migration repair.

### 5. Existing live schema drift must be reconciled

Read-only Testing001 inspection found objects that exist live but are not represented by the recorded applied migration history, including the private-asset account-deletion function. The pending account-deletion migration repeats that function definition.

Before applying any pending migration:
- compare each live function, table, policy and setting against its intended migration;
- record which objects are already present and whether their definitions match;
- determine the authoritative migration history without fabricating missing historical SQL;
- test the reconciled migration sequence against a disposable database.

### 6. Additional review still required

- Compare the same-version migrations at `29130000` and `29140000` for duplicate object creation and dependencies; the repeated publishing RPC definitions were confirmed to differ only in their readiness-gate expression.
- Verify the `29110000` entitlement/settings and `29100000` trial-claim definitions against the live schema and earlier migrations.
- Review the version asset-delete guard against the full set of Storage policies and the account-deletion service-role cleanup path.
- Verify that every release-gate function has the intended ACL, fixed search path, and fail-closed behavior.
- Confirm the active public asset Edge Function actually enforces request/byte budgets before any budget rollout.


### 7. Release-gate migrations redefine the same publishing RPCs in stages

The duplicate-version issue hides a second order-sensitive chain:

- `20261129130000_site_studio_publish_activation_release_gate.sql` defines `private.claim_site_account_trial`, `public.create_site_test_payment_order`, and `public.complete_site_test_payment_order` with a `public_enforcement_enabled` check.
- `20261129140000_site_studio_private_asset_release_gate.sql` redefines those same three RPCs and changes the gate to `private.site_publication_release_ready()`. In that migration, the readiness function checks the legacy `site-studio-assets` bucket.
- `20261129160000_site_studio_asset_delivery_bucket_guard.sql` redefines the readiness and public asset-delivery predicates again, still against the legacy bucket, now with the 3 MiB/MIME checks.
- `20261129180000_site_studio_preview_private_asset_bucket.sql` creates the private bucket and redefines the trial/payment RPCs again to depend on `private.site_preview_publishing_release_ready()`, which validates `site-studio-assets-private`.
- `20261129190000_site_studio_preview_publish_activation_switch.sql` adds the preview-publishing setting and redefines the final preview readiness predicate.

These are not independent additive migrations: later files replace the same executable functions from earlier files. The final intended behavior depends on preserving the entire dependency order. The enablement migration at `29160000` is especially unsafe because it attempts to turn public enforcement on before the private-bucket and preview readiness chain exists. Keep all rollout flags false until the final definitions and their ACLs are present and verified.

The `29140000` release-gate migration also duplicates the trial/payment RPC bodies from `29130000`; this duplication increases the chance that a security fix made to one definition is omitted from a later replacement. A canonical repair should avoid unnecessary full-function copies and isolate the final release predicate behind one stable, tested gate.


### 8. Repeated trial/payment RPC definitions differ only by their release-gate expression

A complete source comparison of all three definitions of each publishing RPC in the `29130000`, `29140000`, and `29180000` migrations found that the function bodies are identical after normalizing the single release-gate condition:

- `private.claim_site_account_trial`
- `public.create_site_test_payment_order`
- `public.complete_site_test_payment_order`

The first migration checks `public_enforcement_enabled`; the second checks `private.site_publication_release_ready()`; the final migration checks `private.site_preview_publishing_release_ready()`. Once that one condition is normalized to the final preview readiness predicate, all three full function definitions compare equal, including owner authorization, trial-claim idempotency, payment-order reuse/reconciliation, exact captured-payment repair checks, and publication finalization.

This narrows the risk: there is no source evidence in these three versions of separate payment/business-logic drift inside the RPCs. However, the final gate still depends on the private bucket and preview readiness objects being created and configured first. Preserve the final gate, install its dependencies before any RPC can pass it, and keep enablement flags off until the final release review. The duplicate timestamp and migration dependency problems remain blockers.

### 9. Repository-wide migration inventory and available local test path

A complete recursive tree inventory at this branch head found 104 SQL migration files. Four version prefixes are duplicated, all in the Nov 29 pending batch:

- `20261129130000` — 2 files
- `20261129140000` — 2 files
- `20261129150000` — 3 files
- `20261129160000` — 2 files

No other duplicate version prefixes were found in the 104-file inventory. This confirms the collision set is finite, but does not make the pending batch safe: each file still needs a unique version and dependency-resolved ordering.

The repository already documents a safe disposable local Supabase path in `docs/LOCAL-SUPABASE-PAYMENT-VALIDATION.md`: Docker-backed `npx supabase start`, `npx supabase db reset`, then the focused npm payment validation suite. The package scripts also include PGlite SQL tests for billing, entitlements and public asset budgets. However, that documented workflow explicitly says this ChatGPT session has no checked-out repository, Docker daemon, local Supabase CLI or PostgreSQL runtime. No local replay or PGlite test has been executed in this session. The manual GitHub Actions workflow remains unrun pending explicit approval.

Do not claim the candidate migration sequence passes until a real disposable database replay and the relevant PGlite/SQL tests have produced recorded successful output.


### 10. Later release-gate migration overwrites two paid-publication recovery repairs

This is a newly confirmed ordering hazard in the pending migration batch:

- `20261129130000_repair_paid_trial_publication_finalization.sql` rewrites the existing `public.complete_site_test_payment_order(text,text,integer,text)` definition. It adds safe handling for a site already published on its 24-hour trial, validates an already-applied paid entitlement on replay, and converts only the exact trial-only billing row to the verified paid entitlement without creating a second publication/version.
- `20261129150000_repair_expired_trial_paid_order_recovery.sql` further rewrites that finalizer to permit recovery from the exact expired `paused` trial-only billing row, while still requiring the exact previously verified payment/order references.
- `20261129180000_site_studio_preview_private_asset_bucket.sql` later uses `CREATE OR REPLACE FUNCTION` to replace the same payment finalizer with a complete definition that contains neither repair's added markers/branches. It retains the separate verified-paid-order repair path, but not the published-trial conversion or paused-expired-trial recovery behavior from those two repair migrations.
- `20261129190000_site_studio_preview_publish_activation_switch.sql` does not redefine the payment finalizer, so the 29180000 body remains the final definition if this sequence is applied as written.

The 29130000 and 29150000 repair migrations are dynamic source-rewrite patches anchored to the function definition that exists at their execution time. The later 29180000 full replacement can erase those patches. The 29130000 timestamp also collides with another migration, so its relative order is currently undefined/invalid until the collision is resolved.

**Required remediation:** compose the paid-trial and expired-trial recovery behavior into one canonical final `complete_site_test_payment_order` definition that also uses `private.site_preview_publishing_release_ready()`. Do not rely on the current dynamic patch migrations remaining effective before a later full replacement. Add disposable-database regression cases for: first paid conversion of a trial-published site; idempotent retry after entitlement already applied; exact expired paused trial recovery; rejection of unrelated paused billing rows; preservation of the original publication/version on repair; and rejection of mismatched payment IDs/amount/currency. Recheck function ACLs and fixed search path on the final definition.


### 11. Exact composition requirements for the canonical payment finalizer

A second pass inspected the complete finalizer body in `29180000` and checked every literal anchor used by the two repair migrations against that body. The repairs cannot safely be replayed as-is after the 29180000 replacement:

- The 29130000 repair's existing-publication early-return anchor is present, and its draft/version/publication/order/return anchors are mostly present. Its billing-condition anchor is not present because the 29180000 finalizer uses a different `v_verified_paid_repair` / `site_test_payment_entitlement_renewable(...)` structure. A blind dynamic replacement would fail at that anchor and roll back the repair transaction.
- The 29150000 repair's original `billing_status = 'trialing'` anchor is absent from the 29180000 finalizer. It therefore cannot extend the final function to expired paused trials by running unchanged after 29180000.
- The final 29180000 function currently requires a billing row to pass `private.site_test_payment_entitlement_renewable(...)` unless it is already an active paid row. That predicate path does not implement the explicit exact trial-only-row conversion introduced by the 29130000 repair.

The canonical finalizer should be composed directly from the 29180000 body, retaining its strict order/payment validation, owner-scoped project lock, private preview readiness gate, Test Mode lane gate, and verified-paid-order repair. Then integrate the recovery cases as a single explicit billing-state decision before the entitlement update:

1. **Already-paid replay:** accept only the same verified order/payment IDs and every paid entitlement field matching the immutable order and original paid timestamp; set an idempotent-replay flag and do not extend the billing period.
2. **Trial-published conversion:** accept only a `trialing` billing row with non-null `first_published_at`, `trial_ends_at = first_published_at + interval '24 hours'`, and every paid/subscription/period field still null. Preserve the original trial timestamps. Set an already-published flag only after verifying the project's current publication belongs to the same project and owner.
3. **Expired-trial recovery:** permit `paused` only when `trial_ends_at <= statement_timestamp()` and the row satisfies the same exact trial-only/no-payment/no-subscription/no-paid-period predicates. Reject any paused row with payment/subscription references, a missing/altered trial window, or an unrelated billing state.
4. **New paid-only purchase:** retain the existing path for a project with no billing row and no publication; do not grant a free trial.
5. **Other existing billing states:** fail closed unless an explicitly reviewed renewable-entitlement rule authorizes that exact state. Do not broaden the generic renewable predicate to make the two recovery cases pass.

For cases 2 and 3, do not require a new draft if a valid same-owner publication already exists. Do not create a new `site_versions` row, replace the current publication version, change `published_at`, or create a second publication. Update only the exact billing row with the verified paid entitlement and the existing payment-order row; return the preserved publication timestamp. For cases 1 and 2/3, ensure the order transition is idempotent and a retry cannot extend the period or duplicate publication. The paid period should be derived from one stable `paid_at`/transaction timestamp and immutable order duration, not recalculated on each retry.

The original 29130000 repair also replaces the order's `updated_at` with `statement_timestamp()` and returns `coalesce(v_published_at,v_now)`. Since the 29180000 body initializes `v_now := statement_timestamp()`, preserve the original publication timestamp explicitly for the recovery cases; keep the order timestamp semantics consistent and test them rather than mechanically copying the patch text.

**Required regression matrix (disposable database only):**

| Scenario | Expected result |
|---|---|
| New paid-only purchase, no billing/publication | One paid entitlement and one publication/version |
| First paid conversion of valid trial-published site | Paid entitlement; original publication/version/timestamp unchanged |
| Exact retry after trial conversion | Idempotent success; no period extension or extra version |
| Exact expired paused trial-only recovery | Paid entitlement; no republish; original publication timestamp preserved if retained |
| Paused row with any payment/subscription/paid-period reference | Reject |
| Trial row with non-24-hour or missing trial timestamps | Reject |
| Active row with mismatched plan, amount, currency, payment ID, order ID, period, or paid timestamp | Reject |
| Different provider payment ID or amount/currency than immutable order | Reject |
| Project/publication/version owner mismatch | Reject |
| Readiness gate false or Test Mode lane disabled | Reject before entitlement/publication mutation |

Also assert final function metadata and grants: `SECURITY DEFINER`, empty `search_path`, no `PUBLIC`/`anon`/`authenticated` execute, intended `service_role` execute only; run the complete Site Studio SQL tests and disposable migration replay. These are requirements, not tests already executed.


### 12. Expiry worker unpublishes the existing publication; recovery must restore it in place

Inspection of `public.expire_site_publication_entitlements(timestamptz,integer)` in `20261126104738_site_studio_entitlement_lifecycle.sql` exposed an additional state transition that the recovery design must account for:

- At trial expiry, the worker changes the billing row to `paused`.
- It changes the existing `site_publications.is_published` value to `false` (it does not delete the publication row or its `version_id`).
- It changes the project status to `draft`.
- The existing `site_versions` row and publication's original `published_at` remain available for recovery.

This means the existing 29130000 paid-trial repair's lookup for an already-published publication does **not** identify an expired site: it filters to `pub.is_published = true`. The 29150000 patch only broadens the billing status predicate from `trialing` to `trialing/paused`; it does not add a recovery branch for the existing unpublished publication row. With the final 29180000 function, the normal draft path then creates a new `site_versions` row and upserts the publication to that new version. That is not a faithful restoration of the original trial-published site and violates the requirement to preserve its original version.

**Canonical recovery behavior must distinguish two existing-publication states:**

- A still-published trial site: verify the existing publication row is published and its version/project/owner bindings all match; convert only the exact trial-only billing row and leave publication/version/timestamps untouched.
- An expired paused trial site: require the exact expired trial-only billing row; lock and verify the existing publication row even though `is_published=false`; verify its existing version belongs to the same project and owner; restore that same publication row by setting `is_published=true` and the project back to `published`; do not insert a version or replace `version_id`; preserve the original `published_at`. Update the exact billing row and verified order atomically.

If the publication row or matching version is missing, duplicated, or owner/project-mismatched, fail closed and require manual reconciliation rather than silently building a new publication from the latest draft. The draft may have changed since the original publication; using it would create a different public artifact under a recovery path.

Add regression coverage that first publishes a trial site, runs the expiry worker with a controlled future timestamp, asserts billing is paused/project draft/publication false while the original version and timestamp remain, then finalizes the exact verified payment and asserts the same publication ID, version ID, and `published_at` are restored. Also test missing/mismatched publication/version rejection and ensure a retry leaves version count and publication identity unchanged.


### 13. Existing SQL tests do not exercise the payment-finalizer recovery lifecycle

I inspected the current Site Studio SQL test files in the branch:

- `site_studio_public_entitlement_enforcement.test.sql` checks catalog state, RLS policies, function metadata, execution grants, and the expiry worker's signature/permissions. It does not create a trial publication, execute expiry, or call the paid-order finalizer.
- `site_studio_security.test.sql` checks table security, owner policies, storage policies, and account-deletion function contracts. It does not exercise trial/payment recovery.
- `site_studio_account_trial_claim.test.sql` checks trial-claim ledger/function metadata and grants. It does not test paid conversion or expiry recovery.
- `site_studio_one_time_orders.test.sql` targets the separate `site_publishing_orders` API contract and catalog permissions. It is not a behavioral test for `private.site_test_payment_orders` or `public.complete_site_test_payment_order(text,text,integer,text)`.

Consequently, the newly identified expiry-to-paused-to-republish behavior is currently specified but not covered by an executable SQL behavioral regression in these test files. Catalog assertions cannot prove the transaction updates the correct publication/version rows or preserves timestamps under retry.

**Required addition:** create a dedicated transactional pgTAP test file for the finalizer using isolated fixtures and controlled timestamps. It must exercise the actual SQL transitions (not only search function source text), include both the still-published trial and expiry-paused trial paths, verify exact provider order/payment evidence, and assert row identity/version/timestamp preservation before and after retry. Include negative cases for unrelated paused rows, altered trial windows, wrong payment IDs/amount/currency, and owner/project/version mismatches. Run it only in disposable local Supabase/PostgreSQL, never Testing001 or Production. Until this test exists and passes with a full migration replay, the finalizer is not validated.


### 14. The generic renewable predicate is too broad for trial-only recovery, and paid retries need a stable timestamp

Further inspection of `20261129120000_site_test_payment_expired_entitlement_renewal.sql` found that `private.site_test_payment_entitlement_renewable(...)` treats an expired `trialing/paused` row as renewable when the 24-hour timestamps match, `last_payment_at` is null, and `razorpay_subscription_id` is null. That predicate does **not** require the other trial-only fields to be empty: `billing_plan_id`, `razorpay_order_id`, `razorpay_payment_id`, `razorpay_plan_id`, `razorpay_subscription_status`, `billing_period_start`, and `billing_period_end`. The finalizer currently delegates all existing billing rows to this generic predicate. A malformed or partially populated paused trial row could therefore pass the generic renewable check even though the recovery contract requires rejection.

**Canonical finalizer rule:** handle `trialing` and `paused` rows in a dedicated exact-trial branch before considering the generic renewable predicate. Require every paid/order/subscription/period field to be null, the immutable 24-hour window to be exact, and the correct expiry state. If either trial status fails any exact predicate, reject it; never fall through to the generic predicate. Keep generic renewal only for its explicitly supported paid-entitlement states.

A second implementation detail affects safe idempotency: the finalizer currently initializes `v_now := statement_timestamp()` and derives billing period start/end from that value. A recovery implementation must capture one stable `v_paid_at` for the order: for a newly verified `created` order, use the transaction's verification timestamp and persist it to `private.site_test_payment_orders.paid_at`; for an already-paid order, derive the entitlement period from its persisted `paid_at` (with a separately reviewed legacy fallback only when evidence supports it). Compare an already-applied entitlement against that stable timestamp, not a fresh `statement_timestamp()`, and never extend the paid period on retry. The existing 29130000 dynamic patch compares period fields with the fresh `v_now`, so its replay semantics need correction in the composed canonical definition.

**Additional negative tests:** trialing/paused rows with any non-null payment/order/plan/subscription/period field must reject, including the case where `last_payment_at` and `razorpay_subscription_id` remain null but another reference is populated. Verify the persisted `paid_at` is reused on retry and that `billing_period_start`, `billing_period_end`, and `last_payment_at` remain byte-for-byte/timestamp-equal.


### 15. Reuse the existing PGlite payment harness carefully; it is not yet a trial-lifecycle regression

The repository already has `tests/site-studio/test-mode-payment-ledger-pglite.test.ts` and `supabase/validation/site_studio_test_payment_ledger_proposal.sql`. The test builds a deliberately isolated QA ledger fixture, then applies a sequence of historical payment migrations. It verifies order creation, provider-order idempotency, captured-payment evidence, paid-entitlement creation, publication, webhook replay, and legacy paid-order repair for a draft site.

That test does **not** currently construct the real trial lifecycle: its initial project is an unpublished draft, it does not create a trial billing row or a trial publication/version, and it does not call `expire_site_publication_entitlements`. It therefore cannot verify preservation/restoration of an existing publication/version after expiry. The QA ledger proposal also installs a fixture publication guard, so the new lifecycle regression must explicitly isolate its own fixture/guard behavior rather than accidentally testing against a blocked publication trigger.

**Implementation plan for the next test change:** create a separate PGlite regression (or a clearly isolated second scenario in a new file) with the production table shapes for billing, payment orders, projects, drafts, versions, and publications; load the actual expiry worker and canonical finalizer definitions; set a controlled timestamp; and exercise the expiry transition and exact paid recovery. Assert the same publication primary key, version ID, version number, document, and original `published_at` survive, while the project and publication return to published state. Assert the order's persisted `paid_at` anchors the paid period on first finalization and every retry. Negative tests must prove trial rows with any non-null payment/order/subscription/period reference fail closed. The test must not use the QA fixture publication guard for the target project, and it must not connect to Testing001 or Production.

This test should be added before composing the production migration so the desired semantics are executable first. Until then, the current PGlite payment test is useful coverage for draft-to-paid publication and order idempotency, but it is not evidence that expired-trial recovery works.


**Progress update (source committed; execution still pending):** added `tests/site-studio/expired-trial-publication-lifecycle-pglite.test.ts`. It loads the actual `expire_site_publication_entitlements` function body from the lifecycle migration, runs it against isolated PGlite table fixtures, and asserts that expiry pauses billing, drafts the project, unpublishes the existing publication, and preserves the original publication/version identity, version number, document, and `published_at` across an idempotent second expiry call. The test is included in `test:billing-sql-runtime`. This is deliberately only the expiry half of the lifecycle: it does **not** yet call the payment finalizer or prove restoration after payment. The new test has not been executed; no CI workflow was triggered.

## Safe remediation sequence

1. Freeze migration execution and release-flag changes.
2. Produce a unique, ordered migration inventory and reconcile live schema drift.
3. Consolidate duplicate timestamp files into one canonical migration per version.
4. Consolidate budget SQL to accept the 5 MiB reservation while retaining the 3 MiB object-size and bucket limits, then test SQL and Edge integration together.
5. Order private bucket creation and readiness function definitions before any dependent release gate.
6. Keep enablement as a final, separately approved operation; verify published-site availability and private asset delivery first.
7. Compose both paid-trial recovery repairs directly into the 29180000 finalizer; the existing dynamic text-rewrite patches are not reusable unchanged after that full replacement. Preserve the exact in-place publication restoration semantics in section 12 as well as the billing-state and security branches from section 11.
8. Add a separate PGlite trial-expiry lifecycle regression as specified in section 15; compose the finalizer with the exact trial-only predicate and stable persisted paid timestamp required by section 14; then test the entire sequence on disposable PostgreSQL and inspect actual test output before requesting a Testing001 migration approval.

## Execution record

- Source files inspected only.
- No SQL migration applied.
- No database writes or release flags changed.
- No Storage object or bucket setting changed.
- No CI workflow triggered.
- No deployment or merge performed.


### 16. Read-only Testing001 finalizer audit confirms the recovery gap is live

A fresh read-only query of Testing001 inspected the installed
`public.complete_site_test_payment_order(text,text,integer,text)` definition,
function security metadata, and execution privileges. It returned:

- `SECURITY DEFINER` enabled.
- Function configuration `search_path=""`.
- `anon` execute: false.
- `authenticated` execute: false.
- `service_role` execute: true.

The live function contains the later trial-repair declaration markers and the
`trialing/paused` exact-trial predicate inside the **already-paid-order repair**
branch. That is not sufficient to recover the normal first payment finalization:
a `created` order does not set `v_verified_paid_repair`, so it follows the
generic `site_test_payment_entitlement_renewable(...)` path instead of an
explicit exact trial-only conversion. The paused recovery predicate also does
not locate and lock the retained unpublished publication/version row. The
subsequent draft path can therefore create a new version and replace the old
publication rather than restore it.

The live function does use `paid_at` (then `checkout_verified_at`, then a
fresh timestamp fallback) for the already-paid repair branch, but the ordinary
created-order path still starts from a fresh `statement_timestamp()`. This
does not establish the stable paid-time semantics required for all first
finalizations and retries.

A separate read-only migration-history query returned no rows for versions
beginning `20261129`. This confirms none of the Nov 29 migration versions is
recorded as applied in Testing001 at the time of this check; it does not prove
that no individual objects were manually created or replaced outside migration
history.

**Disposition:** this is a confirmed live release blocker, not just a
repository-only concern. Do not apply any Nov 29 migration or enable any
release flag until the canonical finalizer and lifecycle regression are
complete and reviewed. No database state was changed by these queries.


### 17. Read-only schema and provider-verification contract confirmed for the canonical finalizer

A read-only Testing001 information_schema.columns query confirmed the exact live table fields needed by the finalizer:

- private.site_test_payment_orders has immutable order identity and pricing fields (id, project_id, owner_user_id, plan_id, amount_minor, currency, duration_days), provider references/status (provider_order_id, provider_payment_id, status, verification_status), and timestamps including checkout_verified_at, webhook_received_at, webhook_processed_at, paid_at.
- public.site_billing_accounts includes all trial-only and paid-entitlement markers: billing_status, first_published_at, trial_ends_at, billing_plan_id, amount_minor, currency, pricing_version, razorpay_order_id, razorpay_payment_id, razorpay_subscription_id, razorpay_plan_id, razorpay_subscription_status, billing_period_start, billing_period_end, grace_ends_at, last_payment_at, cancellation_requested_at, cancelled_at.
- public.site_publications is keyed by project_id and retains version_id, owner_user_id, is_published, published_at; public.site_versions carries id, project_id, owner_user_id, version_number, document.

The Testing001 query was read-only; it did not alter schema, rows, or migration history.

The Edge verification contract was also inspected in the repository. verify-site-test-payment checks the supplied payment ID against Razorpay's fetched payment and requires exact provider order ID, amount, INR currency, status=captured and captured=true before invoking the service-role-only finalizer. reconcile-site-test-payment-order independently locates the exact receipt/order, requires a unique captured payment, validates amount/currency/order linkage, and only then invokes the same finalizer. The finalizer must retain these independent provider checks as a prerequisite; a SQL caller-supplied ID is not itself proof of capture.

Timestamp consequence: the checkout verifier does not populate checkout_verified_at before calling the finalizer in the inspected Edge source. The finalizer therefore must persist one canonical paid_at at the first successful verified finalization, using the best already-persisted provider/webhook evidence available and a single transaction timestamp only as the final fallback. On every replay, it must use the already-persisted paid_at and verify the entitlement period against that value. Do not use a new statement timestamp to extend the period.

Canonical implementation gate: do not copy the old dynamic text-rewrite migrations. Replace the complete function body once, retaining the current input validation, row locks, readiness gate, Test Mode lane gate, draft/release validation for new purchases, service-role-only execution, and already-paid exact-reference repair. Add explicit branches for (a) new paid-only purchase, (b) valid still-published 24-hour trial conversion, (c) exact expired paused-trial publication restoration, and (d) idempotent already-applied replay. Any malformed billing references, ambiguous/missing/mismatched publication or version, owner mismatch, or invalid period must raise and leave all rows unchanged.

Outstanding work: the canonical function migration and its dedicated PGlite lifecycle test have not yet been authored or executed. This section records the verified table/Edge contract only; it is not approval to apply SQL or operate payments.


### 18. Canonical-finalizer composition review: the historical repair patches are insufficient as a final migration

A second source-level review of the actual 29180000 finalizer and the 29130000/29150000 dynamic repairs confirms these patches cannot be promoted unchanged:

1. The 29180000 baseline finalizer still treats a first verified `created` order with any billing row exclusively through the generic renewable predicate. The explicit trial-only branch from 29130000 only modifies the already-paid repair section, so it does not fix first-payment trial conversion.
2. The 29130000 paid-order retry comparison derives `billing_period_start`, `billing_period_end`, and `last_payment_at` from `v_now`, which the baseline initializes from `statement_timestamp()`. That is not a stable retry anchor. A replay after the original transaction will compare against a different timestamp unless the canonical function first loads and reuses the persisted order `paid_at`.
3. The 29150000 patch only broadens the billing-state predicate from `trialing` to `trialing/paused`. It does not restore the retained unpublished publication row or validate its exact version. This leaves the paused-trial recovery publication behavior unresolved.
4. The baseline's generic renewal helper accepts `trialing/paused` rows without proving that all billing/order/payment/plan/subscription/period fields are null. The finalizer must use a stricter exact trial-only predicate before any renewal fallback and reject malformed rows.
5. The baseline selects a latest registered draft and creates a new version before upserting the publication. That is appropriate for a new paid-only draft purchase, but must be skipped for both a still-published trial conversion and an expired paused-trial restoration. Those two branches must preserve the existing publication primary key, version_id, version document, version number, and original published_at.

**Implementation boundary:** do not attempt another dynamic `pg_get_functiondef` text replacement. Author one complete canonical function definition in a uniquely versioned migration, with branch-specific validation and explicit return behavior. Keep the function `SECURITY DEFINER`, `search_path=''`, and service_role-only execution. The migration must not change payment lane settings, release readiness, storage settings, or any customer rows during installation.

**Test boundary:** the existing expiry PGlite test is valuable but only exercises the expiry worker. The finalizer regression must run the actual canonical function against isolated PGlite fixtures, with stubs for the release-ready and lane settings helpers, and must prove both success paths and fail-closed cases. At minimum it must assert exact publication/version identity and timestamp after paused recovery, exact entitlement timestamp fields after retries, and unchanged rows after each rejected malformed-reference or owner-mismatch case. No test or CI workflow has been run for this composition review.


### 19. Expiry lifecycle regression was not wired into the main billing SQL test command

A follow-up inspection of the current `package.json` found that
`tests/site-studio/expired-trial-publication-lifecycle-pglite.test.ts` was
listed under the standalone `test:asset-budget-runtime` command, but not
under `test:billing-sql-runtime`. The repository's `prebuild` chain invokes
`test:billing-sql-runtime`, not `test:asset-budget-runtime`. Therefore the
main prebuild path did not include this lifecycle regression.

**Source correction committed:** the expiry lifecycle test is now also included
in `test:billing-sql-runtime`. The test remains unexecuted; this wiring change
does not establish that the test passes. No CI workflow was run.

The next lifecycle test must still load and execute the actual canonical payment
finalizer in an isolated PGlite database. The current expiry-only test proves
retention during expiry, not paid recovery or publication restoration.


### 20. Payment timestamp contract and canonical finalizer branch design

A targeted read of both Edge Function callers confirms that the current RPC contract
passes only the provider order ID, provider payment ID, expected amount, and INR
currency. The checkout verifier independently fetches the payment and requires
the exact payment ID, exact order ID, exact amount/currency, `status='captured'`,
and `captured=true` before invoking the finalizer. The reconciliation path must
retain the same provider re-fetch and exact-capture checks. Neither caller passes
the provider's `created_at` timestamp to SQL, and no such timestamp is persisted
on the payment-order row by these callers.

Therefore the canonical SQL function must not pretend that it has an authoritative
provider capture timestamp. For a first successful finalization it should choose
one database timestamp once (prefer an already persisted `paid_at`, then
`checkout_verified_at`, otherwise one transaction-stable timestamp), write that
value to `paid_at`, `checkout_verified_at`, `billing_period_start`, and
`last_payment_at` consistently, and derive `billing_period_end` from that same
anchor plus the immutable order duration. Every subsequent retry must use the
persisted `paid_at`; it must never recompute a new period from the retry time.
If a row is already marked paid but has no usable persisted anchor, fail closed
rather than manufacturing a new term.

The finalizer's state machine must distinguish four cases before writing:
1. **New paid-only purchase:** no billing row and no publication history; create
   the entitlement and a new registered-draft version/publication.
2. **Expired but not-yet-paused trial:** exact 24-hour trial metadata, no payment,
   order, plan, subscription, period, grace, or cancellation references; existing
   publication must still be published and its exact version must match project
   and owner. Convert billing in place and leave publication identity/version/
   `published_at` untouched.
3. **Expired paused trial:** same strict trial-only metadata, but project is draft
   and the retained publication row is unpublished. Lock and validate that exact
   publication and version, restore `is_published=true` and project status only,
   preserve `version_id` and original `published_at`, and do not consult the
   latest draft or insert a version.
4. **Previously finalized paid order:** require exact order/payment/plan/amount/
   currency/period/last-payment identity and a matching live publication. Return
   idempotently without extending the period or creating a version. A paid row
   with incomplete or contradictory artifacts must enter a separately constrained
   repair path or fail closed; it must not fall through to new-purchase logic.

The generic `site_test_payment_entitlement_renewable` helper is intentionally not
sufficient for these branches: its trial predicate is only a broad eligibility
test and does not validate all null payment/subscription/period references or
publication/version identity. The canonical finalizer must perform its own
row-locked, branch-specific checks before any billing write.

**Validation boundary:** this is source analysis and an implementation contract,
not an applied migration or a test result. The live Testing001 finalizer remains
unchanged. The next implementation should be a single full-function replacement
plus an isolated PGlite test that executes that exact migration and the expiry
worker; static string assertions are not an acceptable substitute for the
behavioral lifecycle test.


### 21. Canonical finalizer implementation and isolated lifecycle regression added (not executed)

Added pending migration
`20261129220000_site_test_payment_canonical_finalizer.sql`. It replaces the
complete finalizer in one function definition and preserves the existing
signature, SECURITY DEFINER posture, empty search path, and service-role-only
execute grant. It retains the preview-release and Test Mode gates and leaves
independent Razorpay captured-payment verification to the Edge callers.

The function now distinguishes:
- New paid-only purchase with no billing/publication history.
- Strict expired trial conversion while the original publication remains live.
- Strict expired paused-trial recovery by updating the retained publication row
  in place, preserving its exact version pointer and original `published_at`.
- Exact paid-order retry, which checks the stored payment, plan, amount,
  currency, billing period and live publication and returns without extending
  the period or creating another version.
- Constrained legacy paid-row repair only for a clean draft with no billing or
  publication history, or one of the strict trial-only states. An expired paid
  period or contradictory billing artifacts fail closed.

For first finalization, one transaction-stable timestamp is written as the
order's `paid_at` / `checkout_verified_at` and used for billing period start
and last-payment time. Retries use the persisted `paid_at`. Trial conversion
rejects stale payment/order/subscription/period/grace/cancellation references.

The existing Test Mode PGlite test now loads this exact pending migration and
the actual expiry worker definition. Added behavioral assertions cover:
- New paid-only purchase and existing paid-order retry (existing coverage).
- Published expired-trial conversion preserving publication/version identity.
- Expiry worker pausing and unpublishing the exact original trial publication.
- Paid recovery restoring that same publication/version and original timestamp.
- Retry preserving the exact paid-period anchor and period end.
- Rejection of a paused trial row containing a stale payment-order reference.

**Not yet proven:** neither the SQL migration nor the extended PGlite test has
been executed. No CI workflow was run. Additional matrix cases (all malformed
trial fields, every active-entitlement mismatch, owner mismatch, disabled
readiness/Test Mode gates, and provider mismatch at the Edge boundary) remain
to be added or verified before this migration can be considered releasable.
Do not apply it to Testing001 or Production based on source review alone.


### 22. Finalizer hardening follow-up

The canonical migration was tightened after checking the actual Edge callers and
the existing order-state transitions:
- A first-time finalization now requires a `created` order whose
  `verification_status` is `pending`; an already-paid retry requires the
  exact verified payment ID and a persisted `paid_at`.
- The immutable plan/amount/duration tuple is revalidated in the finalizer,
  even though the ledger table also has a corresponding check constraint.
- Exact paid retries additionally verify the absence of subscription, grace,
  and cancellation metadata and reject a period that has already expired.
- Trial-only conversion also requires `cancel_at_period_end=false`.

The Edge verification and reconciliation callers independently fetch the
Razorpay payment/order and check captured status, exact provider IDs, amount,
and currency before invoking the RPC. The SQL function does not treat caller
parameters as independent proof of capture.

These checks are source-reviewed only. The expanded PGlite suite remains
unexecuted, and no CI workflow or database migration was run.


### 23. Canonical finalizer release-gate and ownership regression coverage

Extended the same PGlite behavioral test with additional direct calls to the
canonical SQL function:
- Replaces the Preview readiness test double with `false` and asserts the
  finalizer rejects before entitlement/publication work.
- Disables the singleton Test Mode lane and asserts the finalizer rejects.
- Creates an order whose owner differs from the referenced project's owner
  and asserts the finalizer refuses to publish that project.

These are test-source additions only. They have not been executed. Remaining
high-value cases include active-paid retry artifact mismatches (each immutable
field independently), publication/version owner and project mismatches,
malformed trial timestamps and cancellation metadata, invalid provider payment
reference, and SQL/runtime execution against the complete disposable schema.


### 24. Publication identity and malformed-trial regression coverage

Added further source-level PGlite cases:
- Reject a publication row whose owner differs from the payment order/project owner.
- Reject a publication whose version belongs to a different project and owner.
- Reject an expired paused-trial row whose first-publication timestamp is
  missing or whose trial duration is not exactly 24 hours.
- Corrected the active-paid amount-mismatch assertion to expect the explicit
  paid-order reconciliation error emitted by the canonical finalizer.

These cases exercise the actual canonical function once the isolated suite is
authorized and run. They have not been executed; no CI workflow or live
database operation was performed.


### 25. Exact finalized publication identity is now part of the payment ledger

The canonical migration now adds nullable `finalized_version_id` and
`finalized_published_at` fields to the private payment-order ledger, with a
pair-consistency check. On first successful finalization, the exact published
version ID and original publication timestamp are persisted on the paid order.
An idempotent retry now requires both values to match the currently published
row in addition to the exact paid entitlement/payment tuple. This prevents a
later version substitution or timestamp rewrite from being accepted as an
unchanged retry.

The PGlite test now mutates the publication version pointer and publication
timestamp independently, asserts each retry is rejected, and restores the
original fixture values before continuing the webhook assertions. This is
source-only coverage; SQL/PGlite execution remains pending explicit approval.


### 26. Reject pre-existing payment evidence on a created order

A finalizer review found that a ledger row marked `created` / `pending` could
still carry a non-null provider payment ID, `paid_at`, or
`checkout_verified_at`. Accepting such a row would let stale or contradictory
payment evidence influence the first trusted finalization timestamp and weaken
the distinction between an unverified order and a verified paid order.

The canonical function now rejects any of those three fields when the order is
still `created` / `pending`. The first successful finalization uses the
transaction timestamp as its stable paid-period anchor and persists the
provider payment identity and verification timestamps atomically.

Added a PGlite regression for a created/pending order with a pre-existing
provider payment ID. The test and migration remain unexecuted; no SQL was
applied and no CI workflow was run.


### 27–30. Superseded lock-order investigations

These sections record intermediate source revisions. Their original lock-order
claims are superseded by section 31 below. In particular, the earlier
billing → publication → project order and the initial sequential expiry-worker
implementation are not the current canonical protocol. The current source
uses a shared project advisory lock for checkout, publication, unpublication,
finalization and expiry, then uses publication → billing → project row locks
for finalization and expiry. See section 31 for the current design and its
remaining verification requirements.

### 31. Unified publication and account-deletion lock protocol — source mitigation added, runtime proof outstanding

The first-publication AFTER trigger locks the billing row after the publication
row is already held. The earlier billing → publication → project ordering
could deadlock with concurrent publication changes.

The canonical migration now uses two transaction-scoped advisory locks in a
fixed hierarchy: the per-user lock used by account-deletion preparation,
then a project-scoped lock shared by checkout, publication, unpublication,
payment finalization and expiry. The supported authenticated publication
RPCs acquire the per-user lock through private.is_active_account_for_write()
before the project lock. Authenticated direct DML on site_publications
remains revoked.

Finalization and expiry then lock publication → billing → project, matching
the AFTER trigger. Expiry candidate discovery is non-locking; it excludes
accounts with a pending deletion job, takes the user lock, rechecks Auth and
deletion-job state, then takes the project lock and locks/rechecks the rows.
The service-role finalizer takes the same user lock as account-deletion
preparation and rejects deleted, suspended or deletion-pending accounts
before locking the project/order rows. This prevents Auth user cascades from
racing in-flight publication/payment writes.

This is a source-level mitigation, not a proven concurrency result. Static
source assertions have been added, but no tests have been executed and no
real two-session PostgreSQL regression test has been run. Review all
privileged service-role/direct SQL publication writers before treating the
protocol as complete. No live SQL migration has been applied.


### 32. Close the privileged direct-publication DML bypass

A read-only privilege inspection of Testing001 confirmed that `service_role`
had direct INSERT, UPDATE and DELETE privileges on `public.site_publications`,
while authenticated users had none. The first-publication trigger explicitly
recognizes service-role calls, so a direct privileged SQL writer could bypass
the guarded RPCs and acquire publication/billing locks without first taking the
per-user and project advisory locks. This left a gap in the section 31 lock
protocol even though the reviewed Edge payment callers use the trusted RPCs.

The canonical pending migration now revokes all direct table privileges from
`service_role` and restores SELECT only. The SECURITY DEFINER publication and
payment RPCs execute as their owner and retain their intended write capability.
A static regression assertion was added. This is source-only: no privilege
change was applied to Testing001, and the static test has not been run. Before
migration approval, verify all legitimate privileged publication writes use
the guarded RPCs and validate the revocation against the disposable schema.


### 33. Account-deletion barrier and lock lifecycle source audit

A source-level audit of the actual account-deletion Edge Function, shared
deletion workflow, and four SQL migrations confirms the following sequence:

1. `prepare_account_deletion` acquires
   `pg_advisory_xact_lock(hashtextextended(user_id::text, 0))`, creates the
   durable `private.account_deletion_jobs` row, and performs its relational
   cleanup in the same transaction.
2. `private.is_active_account()` treats that job row as an account-write
   barrier. Authenticated Site Studio writes that call
   `private.is_active_account_for_write()` acquire the same per-user advisory
   lock and then reject the account while the job exists.
3. `prepare_site_asset_deletion` reacquires the same user lock, requires the
   prepared job, inventories both legacy and private Site Studio buckets, and
   persists the paths on the job row.
4. The Edge workflow removes payment-evidence and Site Studio objects before
   calling `auth.admin.deleteUser`. If Auth deletion reports an error, it
   confirms the identity is definitely missing before proceeding.
5. Only after Auth removal is confirmed does it call
   `complete_account_deletion_storage` to clear the durable job. A retry after
   Auth removal uses the stored manifests through
   `resume_account_deletion_storage`, rather than rebuilding paths from
   cascaded rows.

The per-user lock key is textually consistent across account-deletion
preparation, Site Studio write guards, private-asset manifest preparation,
and the canonical payment finalizer/expiry worker. The persistent job row,
not a transaction lock held across network Storage calls, is the barrier
between those calls.

Important boundary: `complete_account_deletion_storage` itself does not take
the advisory lock. The inspected Edge caller invokes it only after Auth
removal has been confirmed; the SQL function is service-role-only. This
ordering is therefore a required invariant. Any alternate caller that clears
the job while the Auth identity still exists would invalidate the write
barrier and must be prohibited or separately guarded.

No runtime/concurrency test was run, no SQL was applied, and no Edge Function
was redeployed. This source audit narrows the outstanding privileged-writer
review; it does not establish deadlock freedom.


### 34. Deployment platform decision — Render remains an optional temporary path

Render is an approved deployment option when it is useful for validation or
for a temporary deployment. This does not mean the project is permanently
moving from Vercel to Render, nor does it authorize a deployment. Keep the
existing Render service available as an option, with automatic deployment
disabled. Every actual deployment still requires the user's explicit,
deployment-specific approval. Do not create additional Render services,
workers, cron jobs, or paid infrastructure without separate approval.


### 35. Legacy live publishing lane is outside the canonical lock protocol

A read-only inspection of the live Testing001 function definitions and ACLs
found that the older Razorpay publishing lane remains materially different
from the newer Test Mode finalizer described in section 31.

**Legacy finalizer and webhook path**
- `public.complete_site_publishing_order(text,text,integer,text)` locks
  `private.site_publishing_orders` first, then reads/updates
  `public.site_billing_accounts`. It does not acquire the per-user advisory
  lock, the project-scoped `site-test-payment:` advisory lock, or explicitly
  lock publication → billing → project in the canonical order.
- Its paid-order replay checks payment ID, amount and currency, then reads the
  billing period end without validating the full entitlement/publication
  identity. Its first-finalization path marks the order paid and upserts the
  billing row, but does not itself coordinate with account deletion or the
  publication trigger's billing-row lock hierarchy.
- `complete_site_publishing_order_from_webhook` serializes the webhook event
  row and then calls the same legacy finalizer. The webhook wrapper therefore
  inherits the finalizer's lock-order and deletion-barrier gaps; event-row
  serialization does not solve them.

**Legacy checkout and expiry paths**
- `create_site_publishing_order` calls
  `private.is_active_account_for_write()`, which provides the per-user
  account-write barrier, then locks the project row with `FOR UPDATE`.
  It does not take the shared project advisory lock used by the canonical
  protocol. It subsequently locks/inserts the private order row.
- `expire_site_publication_entitlements` uses a CTE that selects billing
  candidates `FOR UPDATE SKIP LOCKED`, then updates billing, publication,
  and project rows in that order. It does not first acquire/recheck the
  per-user deletion barrier or shared project advisory lock, and its row-lock
  order conflicts with the first-publication AFTER trigger, which holds the
  publication row before locking billing. This is a concrete deadlock-risk
  path, not a proven deadlock occurrence.
- The legacy attach/fail/mark-unknown/reconciliation-context helpers mutate
  the private order ledger but do not themselves acquire the shared
  per-user/project lock hierarchy. They need to be classified and made
  consistent with the final order-state protocol; reconciliation context
  must also be reviewed for owner scoping and intended service-role-only use.

**Live ACL evidence**
- In Testing001, the legacy finalizer, webhook finalizer, expiry worker,
  attach/fail/mark-unknown and reconciliation-context functions were
  executable by `service_role` and `postgres`; the checkout RPC was
  executable by `authenticated`, `service_role`, and `postgres`.
  The inspected routine-privilege view showed no `PUBLIC`, `anon`, or
  `authenticated` execute grant on the service finalizer/webhook/expiry
  helpers.
- The live Testing001 table grants still gave `service_role` direct
  INSERT/UPDATE/DELETE (and other table privileges) on
  `public.site_publications` and `public.site_projects`. It had SELECT
  only on `public.site_billing_accounts`. Authenticated had SELECT only on
  these three public tables.
- This means section 32's pending migration revocation for direct
  `site_publications` DML has not been applied to Testing001. Even after
  that revocation, direct privileged writes to `site_projects` remain a
  separate writer path requiring inventory and lock-protocol review. The
  live billing table grants did not show direct service-role DML.

**Required remediation before calling the lock protocol complete**
1. Bring the legacy finalizer and webhook wrapper into the same canonical
   per-user → project advisory-lock hierarchy and publication → billing →
   project row-lock order, with Auth/deletion-job rechecks before entitlement
   mutation. Preserve exact paid-order idempotency and never extend a period
   on replay.
2. Rework expiry candidate processing to discover candidates without row
   locks, then acquire/recheck the per-user lock, acquire the project lock,
   and lock/recheck publication → billing → project rows. Do not retain the
   current billing-first `SKIP LOCKED` sequence.
3. Audit every legacy ledger helper and Edge caller for order-row lock
   ordering, owner scoping, account-deletion behavior, and retry semantics.
4. Inventory all service-role Edge functions and SQL callers that write
   `site_projects`, `site_publications`, or `site_billing_accounts`.
   Revoke direct privileged table DML where supported guarded RPCs exist;
   otherwise document and test the exact trusted writer contract.
5. Add behavioral SQL tests and a real two-session PostgreSQL concurrency
   regression for publication-vs-expiry, publication-vs-finalization,
   deletion-vs-finalization, and concurrent webhook/checkout retries.

This is a read-only live-definition/ACL audit plus source analysis. No SQL,
ACL, payment, account, or storage state was changed. No migration was applied,
no CI or runtime test was run, and no deployment occurred. The live
Testing001 state is not evidence that the pending section 32 revocation or
section 31 canonical lock changes are installed.


### 36. Site editor, trial-claim, and agreement writer inventory

A further read-only Testing001 function/trigger/ACL inspection classified the
main Site Studio mutation functions. This section complements the legacy
payment-lane audit in section 35; it is not a claim that every Edge caller or
every SQL statement in the repository has been exhaustively traced.

**Authenticated editor mutation RPCs**
- `private.create_site_draft_internal` calls
  `private.is_active_account_for_write()` before inserting a project and
  draft. That helper takes the canonical per-user advisory transaction lock
  and checks the durable account-deletion barrier. The function does not
  acquire a project lock because it creates a new project.
- `private.save_site_draft_internal` calls the same per-user guard, performs
  an owner/revision/package-bound draft update, then updates the owning
  project timestamp. It does not take the project-scoped advisory lock.
- `private.publish_site_version_internal` calls the per-user guard, locks
  the owner-bound draft row, creates a version, upserts the publication row,
  and updates the project. Its publication write fires the AFTER publication
  trigger, which locks billing. It does not take the shared project advisory
  lock and does not explicitly lock the project row before publication.
- `private.unpublish_site_internal` calls the per-user guard, updates the
  publication row (therefore acquiring publication row lock), then updates
  the project. It does not take the shared project advisory lock or explicitly
  lock billing. These are authenticated execute grants on the private
  functions; the functions still enforce `auth.uid()` ownership internally.

The editor functions therefore participate in the per-user deletion barrier,
but publish/unpublish do not yet participate in the shared project-level
serialization protocol introduced for the canonical payment lane. A publish
operation's effective row-lock sequence includes draft → publication →
billing (trigger) → project. This needs to be reconciled with finalizers and
expiry workers; do not simply add a project row lock at the beginning without
reviewing the complete hierarchy and trigger behavior.

**Trial claim and first-publication trigger**
- `private.claim_site_account_trial` serializes the single owner claim through
  the owner-keyed claim row and validates that the requested project belongs
  to `auth.uid()`. When no claim exists, it calls
  `private.is_active_account_for_write()` before checking prior billing or
  publication history and inserting the immutable 24-hour claim.
- Its existing-claim idempotency branch returns the existing claim before
  calling the account-write guard. The inspected first-publication trigger is
  reached through the guarded authenticated publish RPC, which already took
  the user advisory lock. Any direct/service-role caller of the trigger or
  claim primitive must preserve that ordering.
- `private.create_site_billing_trial_on_first_publication` is an AFTER
  INSERT/UPDATE trigger on `public.site_publications`. It validates
  project/version owner binding and locks the billing row `FOR UPDATE`.
  It does not independently take the project advisory lock. The trigger's
  billing lock is the source of the publication → billing order that conflicts
  with the legacy billing-first expiry worker described in section 35.

**Billing-agreement acceptance**
- `public.record_site_billing_agreement` is SECURITY DEFINER and has
  EXECUTE grants to `service_role` and `postgres` only in Testing001.
  It validates the supplied project/owner pair against `site_projects`,
  locks the matching billing row, checks eligible billing/tax state, and
  inserts an immutable agreement record. It does not acquire the per-user
  deletion lock or project advisory lock. Because it is service-role-only,
  its Edge caller must be verified to authenticate the initiating user,
  derive rather than trust the owner/project pair, and reject accounts with
  a deletion job before calling it. Its billing-row lock must be included in
  the final lock-order review.
- The admin entitlement monitor and manual reminder functions inspected in
  this pass are read-only with respect to projects/publications/billing; the
  reminder inserts a notification record only. They are not publication
  writers.

**Observed grants and trigger facts**
- The editor internal functions have EXECUTE grants to `authenticated`
  and `postgres`; the private trial claim is executable by `postgres`
  only. The billing-agreement RPC is executable by `service_role` and
  `postgres` only. No anon/PUBLIC execute grants appeared in the inspected
  privilege rows.
- Testing001 has an AFTER INSERT and AFTER UPDATE trigger on
  `public.site_publications` invoking
  `private.create_site_billing_trial_on_first_publication()`, and a BEFORE
  UPDATE trigger on `public.site_billing_accounts` enforcing immutable
  trial timestamps.

**Next review requirements**
1. Trace the exact public wrapper RPCs and Edge Function callers for each
   private editor function, plus all service-role callers of
   `record_site_billing_agreement`. Verify caller identity, ownership
   derivation, and account-deletion checks at the boundary.
2. Decide and document one hierarchy for editor publish/unpublish, billing
   agreement, legacy and Test Mode finalizers, and expiry. Include draft,
   publication, billing, and project row locks as well as both advisory locks.
3. Audit direct service-role DML on `site_projects` and
   `site_publications`; retain only explicitly justified writers and route
   all other mutations through guarded RPCs.
4. Add runtime tests for account deletion racing with publish/unpublish and
   agreement acceptance, plus publication-vs-expiry/finalization lock order.

This is read-only inspection of Testing001 function definitions, grants, and
triggers. No database or source behavior was changed in this audit step; no
migration, CI, runtime test, deployment, payment, Auth, or Storage operation
was performed.


### 37. Billing-agreement writer boundary and deployed Edge caller check

A read-only check of the active Testing001 Edge Function inventory and the
deployed `billing-subscription-preflight` source clarifies the
`record_site_billing_agreement` concern from section 36.

**Deployed preflight is explicitly read-only and fail-closed**
- Active Edge Function `billing-subscription-preflight` is deployed with
  JWT verification enabled. It validates the bearer token with Supabase Auth,
  obtains the authenticated user ID from the verified user, and checks
  account activity and project ownership before reading billing state.
- It does not call `record_site_billing_agreement`, does not write an
  agreement row, and does not start a Razorpay customer/subscription/payment.
  Its response always includes blockers for terms-document review, tax
  approval, adult representative verification, and agreement recording not
  implemented. It returns `canStartCheckout: false`.
- The active Testing001 Edge Function inventory contains the legacy
  publishing-order, payment-verification, webhook, and reconciliation
  endpoints, but no separately named billing-agreement recording endpoint.
  The inspected preflight is therefore not a caller for the agreement RPC.
  This is an inventory/source check, not proof that no external trusted
  operator could invoke a service-role RPC.

**Agreement RPC is a latent privileged mutation**
- `public.record_site_billing_agreement` is SECURITY DEFINER and has
  EXECUTE only for `service_role` and `postgres` in the inspected
  Testing001 grants. It accepts project ID and owner ID as parameters,
  verifies that they match the project row, locks the billing row, checks
  eligible status and tax treatment, and writes an immutable agreement row.
- The function itself does not derive the owner from `auth.uid()`, does
  not call `private.is_active_account_for_write()`, does not check
  `private.account_deletion_jobs`, and does not acquire the per-user or
  project advisory locks. This is currently fail-closed from ordinary
  authenticated browser callers because they lack EXECUTE, and the deployed
  preflight does not call it. It remains unsafe as a general service-role
  integration contract until a trusted caller is implemented with verified
  user identity, owner/project derivation, deletion-barrier participation,
  and consistent lock ordering.
- Do not implement agreement recording by merely forwarding client-supplied
  `p_owner_user_id` and `p_project_id` through a service-role endpoint.
  The endpoint must authenticate the user, derive the owner from the verified
  JWT, verify project ownership, and have the database function independently
  enforce the owner/deletion/lock contract.

**Public editor wrappers and service-role grants**
- Testing001 grants EXECUTE on the public `create_site_draft`,
  `save_site_draft`, `publish_site_version`, and `unpublish_site`
  wrappers to `authenticated`, `service_role`, and `postgres`.
  Their SQL wrappers are SECURITY INVOKER and delegate to private
  SECURITY DEFINER functions that derive `auth.uid()` and call the
  per-user active-account guard. A service-role JWT has no end-user
  `auth.uid()`; these editor functions therefore fail closed when invoked
  as service_role without an end-user JWT context. This is materially
  different from the agreement RPC, which trusts explicit owner parameters.
- Private `claim_site_account_trial` is executable by `postgres` only in
  the inspected grants; the first-publication trigger invokes it internally
  after the authenticated publish wrapper has acquired the user guard.

**Required follow-up**
1. Keep billing checkout and agreement recording disabled until the reviewed
   agreement document, tax treatment, representative verification, and
   database writer contract are implemented and tested.
2. Before enabling agreement recording, add an authenticated owner-scoped
   wrapper or a narrowly scoped service-only endpoint with verified identity,
   account-deletion barrier, project lock, and audit provenance.
3. Consider revoking service_role EXECUTE from editor wrappers if no trusted
   backend use case requires it; their current internal `auth.uid()` checks
   make service-role-only calls fail closed, but least privilege is preferable.
4. Add tests proving that ordinary authenticated users cannot call the
   agreement writer directly, a mismatched owner is rejected, deletion-pending
   accounts cannot accept an agreement, and duplicate acceptance is
   idempotent.

No agreement was recorded and no billing, account, payment, or database state
was changed. No Edge Function was deployed, no SQL was applied, no CI or
runtime test was run, and no checkout or payment was initiated.


### 38. Live editor lock order and privileged table-write inventory (Testing001 read-only)

A fresh read-only query of Testing001 `pg_proc` definitions and
`information_schema.role_table_grants` identifies the exact live SQL writer
set for `site_projects` and `site_publications`. This section describes the
currently installed database, not the pending migration source.

**Live SQL writer inventory**
- `private.create_site_draft_internal`: inserts a project and draft.
- `private.save_site_draft_internal`: updates the owned draft, then updates
  the project's `updated_at`.
- `private.publish_site_version_internal`: locks the owned draft row,
  inserts a version, inserts/upserts the publication, then updates the project.
  The publication AFTER trigger can lock the billing row before the project
  update occurs.
- `private.unpublish_site_internal`: updates the publication first, then the
  project. It does not explicitly lock the billing row.
- `public.complete_site_test_payment_order`: inserts/updates projects and
  publications as part of the canonical test-payment finalization path.
- `public.expire_site_publication_entitlements`: updates publications and
  projects as part of expiry processing.
- The query found no other installed SQL functions with direct INSERT/UPDATE/
  DELETE statements against these two tables. This is a text-based function
  inventory, not a proof about dynamic SQL, external clients, or non-SQL
  writers.

**The installed editor functions are not yet on the documented shared project lock**
- The live create/save/publish/unpublish internal functions call
  `private.is_active_account_for_write()`, which participates in the
  per-user account-deletion barrier.
- The live publish path locks the draft row, but it does not acquire the
  project advisory lock before publication DML. The AFTER publication trigger
  locks billing, then the function updates the project row.
- The live unpublish path likewise updates publication before project and
  does not acquire the project advisory lock.
- Save updates the draft and then the project timestamp without the project
  advisory lock. This means the section 31 shared project-lock protocol must
  not be described as installed merely because a pending migration defines
  it. The live definitions inspected here still need to be reconciled with
  that migration and verified after an explicitly approved application.
- The first-publication trial claim is invoked inside the publication trigger.
  Its owner-keyed claim row serializes trial claims, but does not replace the
  project advisory lock or the user deletion barrier.

**Current live table privileges are broader than the intended RPC-only boundary**
- `service_role` currently has direct INSERT, UPDATE, and DELETE privileges
  on both `public.site_projects` and `public.site_publications`, as well as
  broad table privileges on `site_drafts` and `site_versions`.
- `authenticated` has SELECT only on the inspected five tables; it has no
  direct DML grants on these tables. Its intended writes go through owner-
  checked RPCs.
- The previously documented pending revocation of direct
  `service_role` DML on `site_publications` is not installed in this
  Testing001 snapshot: the live grants still include INSERT/UPDATE/DELETE.
  Direct `service_role` writes can bypass the RPC-level user/project advisory
  locks unless each privileged caller independently preserves them.
- The live SQL writer inventory does not reveal every Edge Function or
  external service that may use PostgREST table DML. Each service-role
  Edge Function and scheduled worker that writes these tables must be traced
  before revoking grants. In particular, inspect account deletion cleanup,
  legacy publishing reconciliation, test-payment finalization, expiry, and
  any administrative repair paths.

**Release implications and next verification**
1. Treat the installed Testing001 state as still having a privileged direct-
   DML bypass for project/publication tables.
2. Before any migration approval, reconcile the actual live definitions with
   the pending lock-order migration and inspect every service-role table
   writer. A revoke without a complete caller inventory could break cleanup
   or recovery; retaining broad grants leaves a bypass.
3. Add disposable PostgreSQL tests for publish vs expiry, unpublish vs expiry,
   publish vs deletion preparation, and service-role direct-DML denial.
4. After an approved migration in a disposable environment, query the
   installed function definitions and grants again; do not infer installation
   from repository contents or migration history alone.

This was a read-only inspection. No SQL, privileges, Edge Functions, storage,
account, billing, or payment state changed. No CI, runtime test, deployment,
or merge was performed.


### 39. Installed Testing001 expiry worker still uses billing-first row locks

The active cron job and live function definition were inspected directly in
Testing001. This is a material runtime finding that supersedes any assumption
that the section 31 lock-order correction is already installed.

- Active cron job `site-entitlement-expiry` runs every minute and executes
  `public.expire_site_publication_entitlements()`.
- The installed function selects due billing rows with
  `FOR UPDATE SKIP LOCKED`, then updates `site_billing_accounts`, then
  `site_publications`, then `site_projects`.
- The installed first-publication trigger updates/locks billing from the
  publication AFTER trigger. Thus publication writers can hold a publication
  row while waiting for billing, whereas expiry can hold billing while
  waiting for publication. This is a concrete lock-order inversion and a
  credible deadlock risk under concurrent expiry and publish/unpublish. No
  deadlock was induced or observed during this read-only audit.
- The installed expiry function does not acquire the per-user account-
  deletion advisory lock or the project-scoped advisory lock, and its
  candidate selection does not exclude deletion-pending users. It is therefore
  not yet participating in the unified user -> project -> publication ->
  billing -> project-row protocol described by the pending source migration.
- The cron job is active, so this is not merely an unused legacy helper.
  However, no billing rows were changed and no cron job was modified.

**Required action before release**
1. Treat the currently installed expiry worker as a release blocker for
   concurrency/deletion-barrier assurance.
2. Reconcile the pending canonical expiry migration against this exact live
   definition and test it in a disposable PostgreSQL instance with two
   concurrent sessions: expiry vs publish, expiry vs unpublish, and expiry
   vs account-deletion preparation.
3. Only after tests pass and the user explicitly approves a Testing001 SQL
   migration should the live cron target be considered corrected. Re-query
   the function definition and cron job after that approval; do not pause or
   edit the active cron job as an unapproved workaround.

No SQL, cron configuration, billing, publication, project, account, or payment
state was changed. No CI, runtime concurrency test, deployment, or merge was
performed.


## Current migration inventory and ledger status — 1 Dec 2026

A fresh recursive inventory of the current PR head found 125 SQL migrations, all with valid 14-digit prefixes and all 125 prefixes unique. The earlier four duplicate-version groups listed in this historical audit have since been resolved in the branch. Do not treat the old duplicate list as current.

A read-only comparison with Testing001's 131-row migration ledger found 55 exact version/name matches, one same-version name mismatch (`20261124061010`), 69 repository-only version identities and 75 Testing001-only version identities. This is a broad historical identity divergence, not simply a small set of missing source files. Migration names often occur under different timestamps; automated timestamp renaming would risk replay order and duplicate application.

The full-validation workflow remains manual-dispatch only. Its local replay and integration checks have not been run on the latest branch head. The current manual workflow's migration ledger check was clarified to assert version-set parity only; it does not claim name/body parity. Production and Testing001 were not modified during this comparison.
