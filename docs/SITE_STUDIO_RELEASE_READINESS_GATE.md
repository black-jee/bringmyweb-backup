# Site Studio release-readiness gate

Date: 2026-11-29  
Repository: `black-jee/bringmyweb-backup`  
PR: #2 — keep draft/open/unmerged.

## Current decision

**Not ready for deployment or migration.** The branch has source-only improvements, but several live-schema and runtime blockers remain. No Production operation is approved by this document.

## Completed in this continuation

- Reconciled the Nov 29 migration source filenames against Testing001 migration history: 15 names are already applied under older Nov 28 versions; only three names are new.
- Recorded duplicate timestamp collisions and dependency inversion.
- Fixed the canonical Test Mode payment migration's malformed function-body delimiter.
- Restored a Preview readiness check before provider-order creation.
- Replaced the Test Mode webhook RPC with user -> project -> order -> event lock ordering and explicit payload-digest validation.
- Corrected the canonical expiry worker lock-order comment.
- Added static regression assertions for checkout readiness and webhook lock ordering.
- Performed a lexical scan of all 18 Nov 29 SQL files: dollar-quote tags balanced, no bare dollar delimiters, and one transaction commit per file.
- Rechecked Testing001 live function definitions, ACLs, Storage buckets, readiness gates, active cron jobs, and recent cron run statuses.
- Rechecked all current Site Studio Edge Function versions. No Edge deployment was performed.

## Blocking items

1. **Migration reconciliation:** do not replay the 15 already-applied names. Compare installed definitions to intended source and build one forward migration from the actual live state. Resolve the four duplicate prefixes.
2. **Payment renewal regression:** the pending canonical checkout function blocks all existing billing/publication history; the canonical finalizer also does not preserve the previous paid one-time renewal path. Restore a strict, tested renewal contract before claiming expired trial/paid renewal works.
3. **Concurrency:** installed expiry remains billing-first with `FOR UPDATE SKIP LOCKED`; installed webhook finalizer has no advisory-lock hierarchy. Pending source corrects these paths, but no PostgreSQL two-session tests have run.
4. **Privileged DML:** Testing001 service_role still has INSERT/UPDATE/DELETE on projects, publications, drafts, and versions. The pending canonical migration revokes only publication DML. Inventory every service-role caller before broad revocation.
5. **Asset release:** the legacy asset bucket remains public and 5 MiB; the private bucket is private and 3 MiB. Copy-only asset migration has not been executed because Storage object tools are unavailable. Do not privatize/delete legacy objects without a verified copy and explicit approval.
6. **Public asset budget:** deployed Edge v3 uses request/byte reservation RPCs, 3 MiB object cap and 5 MiB reservation cap. Two same-prefix SQL proposals conflict; keep only the definition matching the deployed handler and live 5 MiB reservation function.
7. **Runtime verification:** no PGlite, disposable PostgreSQL, true concurrency, Auth redirect, payment, asset expiry, or account-deletion E2E suite has been executed in this continuation.
8. **Deployment:** Vercel commit status is still rate-limited; no Render deployment has been approved or triggered.

## Required validation before asking for Testing001 migration approval

- A unique, dependency-ordered migration plan that contains only actual deltas from the installed Testing001 state.
- A disposable PostgreSQL replay of the exact proposed forward migration.
- Executed PGlite tests and real two-session tests for publish/unpublish vs expiry, deletion vs finalization, browser verification vs webhook, and reconciliation vs webhook.
- Verified exact payment order/amount/currency/capture, duplicate-event replay, expired trial conversion, paused-trial restoration, paid renewal, and stale payment-evidence rejection.
- Verified direct-DML grants and all service-role callers.
- Verified private asset delivery, legacy URL failure, expiry, and deletion manifest behavior.
- Recorded CI/test output; never infer green from source assertions.

## Approval boundary

- Source-only commits to the existing branch are permitted.
- PR #2 remains draft/open/unmerged.
- No CI run, migration apply, Storage/Auth/payment configuration change, Edge deployment, Vercel/Render deployment, trial activation, real payment, or merge is authorized by this checklist.
- Deployment and merge each require separate explicit user approval.

## Validation update — 2026-12-01

This section supersedes the dated statements above that said disposable replay, real concurrency tests, Storage API checks, account-deletion recovery tests, and runtime/build validation had not yet been executed. The earlier blockers remain relevant where they concern live Testing001/Production state or external provider behavior.

Verified GitHub Actions run:
- Workflow run: `#30` (run ID `46498671596`).
- Commit: `99adaf7555cb3b7dfea4b37a3730fb0699539772`.
- Job: `Clean PostgreSQL replay, security tests and production build`.
- Result: completed successfully.

Observed job evidence:
- Clean local Supabase migration replay completed with exact parity: **116/116 unique migration versions applied**.
- PostgreSQL pgTAP: **13 files, 452 tests, PASS**.
- Storage API checks passed for owner upload, anonymous write denial, no-overwrite, MIME/size rejection, cross-owner denial, private anonymous-read denial, public read, and browser-delete denial.
- Account-deletion recovery passed using actual Storage API deletes, Auth deletion, persisted-manifest resume, and completion-barrier cleanup.
- Real multi-session PostgreSQL races passed: concurrent request/byte budget reservations allowed exactly one winner; payment-evidence-vs-deletion serialized; retained payment evidence survived Auth/project deletion.
- Runtime suite: **1,186 passed, 0 failed**.
- Vite production build completed.

Scope and limitations:
- The workflow used a disposable local Supabase stack. It did **not** apply migrations to Testing001 or Primary, deploy Edge Functions, deploy the website, configure Razorpay secrets/webhooks, or create payment records.
- These results validate the checked-in migration chain and test fixtures; they do not replace a separate live-state forward-migration review or real provider checkout/webhook test.
- Render remains on commit `53519f967f547832458e5a388622edab9045b298`; auto-deploy is disabled. No website deployment was triggered.
- PR #2 remains draft/open/unmerged.

Updated release decision: **the repository's disposable migration/security/concurrency/runtime validation gate is passed. Live payment-provider evidence, Testing001/Production change approvals, and final Render deployment/smoke test remain open.**

## Testing001 payment-state recheck — 2026-12-01

Read-only recheck of Testing001 (`vctyqqzedytovfsayqae`):
- The Test Mode payment order table currently contains six order records: two are `paid` / `verified`; four remain `created` / `pending`.
- Both paid records have checkout verification timestamps, but neither has webhook receipt/processing timestamps or a finalized publication timestamp. Duplicate webhook count remains zero.
- The `razorpay-test-order-webhook` Edge Function is active at v8 with JWT verification disabled, as required for a provider webhook endpoint.
- The only matching webhook invocation found in the Nov 30 UTC log window was a browser-style GET returning HTTP 405 (the handler accepts POST). No signed provider POST was observed in that window.
- No order, payment, evidence, schema, secret, or function was changed during this recheck.

Interpretation: the two historical paid checkouts remain verified at the checkout layer, but webhook/evidence-ledger fulfillment is still unproven and publication finalization remains incomplete. The four pending orders are historical records, not authorization to retry or create payments. Preserve all six records. Do not manufacture webhook/evidence rows or trigger a new payment to test the integration.
