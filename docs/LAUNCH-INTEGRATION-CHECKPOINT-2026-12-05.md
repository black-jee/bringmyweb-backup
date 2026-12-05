# Launch integration — approved branch-only first tranche

Baseline: 0f71fee234606977d9743c200dfe354680b5952a. Working branch: fix/launch-dashboard-actions.

First tranche: account-deletion preparation failures, payment-resolution conflict responses, fresh authenticated interactive sign-in, and regression tests. These changes are not deployed. Existing database barriers, owner protection, cleanup manifests, receipts, and payment data are retained. Fresh Google login requires actual acceptance testing.

The consolidated SQL packages, frontend changes and Live upgrade integration are still pending remote integration. No Production migrations, payment activation, account deletion or deployment are authorized by this commit. The validation workflow uses a disposable PostgreSQL service and mock deletion tests only. A passing workflow is not customer acceptance.

Original exact-source local handler and helper validation was recorded in checkpoint 13; GitHub validation is pending for this commit.

## Second tranche

Live upgrade request now uses the source-pinned, locally tested claim-before-POST handler. Added a sixth review SQL module (SHA-256 a0e30e606d8e9c1aa31f232561ddb532f6d9a9e53155ef8d7317571374f4c58c), with closed API grants, disabled checkout gate, exact captured-payment evidence and template/source revalidation. The disposable fixture tests closed gates, deletion barrier, unclaimed attachment denial and duplicate claim denial. This increment must be consolidated with the remaining entitlement, trial, retention and release modules before deployment. No Production activation.

## Third tranche

Test upgrade handler and service-only atomic claim proposal, with locally mocked transport tests and a real eight-session PostgreSQL 17 concurrency fixture. The handler now reconciles the exact receipt instead of reopening an uncertain order. This is a staged increment: full source-proof revalidation, reciprocal base/upgrade exclusion, retention and renewed entitlement modules must be consolidated before Testing001 deployment. No automatic migration or deployment.

## Fourth tranche

Customer refund-review state is separated from payment state and review lookup failure does not erase receipts. The account-deletion form requires exact email and DELETE confirmation, handles pending-payment conflicts, and is default-off through VITE_SITE_ACCOUNT_DELETION_ENABLED. Full-build job runs only on explicitly marked full-validation pushes or manual dispatch to conserve CI minutes; all existing focused checks still run. No release environment variables changed. Trial and renewal integration, complete installation package and customer acceptance remain pending.

Run #15: focused PostgreSQL/payment validation and changed Edge Function Deno type checks passed. Full build stopped on the stale source contract for auth_time. Updated the contract to verify the authenticated AMR gate, exact identity, nonanonymous session, ten-minute boundary and ordering before destructive work. Retained the Deno behavior tests. Re-running full validation; frontend compilation is not yet proven.

Run #16: focused payment validation passed; full release checks and Deno type checks advanced to Site Studio tests, where the only reported failure was the profile sign-out button's source attribute ordering. Restored the existing onClick source contract while preserving deletionBusy disabling; full validation rerun requested.

## Fifth tranche: server-confirmed entitlement UI

Run #17 fully green: 1362/1362 Site Studio tests, Deno and build. Integrate the trial UI with server-confirmed dates and owner/project binding. Production activation uses explicit start_site_free_trial; the Production status contract must be installed and validated before any release flag is enabled. Test lane first purchase checks remain in place until coordinated renewal backend validation. Trial/paid republish uses existing entitlement; no client-generated 24h expiry, no additional payment. All existing environment release gates unchanged.

## Sixth tranche: Production trial and renewal candidate

Adds supabase/proposals/production-payment-trial-entitlement.sql, after the six existing review modules, with zero-price account-scoped trial, immutable claim/timestamps/template, Live-proof-based active and expired access, trial-to-paid bridge, owner-scoped status, and base checkout gate/claim rechecks. New trial and status grants remain closed. The original six-module manifest is not the complete release package. Separate full-baseline PG17 replay verifies the trial candidate against the pinned baseline, not actual hosted data. No Production or Testing001 SQL is installed. The remaining retention, operator review, Test renewal and coordinated final release checks are not complete.

## Seventh tranche: Testing001 checkout and fulfillment

Run #19 fully green, 1379 Site Studio tests. Review-only Test renewal proposal keeps original-definition guards, validates Test capture and account trial evidence, preserves unused trial time and publication pointer, and prevents duplicate active base checkout. Catalog-derived disposable fixture includes selected schema columns, constraints, unique indexes and actual payment/trial functions and two triggers; Auth and readiness are stubbed, unrelated triggers and RLS not fully replayed. No hosted records copied. Reciprocal upgrade/deletion guard, status/public readers, actual expired renewal completion, retention, frontend history and coordinated deployment remain pending. No hosted install.

Run #20 passed the focused catalog-derived PostgreSQL fixture and 8-session claim race. Next module adds reciprocal upgrade lock ordering and pre-POST evidence/source revalidation, stricter status/public readers with explicit legacy preservation, and actual expired paid renewal completion in the disposable fixture. One existing published Test site previously failed the strict proof audit; no hosted installation before reconciliation decision. Public enforcement compatibility switch unchanged; strict reader and upgrade module requires coordinated readiness/retention/UX integration.

## Eighth tranche: renewal customer UI

