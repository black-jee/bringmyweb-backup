# Site Studio Nov 29 migration sequence and lock-protocol audit

Date: 2026-11-29  
Branch: `fix/razorpay-testing001-preview-cors`  
Scope: repository source and Testing001 migration-history read only.

## Outcome

**Release blocker remains.** The Nov 29 migration batch is not safe to apply as currently named or ordered. This audit did not change Testing001, Production, Storage, Auth, payment state, deployment settings, or CI.

## 1. Testing001 migration-history boundary

A fresh read-only `list_migrations` result for Testing001 (`vctyqqzedytovfsayqae`) ends at:

- Version: `20261128205310`
- Name: `enable_site_public_entitlement_enforcement`

No Nov 29 migration version is recorded as applied in Testing001. However, a separate name-based comparison below finds 15 of the 18 Nov 29 source migration names already applied under earlier Nov 28 versions. This is a migration-history observation only; live object definitions still require object-by-object reconciliation.


## 2A. Critical migration-ledger reconciliation: 15 names already applied

A fresh Testing001 `list_migrations` result was compared by migration **name** (not just version prefix) against all 18 Nov 29 source files. Although no `20261129...` version is recorded in Testing001, **15 of the 18 migration names are already present in the live ledger under earlier Nov 28 versions**:

| Current source file | Already-applied Testing001 version |
|---|---:|
| `29100000_site_studio_account_trial_claim` | `20261128190550` |
| `29103000_site_studio_selected_site_trial_publication_integration` | `20261128190727` |
| `29110000_site_studio_public_entitlement_enforcement` | `20261128190836` |
| `29120000_site_test_payment_expired_entitlement_renewal` | `20261128191744` |
| `29130000_repair_paid_trial_publication_finalization` | `20261128204136` |
| `29130000_site_studio_publish_activation_release_gate` | `20261128192208` |
| `29140000_owner_scoped_test_payment_reconciliation` | `20261128204338` |
| `29140000_site_studio_private_asset_release_gate` | `20261128192904` |
| `29150000_repair_expired_trial_paid_order_recovery` | `20261128204724` |
| `29150000_site_public_asset_proxy_budget` | `20261128193158` |
| `29150000_site_studio_public_asset_abuse_budget` | `20261128193326` |
| `29160000_enable_site_public_entitlement_enforcement` | `20261128205310` |
| `29160000_site_studio_asset_delivery_bucket_guard` | `20261128193640` |
| `29180000_site_studio_preview_private_asset_bucket` | `20261128194539` |
| `29190000_site_studio_preview_publish_activation_switch` | `20261128194915` |

Only these three names are absent from the current Testing001 migration ledger:
- `site_studio_account_deletion_private_assets`
- `site_studio_version_asset_delete_guard`
- `site_test_payment_canonical_finalizer`

This is not merely a timestamp collision. The Nov 29 batch contains re-numbered copies/revisions of 15 migration names that Testing001 already records as applied. The live database also confirms the associated objects already exist, including `private.site_account_trial_claims`, `private.site_test_payment_webhook_events`, `private.site_test_payment_orders`, and `private.site_public_asset_budget_windows`.

For example, the current `29100000_site_studio_account_trial_claim.sql` begins with a plain `CREATE TABLE private.site_account_trial_claims` (not `IF NOT EXISTS`), while that table is already installed. Replaying it under a new version would fail with an existing-relation error. Other files redefine functions or flags and may silently overwrite live behavior if replayed. **Do not apply any of the 15 same-name files as new migrations.** First compare the installed function/table/policy definitions with the intended desired state, then create a narrowly scoped forward migration only for actual differences. The three genuinely new migrations also require dependency, syntax, and isolated replay review.

The live function snapshot reinforces the drift:
- Installed `create_site_test_payment_order` and `complete_site_test_payment_order` currently include the older renewal helper and Preview readiness check, but not the new project advisory lock key.
- Installed `complete_site_test_payment_from_webhook` has no advisory-lock protocol.
- Installed `expire_site_publication_entitlements` still contains `FOR UPDATE SKIP LOCKED` and no shared project/user advisory lock.
- Installed `private.claim_site_account_trial` has the Preview readiness check but no independent advisory lock.
- Installed `prepare_site_asset_deletion` already includes the per-user advisory lock and deletion-job check.

