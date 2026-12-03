# Production database readiness — 1 Dec 2026

## Scope and evidence

Target: `bringmyweb-production`  
Project ref: `gttcbcmwibafbvkebhhh`  
Region: `ap-south-1` (Mumbai, India)  
PostgreSQL: 17.12.0.002  
Status at inspection: `ACTIVE_HEALTHY`  
Repository branch: `fix/razorpay-testing001-preview-cors`  
Inspected commit: `7ff6a9dded4b85658342a0bcc7ee54b0504a8707`

This is a read-only readiness snapshot. Project metadata, migration history, table inventory, and extension inventory were read through the connected Testing001 Supabase account. No SQL was executed against Production and no Production setting, migration, Auth configuration, Storage object, secret, or Edge Function was changed. The Primary Supabase connector was not used.

## Verified Production baseline

| Check | Result |
|---|---|
| Supabase project | Exists and is `ACTIVE_HEALTHY` |
| Region | Mumbai (`ap-south-1`) |
| PostgreSQL | 17.12 |
| Supabase migration ledger | Relation not present; no migrations installed |
| Application tables in `public` / `private` | 0 observed |
| Storage buckets | 0 |
| Auth users | 0 |
| Application data | None observed |

The platform-managed Auth, Storage, Vault, and other Supabase system schemas are present. Their existence does not mean the BringMyWeb application schema has been installed.

## Production is not launch-ready

The project is provisioned, but it is an empty database foundation. It does not yet contain the application's tables, private schema, policies, functions, triggers, application Storage buckets, or application migration history.

Do not set `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`. The current fail-closed setting should remain false until the database-level readiness contract and full verification are implemented.

## Migration integrity blockers

The repository contains 125 migration files at the inspected branch. They must not be blindly replayed into this empty Production project.

Known blockers from source and Testing001 reconciliation:

1. Testing001 has 131 migration-ledger entries, while the repository contains 125 migration files; the two histories are not interchangeable.
2. Only 55 entries were exact version-and-name matches in the prior reconciliation. Name-only matches are not proof of identical SQL.
3. Ten Testing001 ledger-only migration identities and four repo-only identities were identified in the prior audit.
4. Two historically applied migration bodies remain unrecovered; reconstruction notes are proposals, not exact recovered SQL.
5. Earlier migration sets contain duplicate version prefixes and order-dependent redefinitions of publishing, payment, and asset-readiness functions.
6. Some historical foundation migrations are esports/organizer-oriented and introduce objects that are not automatically appropriate as the first layer of a clean Site Studio Production database.
7. The active-account owner authorization correction and payment-evidence manual deletion lifecycle are repo-only at the time of the audit; they require dependency and replay validation before inclusion.

The detailed blocker register is maintained in `docs/SITE_STUDIO_MIGRATION_RELEASE_BLOCKERS.md`, `docs/SITE_STUDIO_HISTORICAL_MIGRATION_RECONSTRUCTION_PACKAGES_NOV30.md`, and the related migration reconciliation reports.

## Required Production build sequence

### Phase A — define the intended Production product surface

- Inventory all application modules, public RPCs, Edge Functions, scheduled workers, and Storage buckets required by the deployed frontend.
- Separate required production features from Testing001-only fixtures, demo data, Test Mode settings, and esports legacy functionality.
- Produce a dependency graph for tables, types, functions, triggers, policies, views, Storage policies, and Edge Functions.
- Define the one-time trusted first-owner bootstrap path. Public signup must never grant owner privileges.
- Preserve the current password-only owner decision only if that remains the explicit product policy; do not describe the legacy helper as enforcing MFA/AAL2.

### Phase B — construct a clean, provenance-aware baseline

- Do not edit old migration history to make it appear exact.
- Recover original applied SQL only from trusted source archives and verify byte-for-byte identity where possible.
- For unrecovered or incompatible historical state, write new forward-only baseline migrations with clear provenance; do not label reconstructions as recovered history.
- Resolve duplicate migration versions and dependency order before any replay.
- Keep Test Mode/demo fixtures out of Production.
- Ensure every exposed table has RLS and least-privilege grants; review views for `security_invoker`, SECURITY DEFINER functions, default ACLs, and function execution grants.
- Create a private installation-state record and database-side readiness predicate that defaults to pending and can only be marked ready by a trusted deployment principal.