Run #21 passed the disposable Test renewal lifecycle and strict readers. The new default-off VITE_SITE_TEST_RENEWAL_READY flag selects verified history-aware blocking and server-confirmed paid status. Historical verified receipts stay visible; uncertain/active orders block payment. Owner/project-scoped history results reject stale callbacks. Confirmed publication retires its client request ID. No hosted installation or environment flag changes. Full CI requested.

Run #22 fully green, 1394/1394 Site Studio tests, three jobs. Read-only Testing001 aggregate: 7 base orders (3 open, 4 paid), no missing Auth/project/version references. Added review-only deletion preparation guard, shared owner mutex and deletion-job insert guard for base, upgrade and legacy unresolved orders. Fixture checks original RPC with synthetic legacy table projections; no Auth deletion or hosted data change. Terminal ledger anonymization/foreign-key retention and operator refund-review modules remain pending. Do not install this proposal until the full coordinated Test package is ready.

Run #23 passed Test deletion preparation barrier. Added review-only Test retention module: terminal payment association SET NULL, explicit immutable associations, unchanged financial facts on detachment, evidence preservation, account trial claim retention until account deletion. No real users deleted. Existing aggregate shows zero orphan/mismatched references, one pinned fixture project (existing RESTRICT retained). Retention is partial de-identification, not guaranteed anonymous data; provider identifiers remain for legitimate reconciliation. No email fingerprint retained, so a recreated account is a new trial identity. Existing unresolved orders, replacement late capture behavior and strict reader discrepancy still require coordinated release review. Production retention/operator modules pending.

Run #24 failed at first base-order finalized-version assignment: retention guard was too broad. Narrowed exception to created→paid with previously null finalized_version_id, unchanged nonnull owner/project and exact matching version ownership. Already paid or detached orders cannot use it. Added explicit version reassignment denial. Re-run pending.

## Production retention and manual refund operator tranche

Run #25 passed Test retention. Added two review-only Production modules after trial: terminal financial association retention, deletion barriers and review-text redaction on Auth removal; default-off support-owner AAL2 queue with bounded cursor, compare-and-set transitions and audit events. No provider refund or entitlement mutation. Extended real disposable baseline replay tests for member/AAL1/disabled gates, duplicate request, stale transition, audit and account cascade. New operator API grants remain closed. The policy choice is to remove customer review text on account deletion while retaining the investigation and financial evidence; retained provider references are pseudonymous, not fully anonymous. Actual operator frontend is not implemented and Production deployment remains unauthorized.

Run #26 fully green (1394 Site Studio tests, Deno, build, isolated Production retention and refund authorization). Consolidated nine Production and five Testing001 modules into exact Git-blob-pinned atomic candidates. The assembly tool is offline-only, rejects source drift and cross-environment inputs. CI replays Production as one transaction and additionally tests the entire Testing001 candidate on a fresh disposable schema with all existing regression steps retained. Existing Test proof discrepancy, legacy RPC closure, release contracts and actual hosted acceptance remain blockers. No hosted installation authorized by this package.

Run #27 fully green, 1394/1394 Site Studio tests. Added Production-only legacy closure for eleven catalog-confirmed legacy RPC signatures (three authenticated grants, eleven service grants). Guard rejects existing Test-mode order/evidence; no hosted changes. Read-only Testing001 reconciliation: one active Test billing record lacks any matching project order, provider order or provider payment in Test base, legacy or upgrade ledgers; references are provider-shaped, not fixture-named, not the pinned fixture project. No reliable recovery evidence yet. Preserve existing record and block strict-reader hosted install pending authoritative provider reconciliation or an explicitly approved visibility-only treatment. Never synthesize captures. No payment identifier or customer identity copied into repository.

Run #28 fully green, 1394/1394. Added review-only role contract for 30 new Production RPCs: 12 customer, 2 restricted operator, 12 service-only and 4 closed. The base fail RPC remains closed pending correction of generic 4xx handling. Real role-invocation tests simulate grants in a disposable transaction only, check RLS/denied direct table access, cross-account status isolation and service-only fulfillment. Hosted SQL sessions and pg_db_role_setting have no visible pgrst.db_schemas settings; config.toml only establishes the repository's intended public/graphql_public configuration, not actual REST exposure. Existing private callable helpers (4 anon, 19 authenticated) require deployed API boundary verification, not blanket revocation. No hosted permission, configuration or release flag changed.

Run #29 fully green: 30 RPCs, 180 role checks, 11 financial RLS tables, actual role invocation and 1394 Site Studio tests. Base checkout hardening replaces the old generic 4xx terminal-failure behavior in both Test and Live handlers. Durable claim first, exact provider response validation, stable order ID returned on uncertainty, best-effort unknown marker and no second POST. Live base failure RPC stays retired and closed. Shared helper tests cover both lanes and actual call sites; full Deno type checks and regression build requested. The new helper is pinned in the function manifest. No hosted SQL or Edge Function changes.

Run #30: real role replay and 31 new base-claim transport/call-site tests passed; full build had two stale source assertions requiring generic provider 4xx terminal failure. Replaced those with stronger claim-before-POST and uncertainty-retention assertions while preserving the original late-failed-webhook prohibition. Customer copy now avoids claiming that a closed order proves no payment was taken. Refreshed status/history on terminal/uncertain response. Shared helper SHA-256 checked by manifest tests. Full rerun requested. No hosted changes.

Run #31: payment and Production replay jobs passed. Full suite 1393/1394; updated Test source regression used readFileSync without import. Use existing async readFile import, retaining all assertions. Full rerun requested.