These are direct read-only observations from Testing001, not claims about Production. They demonstrate why the source migration sequence cannot be inferred from timestamps alone and why the pending canonical definitions must be turned into a carefully reconciled forward migration, not replayed wholesale.

## 2. Exact duplicate version collisions in the branch

The branch contains 18 Nov 29 migration files. Four version prefixes are duplicated:

| Version prefix | Files sharing the version | Count |
|---|---|---:|
| `20261129130000` | `repair_paid_trial_publication_finalization`; `site_studio_publish_activation_release_gate` | 2 |
| `20261129140000` | `owner_scoped_test_payment_reconciliation`; `site_studio_private_asset_release_gate` | 2 |
| `20261129150000` | `repair_expired_trial_paid_order_recovery`; `site_public_asset_proxy_budget`; `site_studio_public_asset_abuse_budget` | 3 |
| `20261129160000` | `enable_site_public_entitlement_enforcement`; `site_studio_asset_delivery_bucket_guard` | 2 |

The remaining Nov 29 prefixes in this batch are unique: `29100000`, `29103000`, `29110000`, `29120000`, `29180000`, `29190000`, `29200000`, `29210000`, and `29220000`.

Supabase migration versions are the timestamp prefixes; duplicate versions cannot be treated as two safely ordered independent migrations. Do not apply this batch until every file has a unique version and the dependency order is reviewed. Do not simply rename files without first reconciling the intended sequence and all environments' migration histories.


## 2B. Public-asset budget reconciliation against deployed Edge Function

Testing001's deployed `site-public-asset` Edge Function is ACTIVE v3. A read-only fetch of the deployed source confirms it calls both:
- `reserve_site_public_asset_request_budget`
- `reserve_site_public_asset_bytes`

It enforces a 3 MiB maximum object size and reserves against a 5 MiB per-object ceiling. The live SQL definition of `reserve_site_public_asset_bytes` also contains the 5,242,880-byte (5 MiB) ceiling and grants EXECUTE only to `service_role`.

The two Nov 29 source files sharing prefix `20261129150000` disagree:
- `site_public_asset_proxy_budget` is a stale proposal: its header says the Edge handler does not call the reservation RPCs, and its byte RPC caps reservation at 3 MiB.
- `site_studio_public_asset_abuse_budget` uses the 5 MiB reservation ceiling consistent with deployed v3 and the live SQL function.

The live Testing001 ledger records both migration names under distinct Nov 28 versions (`20261128193158` and `20261128193326`), and the later 5 MiB definition is the current installed behavior. Do not reapply the stale 3 MiB file or treat both same-prefix Nov 29 files as independent. Preserve the 3 MiB bucket/object cap and 5 MiB reservation ceiling as separate invariants in one reconciled forward source.

## 3. Concrete dependency inversion at 29160000

`20261129160000_enable_site_public_entitlement_enforcement.sql` calls:

- `private.site_preview_publishing_release_ready()`
- `public.site_public_asset_delivery_is_enabled()`
- `public.site_project_has_public_entitlement(uuid)`

In the Nov 29 source batch, the private preview readiness function is introduced/replaced by the later `20261129180000_site_studio_preview_private_asset_bucket.sql` and then tightened by `20261129190000_site_studio_preview_publish_activation_switch.sql`. The 29160000 enablement file is therefore ordered before the final readiness dependency it invokes. The 29160000 sibling bucket-guard migration instead defines readiness against the legacy `site-studio-assets` bucket. The 29180000 migration moves the Preview readiness predicate to `site-studio-assets-private`.

The enablement file also changes `public_enforcement_enabled` to true inside its transaction. It is not a harmless schema prerequisite. It must remain a separately reviewed final release action after the final predicates, Storage configuration, complete published-site inventory, and Edge integration have been verified. Do not apply it as part of a blind migration replay.

## 4. Canonical Test Mode lock-order re-review (29220000)

The pending `20261129220000_site_test_payment_canonical_finalizer.sql` now expresses the intended order for its supported Test Mode paths:

1. The finalizer probes the order's immutable project/owner association without locking the order.
2. It acquires the per-user advisory lock shared with account-deletion preparation.
3. It rechecks Auth-user existence, suspension/ban state, and the durable deletion-job barrier.
4. It acquires the project-scoped advisory lock.
5. It locks the payment-order row.
6. It locks publication, then billing, then project rows, and re-reads publication/billing after the project row lock.
7. The expiry worker discovers candidates without row locks, then acquires/rechecks the per-user lock, the project advisory lock, and publication -> billing -> project row locks before rechecking and applying expiry.

The pending publish/unpublish RPCs also acquire the per-user guard and project advisory lock before their row mutations. This is materially better than the installed Testing001 expiry worker described in the prior audit: the installed worker still uses billing-first `FOR UPDATE SKIP LOCKED` and does not participate in the deletion/project advisory-lock protocol.

The SQL comments at the top of 29220000 contain one misleading sentence saying the expiry lock order is “billing -> publication -> project”; the executable expiry function below correctly locks publication -> billing -> project. Correct that comment before considering the migration review complete.

This source review is not a concurrency proof. No disposable PostgreSQL replay or two-session test was run. The pending migration has not been applied to Testing001.

## 5. Canonical finalizer still needs composition review

The earlier repair migrations at 29130000 and 29150000 dynamically patch the prior finalizer to support trial-published conversion and exact expired paused-trial recovery. The later 29180000 migration replaces the finalizer with a full definition, which can erase those repair branches. The 29220000 migration supplies another full finalizer definition and must be checked for preservation of all approved recovery states, including the original publication/version identity and timestamp.

The 29220000 source does contain explicit trial conversion and paused-trial restoration branches. That is promising source evidence, but it does not substitute for comparing every required predicate against the earlier recovery contract and executing the disposable regression matrix. Keep this item open until that review and runtime verification are complete.

## 6. Asset budget migration collision remains unresolved

The two 29150000 budget migrations define the same budget table and RPCs but disagree on the maximum byte reservation parameter:

- `site_public_asset_proxy_budget`: 3 MiB reservation maximum.
- `site_studio_public_asset_abuse_budget`: 5 MiB reservation maximum.

The Edge handler's actual object limit is 3 MiB, while its reservation maximum is 5 MiB. The canonical SQL must accept the 5 MiB reservation ceiling while retaining the independent 3 MiB object-size validation. The current handler's request/byte budget integration and its deployed version must be tested together; stale comments in one migration claim the handler does not call the reservation RPCs.

## 7. Next safe sequence

1. Resolve the duplicate version prefixes into unique, dependency-correct versions without changing already-applied history.
2. Reconcile the Nov 29 source files against Testing001's installed objects and the live migration ledger; explicitly account for known schema drift.
3. Produce one canonical asset-budget migration and one canonical payment finalizer that preserve the exact recovery semantics.
4. Correct the 29220000 lock-order comment and inspect every privileged SQL/Edge writer against the shared lock protocol.
5. Replay the proposed sequence in a disposable PostgreSQL/Supabase environment, run the relevant SQL/PGlite tests, and run real two-session concurrency cases for expiry vs publish/unpublish, deletion vs finalization, and concurrent payment reconciliation/finalization.
6. Only after successful recorded tests, request explicit approval for a Testing001 migration. Keep Production untouched until separately reviewed and explicitly approved.

## 8. PR state and actions not taken

At the time of this audit, PR #2 is open, draft, and unmerged. GitHub reports `mergeable=true` on the latest metadata read; this only reports GitHub's current mergeability calculation and is not approval to merge or evidence that tests passed.

No migration was applied. No SQL was executed against Testing001 in this pass beyond reading migration history. No CI workflow was run. No payment, account, Auth, Storage, cron, deployment, or merge action was performed.

A follow-up read-only GitHub API check found the latest head commit has one commit status: `Vercel = failure`, with description `Deployment rate limited — retry in 24 hours.` The commit has zero GitHub Check Runs. The PR API currently reports `mergeable=true` but `mergeable_state=unstable`; an earlier metadata read briefly returned `mergeable=false`, so mergeability is not stable evidence of readiness. No CI or deployment was triggered by this audit.