### Phase C — validate before Production application

- Replay the exact candidate migration set against a disposable PostgreSQL 17 database.
- Run the full database contract and application regression suites.
- Run Supabase advisors and review every finding.
- Verify owner authorization, active-account enforcement, Auth profile provisioning, account deletion, payment evidence retention, idempotency, and lock ordering.
- Verify Storage buckets and policies from a clean state, including private asset delivery and the legacy-asset transition plan.
- Confirm no production secrets or Test Mode credentials are present in source, logs, or browser bundles.
- Produce a signed-off migration manifest with exact file hashes and ordered versions.

### Phase D — Production installation and release

- Back up the empty Production project before schema installation.
- Apply only the reviewed, replay-tested migration sequence.
- Verify migration ledger, object definitions, RLS, grants/default ACLs, Storage policies/buckets, and Edge Function parity.
- Configure Auth providers, redirect allowlists, email delivery, abuse protections, and owner bootstrap.
- Keep public publishing, paid checkout, and customer signup disabled until their respective smoke tests pass.
- Mark the database readiness state ready only after all checks pass.
- Keep the frontend Production schema-ready flag false until the database readiness check is independently verified.
- Run post-install read-only verification and retain evidence.

## Explicitly not done

- No Production migration or SQL write.
- No Production Auth or provider configuration.
- No Storage bucket creation, object copy, or visibility change.
- No Edge Function deployment.
- No secrets or environment-variable changes.
- No data copied from Testing001.
- No real payment or billing operation.
- No Production activation or frontend release.

## Immediate next engineering tasks

1. Finish a full source inventory of migration dependencies and the actual Production frontend/API surface.
2. Produce a clean baseline migration plan with explicit inclusion/exclusion decisions.
3. Draft the database privilege/default-ACL hardening migration and catalog tests.
4. Design and test the Auth profile trigger and trusted first-owner bootstrap.
5. Build and verify the database-side schema-readiness gate.
6. Prepare the isolated Production connection path. The current connected account list exposes Primary and Testing001, but no dedicated Production connector identity has been confirmed; do not use Primary as a substitute.

Production remains provisioned, empty, isolated, and intentionally not launch-ready.


## Clean baseline candidate — modules 001–011 (1 Dec 2026)

A separate, provenance-labelled clean Production baseline candidate now exists under `supabase/production-baseline/`. It contains 11 ordered modules covering identity/profile provisioning, account-state/deletion barrier, Site Studio relational core, active package releases, owner RPCs, immutable versions, private asset Storage, public asset budgets, billing records, fail-closed release settings and public-site asset entitlement.

These files remain candidate SQL, not entries in `supabase/migrations/`. They have not been applied to Production or Testing001.

### PostgreSQL 17 replay evidence

Added a disposable PostgreSQL 17 CI replay harness:

- `scripts/production-baseline-postgres17-bootstrap.sql` creates isolated mock Auth and Storage catalogs and the three API roles.
- `scripts/test-production-baseline-postgres17.sh` replays modules 001–011 in order and runs the assertions.
- `scripts/production-baseline-postgres17-assertions.sql` checks Auth profile role isolation, private bucket configuration, absence of the legacy public bucket, default-off release flags, public entitlement state behavior, function/table ACLs, and forced RLS on the baseline tables.
- The harness runs against an ephemeral PostgreSQL 17.12 service container in GitHub Actions. It does not connect to either Supabase project.

Successful evidence on PR source commit `fab30adae3013d9bec674c2648ccd7631e54fef9`:

- [Production baseline identity contracts #71](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681074176) — success; both the existing PGlite contract and the new PostgreSQL 17 replay job passed.
- [Site asset security contracts #90](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681074180) — success.
- [Payment-evidence contracts #100](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681073648) — success.

The first PostgreSQL 17 attempt applied all 11 modules and passed the SQL catalog/security assertions but failed the shell's final service-role output comparison because `psql` printed the `SET` command tag. The harness was corrected to use quiet/tuples-only output, and the complete rerun passed. This is recorded as a harness correction, not a SQL migration failure.

### Evidence limits and remaining blockers

The PostgreSQL 17 harness uses minimal Auth/Storage catalog stubs. It proves PostgreSQL 17 syntax/replay and the listed catalog/ACL/entitlement contracts; it does not prove equivalence with the Supabase-managed Auth/Storage implementation, Data API exposure settings, actual Storage HTTP behavior, Edge Function deployment/runtime, service-role key configuration, concurrent request behavior, or default ACL state on the target Supabase project.

Still required before Production installation:

1. A local/isolated Supabase stack test with real Auth and Storage services, including private object upload/read, service-role proxy download, MIME/size enforcement and cleanup.
2. Two-session concurrency tests for account deletion/write serialization and request/byte budget reservations.
3. A full dependency and frontend/Edge Function RPC inventory across the historical migration set.
4. A reviewed ordered migration manifest, default-privilege audit and Supabase advisor review.
5. Explicit legacy billing/grandfathering policy before enabling public billing enforcement.
6. A separately reviewed owner bootstrap, account deletion orchestration and recovery process.

Production remains empty and unchanged. The readiness flag remains false. No schema, Storage, Auth, Edge Function, secret, payment or deployment operation was performed on Production.


### Concurrent budget reservation evidence

The PostgreSQL 17 harness now also launches concurrent sessions against the service-role-only budget RPCs:

- 12 simultaneous request reservations with project and global ceilings of 5; exactly 5 were granted.
- 8 simultaneous 1 MiB byte reservations with project and global ceilings of 3 MiB; exactly 3 were granted.

The successful run is [Production baseline identity contracts #74](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681651484), source commit `be8fa21ef2de390961ce8b6a879595af72ee8164`. Its PostgreSQL 17 replay job passed along with the existing PGlite job. The same commit passed [Site asset security contracts #93](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681651457) and [Payment-evidence contracts #105](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681651623).

An intermediate run of the added concurrency harness failed due to shell quoting in the result-count expression; that harness defect was corrected, and the successful run above executes both concurrent request and byte-budget tests. This verifies the budget RPC row-lock behavior under this PostgreSQL 17 test harness. It does not test concurrent account-deletion/write serialization or the Edge Function's end-to-end HTTP behavior.


### Account write/deletion advisory-lock contract

The PostgreSQL 17 harness now starts an authenticated transaction that calls `private.is_active_account_for_write()` and holds the transaction open. A second session then attempts to acquire the documented shared key, `pg_advisory_xact_lock(hashtextextended(user_id::text, 0))`; it blocks until the first transaction releases its lock. This verifies that the account-write helper and the documented deletion-preparation lock key serialize as designed. It does **not** prove that an end-to-end deletion orchestrator exists or that Storage/Auth cleanup recovery is complete.

Successful evidence on source commit `2a7fd9403d5206da9477ec2aaedeb5116a4b5f1a`:
- [Production baseline identity contracts](https://github.com/black-jee/bringmyweb-backup/actions/runs/46682026226) — success; PGlite plus PostgreSQL 17 replay, concurrent request/byte budget checks and advisory-lock serialization.
- [Site asset security contracts](https://github.com/black-jee/bringmyweb-backup/actions/runs/46682026244) — success.
- [Payment-evidence contracts](https://github.com/black-jee/bringmyweb-backup/actions/runs/46682026232) — success.

The current PostgreSQL 17 harness covers SQL replay, ACL/RLS assertions, billing entitlement states, concurrent budget reservation limits and the shared account-write/deletion lock key. Remaining gaps include actual Supabase Storage HTTP/API semantics, true deletion orchestration and recovery, and full Edge Function end-to-end requests.


## Latest source reconciliation and validation checkpoint — 1 Dec 2026

- Current PR head: `9d2a65c03d57f64d6acdbd2f8071b48a36fd4881`. PR #2 remains open, draft and unmerged.
- Seven previously reported missing migration files are present in the branch from trusted history. The 21-entry Testing001 ledger slice was checked against stored migration statements: 20 source bodies now match byte-for-byte; one differs only by comments/formatting with identical executable SQL.
- Two source corrections restored the Test Mode migration's original strict digest condition and added the RLS enablement block to the publishing evidence migration. The latter now reproduces the live private-table RLS state on clean replay.
- Fourteen of the 21 migration files still have local filename prefixes that differ from Testing001's recorded versions. The mapping and no-reapply restriction are documented in `docs/SITE_STUDIO_LIVE_EDGE_SOURCE_PARITY_NOV30.md`. Do not use `supabase db push` against Testing001 until version identities and all dependent references are reconciled.
- On code commit `5cf5f8b342641a3d9df029c8f2e3a573c3e8673a`, the payment-evidence workflow passed 12/12 Node regression assertions, the Production baseline workflow passed Auth identity tests and all 11 modules on disposable PostgreSQL 17, and the Site asset security workflow passed.
- The workflow-trigger-only follow-up commit `9d2a65c03d57f64d6acdbd2f8071b48a36fd4881` also passed all three focused workflows. The workflows now run on PR open/reopen and on relevant pushes to this branch, rather than rerunning all three on every PR synchronize event.
- The full local Supabase migration replay / real Storage API / multi-session workflow remains manual-dispatch only and has not been run on the latest head. The earlier successful full-stack run on `600713bb55f044e96afe528b4ff4928be0c55a93` predates 176 later commits; it is not evidence for the current branch head.
- Production remains empty, isolated and unchanged. No Production schema installation, Auth/Storage configuration, Edge Function deployment, secret change, payment, website deployment or release activation occurred.


## Account-deletion lifecycle regression checkpoint — 1 Dec 2026

- The account-deletion barrier PGlite test now replays the durable payment-evidence upload lifecycle migration after the Storage receipt migration. This models the actual dependency: the final completion RPC only removes upload-intent rows once the manifest-bound Storage receipt is verified.
- The disposable fixture explicitly recreates the service-role-only ACL inherited from the earlier retry-safe account-deletion migration. The forward barrier migration preserves that ACL; the test must not model a newly created function with PostgreSQL's default PUBLIC EXECUTE grant.
- The test verifies that a recorded payment-evidence upload path is folded into the deletion manifest, that Auth presence blocks receipt/completion, that a changed manifest invalidates the receipt, that successful completion clears both the deletion barrier and the upload lifecycle row, and that repeated completion is idempotent.
- CI run [#46686490731](https://github.com/black-jee/bringmyweb-backup/actions/runs/46686490731) passed: the two focused Node payment-evidence regression tests and the account-deletion manifest-receipt PGlite regression both succeeded.
- Earlier attempts failed because the disposable test did not replay the later upload-lifecycle migration and did not model the inherited RPC ACL. Those test-fixture assumptions were corrected; no database security assertion was weakened.
- The PGlite test is still a disposable PostgreSQL-compatible test, not a substitute for real Supabase Auth/Storage integration. The full end-to-end account deletion flow against a disposable Supabase stack remains unverified.
- Production remains untouched. No schema, Auth, Storage, secrets, Edge Functions, payments, deployments, or release flags were changed.


## Full Testing001 ledger comparison — superseding inventory snapshot, 1 Dec 2026

A fresh read-only comparison was run between the current PR branch migration filenames and the Testing001 migration ledger.

| Measure | Current PR branch | Testing001 |
|---|---:|---:|
| SQL migration files / ledger rows | 125 | 131 |
| Unique repository version prefixes | 125 | 131 |
| Exact version + migration-name matches | 55 | 55 |
| Same version but different name | 1 | 1 |
| Repository-only version identities | 69 | — |
| Testing001-only version identities | — | 75 |

The single same-version name mismatch is version `20261124061010`: repository name `site_studio_universal_forms_privacy_acl`, Testing001 name `site_studio_unified_forms_privacy_acl`.

The current branch has **no duplicate or malformed migration filename prefixes**. This supersedes the earlier duplicate-version count in the historical sections below; those collisions were resolved by subsequent source changes. It does not resolve the wider live/repository history divergence.

These are version/name identity counts, not a claim that 75 SQL bodies are absent or that 69 repository migrations are safe to apply. Many migration names appear under different version prefixes. The current repository history and Testing001 history cannot be reconciled by renaming files mechanically. Do not run `supabase db push`, `migration repair`, or replay against Testing001 based on this count.

The local full-validation workflow's ledger check verifies that the local Supabase-applied version set equals the repository version set after replay. It does not compare migration names or byte-for-byte SQL bodies. The workflow step and script output were renamed to say "migration version ledger parity" rather than "exact" parity. The actual migration replay, not that version-set check, is what tests whether the checked-in SQL executes.

Production is a separate empty project and must not inherit Testing001's history. The clean Production candidate remains a separately reviewed baseline, not a replay of all 125 historical migrations.


## Manual evidence deletion RPC ACL correction — 1 Dec 2026

A source review of `20261201090000_payment_evidence_manual_delete_lifecycle.sql` found that the newly replaced `resolve_abandoned_payment_evidence_upload(uuid, boolean)` RPC relied on the ACL inherited from its earlier migration definition. Although the earlier migration had granted service-role-only execution, the replacement migration did not restate the revoke/grant boundary. The final ACL assertion would therefore have depended on prior history and was not self-contained.

The migration now explicitly revokes execution from `PUBLIC`, `anon`, and `authenticated`, then grants execution to `service_role`. The focused Node contract test now checks SECURITY DEFINER, empty search_path, service-role claim checks, and explicit revoke/grant statements for all three manual-deletion lifecycle RPCs.

- [Payment-evidence contracts #46687561576](https://github.com/black-jee/bringmyweb-backup/actions/runs/46687561576) passed after the SQL ACL correction and initial regression assertion.
- [Payment-evidence contracts #46687738119](https://github.com/black-jee/bringmyweb-backup/actions/runs/46687738119) passed after strengthening assertions for all three RPCs.
- These are source-contract and PGlite regression results. They do not establish that the 1 Dec migration has been applied to Testing001 or Production, or that the full migration replay/real Supabase stack passes.

The migration-ledger verification script also had a stale variable reference after its wording was corrected. It now reports expected/applied version counts from the actual repository list. The full local Supabase validation workflow remains manual-only and has not been dispatched.


## Current validation and source review checkpoint — 1 Dec 2026, later pass

- The branch has 125 SQL migration files with 125 unique, well-formed version prefixes. The earlier duplicate-prefix blocker is resolved in current source.
- The full Testing001 history comparison remains divergent: 131 live rows, 125 repository files, 55 exact version/name matches, one same-version name mismatch, 69 repository-only version identities and 75 live-only identities. These counts do not prove missing SQL bodies; do not reconcile by timestamp renaming or remote migration repair.
- The manual full-validation workflow is manual-dispatch only. The connected GitHub integration exposes no workflow-dispatch operation, so it has not been started. Its runtime tests and full disposable Supabase/Storage API replay remain unverified on the current branch.
- Source review found a missing explicit revoke/grant boundary for the redefined `resolve_abandoned_payment_evidence_upload(uuid, boolean)` function in the 1 Dec manual-evidence-deletion migration. The migration now explicitly revokes from `PUBLIC`, `anon`, and `authenticated`, then grants only `service_role`. This makes the migration's own ACL verification independent of inherited ACL state.
- The payment-evidence upload lifecycle contract test now verifies SECURITY DEFINER, empty search_path, service-role JWT checks and explicit revoke/grant statements for all three manual evidence cleanup RPCs.
- [Payment-evidence contracts #46687738119](https://github.com/black-jee/bringmyweb-backup/actions/runs/46687738119) passed on source commit `1f311e2bbb0ef6dc2bc38e26457601a459315eeb`, including the strengthened SQL-source contract assertions and account-deletion receipt PGlite regression.
- The migration-ledger verification script's stale `expectedCount` reference was corrected. The check and workflow summary now accurately say migration *version* ledger parity; they do not claim to compare names or SQL body hashes.
- No Testing001 or Production database writes, remote migration repair, Auth/Storage changes, Edge Function deployment, secret/config change, payment or website deployment occurred.


## Clean baseline expanded to 12 modules — 1 Dec 2026

Module `012_public_site_read_entitlement.sql` now follows modules 001–011. It aligns the public document RPC and public availability hint with the canonical public entitlement predicate, and keeps the Preview entitlement helper separate from public-site access. The public frontend no longer calls `get_preview_published_site` for public rendering.

The disposable PostgreSQL 17 harness now replays all 12 modules and asserts that:
- a structurally published project is readable while public billing enforcement is disabled;
- missing billing, expired trial and paused billing deny public document reads once enforcement is enabled;
- the availability hint exposes only the generic expired/unavailable result;
- public read RPCs are executable by anon/authenticated and the canonical entitlement predicate remains service-role-only.

Evidence on source commit `19eaa3c28baa1afda3fab7b68f1e01d698ed0791`:
- [Production baseline identity contracts #46689278554](https://github.com/black-jee/bringmyweb-backup/actions/runs/46689278554) — success, including the 12-module PostgreSQL 17 replay.
- [Site asset security contracts #46689279150](https://github.com/black-jee/bringmyweb-backup/actions/runs/46689279150) — success, including the frontend public-vs-Preview RPC contract.

This closes the public document/asset entitlement mismatch, but does not close the other frontend API gaps. Unified forms/privacy, reviews, support tickets, entitlement notifications, owner billing/entitlement reads, and production payment integration still require separate reviewed modules and tests. The 12-module baseline is still not the complete application schema and has not been installed on Production.


## 16-module baseline and remaining launch blockers — 1 Dec 2026

The clean Production candidate now contains 16 reviewed SQL modules, with a passing disposable PostgreSQL 17 replay on commit `2b3bb1b0049dbad8dbc98b08b4564c9230cb181d` ([run #46691540569](https://github.com/black-jee/bringmyweb-backup/actions/runs/46691540569)). The latest Site Studio frontend security checks also passed on commit `9b5d1ad81da63ac854c05cfb6fe5927e621a2a8a` ([run #46692056662](https://github.com/black-jee/bringmyweb-backup/actions/runs/46692056662)).

Newly covered application contracts include public site read/availability, enquiries, unified forms/privacy snapshots, customer reviews, customer support customer APIs, owner billing status reads and notification reads. The public document RPC now uses the canonical public entitlement predicate; the public app no longer routes through the Preview entitlement RPC. Test Mode history RPC calls are skipped unless the sandbox feature flag is explicitly enabled, and trial entitlement reads are skipped until trial activation is released.

Important remaining blockers:
1. **Trial claim vs account deletion:** the historical trial-claim table uses `ON DELETE RESTRICT` on the Auth user and project. The current account-deletion orchestrator does not remove or otherwise resolve the claim. Do not install that table until a deliberate data-retention/reclaim policy is decided and tested.
2. **Review moderation:** public review submit/list exists, but no platform-owner AAL2 moderation workflow is included.
3. **Support operator workflow:** customer ticket APIs exist behind a database feature switch default-off; the platform-owner AAL2 inbox and response workflow are absent.
4. **Notification production:** owner read/mark-read APIs exist, but no service producer/cron job is included; notifications remain disabled.
5. **Production payments:** no real Production Razorpay checkout/webhook/finalizer/reconciliation module is included. Test Mode ledger/checkout is not part of Production baseline.
6. **Testing001 migration identity divergence:** 131 live rows vs 125 repo files; 55 exact version/name matches, 1 same-version name mismatch, 69 repo-only and 75 live-only version identities. No remote repair or push.
7. **Full real-Supabase validation:** the full manual-only Supabase/Auth/Storage integration workflow has not been dispatched. Connected GitHub actions do not expose a workflow-dispatch operation; no substitute push was used.

Production remains empty and unchanged. No Production SQL, Auth, Storage, Edge Function, secret, payment, deployment or release activation has occurred.


## 17-module Production baseline and AAL2 operator validation — 1 Dec 2026

Module `017_platform_owner_aal2_operations.sql` now adds the platform-owner operator contract. Authorization requires all of:
- `profiles.platform_role = 'owner'` (server-controlled; user-editable metadata cannot assign it);
- JWT `aal = 'aal2'`;
- an active account.

It enables owner AAL2 review moderation and support operator workflows. The PostgreSQL 17 harness proves AAL1 denial, AAL2 owner acceptance, review moderation and support inbox operations. Support remains disabled by default.

[Production baseline identity contracts #46693022660](https://github.com/black-jee/bringmyweb-backup/actions/runs/46693022660) passed both the Auth identity contract and the full 17-module PostgreSQL 17 replay.

Current clean baseline modules: `001`–`017`. It is still not launch-ready:
- Trial claim/account deletion conflict is unresolved; the owner trial-eligibility RPC remains gated off.
- Entitlement notifications have read/mark-read APIs but no producer/scheduler.
- Production Razorpay checkout/webhook/reconciliation is not implemented; Test Mode is explicitly gated out of Production.
- Testing001 migration identity divergence remains; do not repair remote history or push migrations.
- Full disposable Supabase/Auth/Storage integration workflow remains manual-only and has not been dispatched.

No Production schema, Auth, Storage, Edge Function, secret, payment, deployment or release switch was changed.


## 18-module entitlement lifecycle checkpoint — 1 Dec 2026

Module `018_entitlement_lifecycle_operations.sql` adds the entitlement monitor and expiry/notification batch RPCs. It is deliberately fail-closed:
- Manual expiry reminders and the entitlement monitor require platform-owner AAL2.
- Automatic notification enqueue and publication expiry are service-role-only.
- Both batch RPCs are inert unless `public_enforcement_enabled=true`.
- Expiry changes billing to paused, unpublishes the public publication and returns the project to draft without deleting project/version content.
- No `pg_cron` schedule or scheduled Edge Function is installed, so the batch functions are not running automatically.

[Production baseline identity contracts #46695618095](https://github.com/black-jee/bringmyweb-backup/actions/runs/46695618095) passed the complete 18-module PostgreSQL 17 replay, including the release-off no-op and release-on expiry assertions.

Current candidate modules: `001`–`018`. The Production database is still not ready for installation because the trial-claim/account-deletion conflict, real Supabase integration, scheduler, Production payment lifecycle and Testing001 migration identity divergence remain unresolved. Production has not been modified.


## 19-module Production baseline: account deletion lifecycle — 1 Dec 2026

Module `019_account_deletion_operations.sql` now completes the clean Production account-deletion backend contract required by the existing `delete-account` Edge Function:

- Creates the durable deletion barrier using the same per-user advisory-lock key as authenticated owner writes.
- Persists owner-scoped private Site Studio asset paths before Auth deletion.
- Returns the exact saved manifests for post-Auth recovery rather than rebuilding them from cascaded project rows.
- Records a service-role-only Storage cleanup receipt bound to both manifest arrays.
- Clears the barrier only after Auth absence and a matching receipt are verified.
- Restricts all five RPCs to `service_role`, with SECURITY DEFINER and empty search_path.

Production baseline validation:
- [Production baseline identity contracts #46704149015](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704149015) passed on commit `41bc3b55571a96ea9f3306a75a54e37131fc2a29`.
- All 19 candidate modules replayed on PostgreSQL 17.
- The new disposable contract test verified write blocking, persisted private asset manifests, rejection before a receipt, rejection after manifest tampering, successful receipt, post-Auth recovery and final barrier removal.
- Auth profile provisioning and role-isolation contracts also passed.
- This is disposable PostgreSQL evidence only. Production remains empty and unchanged.

Remaining Production blockers are unchanged: trial activation remains disabled pending the trial-claim/deletion retention policy; real Production Razorpay checkout/webhook/refund/reconciliation is not included; no scheduled entitlement notification/expiry invoker exists; Testing001 migration identity divergence remains unreconciled; and the full disposable Supabase/Auth/Storage integration workflow still needs a final passing run on the latest branch head.


### Follow-up validation: Auth/project cascade and receipt integrity — 1 Dec 2026

The account-deletion test was strengthened to assert that Auth deletion removes the profile and owner project while the deletion job and exact private-asset manifest survive the cascade. The final PostgreSQL 17 run [#46704579744](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704579744) passed both jobs on commit `72fca66126b8333fd112b0922f6fa7bb10d61997`. Its log confirms the account-deletion contract passed, including receipt-required completion, tamper rejection, retry recovery and barrier removal.

The real local Storage API harness was subsequently strengthened to query `storage.objects` after the HTTP deletes and fail if either manifest object remains. That latest harness change is not covered by run #46704579744; it remains part of the pending full manual validation.


## 20-module Production baseline: public submission privacy gates — 1 Dec 2026

Module `020_public_submission_privacy_release.sql` adds fail-closed database release controls for the three public PII submission paths:

- Enquiries default disabled because the current enquiry record has no privacy snapshot or expiry lifecycle.
- Customer reviews default disabled because the current review record has no complete privacy/retention contract.
- Unified forms default disabled until the bounded expiry cleanup is called by a trusted, monitored scheduler.
- Form privacy configuration now rejects `closed_at` and `last_interaction_at` anchors; only the implemented `submitted_at` anchor is accepted.
- The service-role-only `purge_expired_site_form_submissions` RPC deletes bounded batches of expired, non-pending submissions using `FOR UPDATE SKIP LOCKED` and writes a PII-free cleanup audit record.
- The public UI separately withholds enquiry and form callbacks unless `VITE_SITE_PUBLIC_ENQUIRIES_ENABLED` and `VITE_SITE_PUBLIC_FORMS_ENABLED` are explicitly true. Database triggers remain authoritative and fail closed even if a client bypasses the UI.

Validation:
- [Production baseline identity contracts #46707755064](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064) passed on commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`.
- All 20 modules replayed on PostgreSQL 17.
- The assertions suite verified review fixtures only while the test switch was temporarily enabled, then restored the disabled default.
- The public submission contract verified default-off gates for enquiries/forms/reviews, rejection of unsupported retention anchors, bounded expiry deletion, preservation of pending anchors and PII-free audit logging.
- The focused Site Studio security workflow [#46706657853](https://github.com/black-jee/bringmyweb-backup/actions/runs/46706657853) passed the frontend callback release-gate tests.

No scheduler was installed and no release switch was enabled. These public submission features remain intentionally unavailable until their privacy/retention and operations gates are complete. Production remains empty and unchanged.


## Production account-deletion CORS alignment — 1 Dec 2026

The verified Production website domain is `https://bringmyweb-backup.vercel.app`. The account-deletion Edge Function's local legacy allowlist was inconsistent with the shared payment/publishing CORS policy and excluded the Production domain. It now imports the shared allowlist helper, which already includes the verified domain and the project's approved preview origins. Focused workflow [#46708483589](https://github.com/black-jee/bringmyweb-backup/actions/runs/46708483589) passed.

No Edge Function was deployed and no Supabase secret/configuration was changed. Production CORS still needs a live OPTIONS/authenticated POST smoke test after deployment.


### Form-retention worker prepared, not activated — 1 Dec 2026

A server-to-server Edge Function source now exists at `supabase/functions/site-form-retention-cleanup/index.ts`. It rejects browser Origin headers, requires a dedicated 32+ character secret, uses constant-time comparison, and invokes only the bounded 500-row cleanup RPC. The secret, deployment and schedule have not been configured. Forms remain disabled in both the database and frontend until a trusted scheduled invocation is installed and observed. The manual validation workflow includes Deno type-checking for this worker and the account-deletion function.



## Production preparation refresh — 2 Dec 2026

- The clean Production candidate remains the separate 20-module package under `supabase/production-baseline/`; it is not the historical migration chain.
- Added `docs/PRODUCTION-BASELINE-MANIFEST-2026-12-02.md`, recording the exact 20-module order, Git blob IDs and file sizes from source tree commit `874a200351344011b0a560be3105ee12ce1e3dd3`. The manifest is an immutable review aid, not installation authorization.
- The seven migration files previously described as missing from the working PR branch were rechecked against trusted branch `fix/launch-critical-safety-20261130`. All seven already exist on the working branch and their Git blob IDs match the trusted source byte-for-byte. No migration source was reconstructed or altered.
- The historical migration inventory on the current working branch contains 126 SQL files with unique 14-digit version prefixes. This historical chain remains distinct from the 20-module clean Production baseline and must not be replayed into the empty Production project.
- Fixed malformed pgTAP `throws_ok` SQL strings in `site_form_submission_retention_purge.test.sql` and `site_studio_account_deletion_storage_recovery.test.sql`. The assertions now contain complete `$$select public.<function>(...)$$` SQL expressions. The latest failed full workflow (#46724333129) ran before these corrections and is not validation of them.
- The corrected full manual validation has **not** been dispatched. No claim is made that the pgTAP suites, real Supabase Storage API checks, multi-session race tests, Edge Function typechecks or production build pass on the current head.
- PR #2 remains open, draft and unmerged. Production remains empty and untouched; no SQL, Auth, Storage, Edge Function, secret, scheduler, payment, deployment or release-switch change was performed.
- Next gate: inspect the final branch diff and corrected test source, then run the one full manual validation. Only after that succeeds should the exact clean-baseline installation package and operational checklist be presented for separate Production approval.
