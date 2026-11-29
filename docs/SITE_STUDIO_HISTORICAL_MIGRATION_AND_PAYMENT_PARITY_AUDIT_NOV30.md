# Site Studio historical migration recovery and payment parity audit — 30 Nov 2026

## Scope and safety

This audit covers the two absent historical migration bodies, duplicate timestamp files, Preview replay/test readiness, and the six payment Edge Functions. It is based on the current PR branch `fix/razorpay-testing001-preview-cors`, Testing001 project `vctyqqzedytovfsayqae`, and read-only source/database inspection.

No database migration was applied. No Edge Function was deployed. No Storage object, bucket, policy, account, payment, or Production setting was changed. PR #2 remains draft/open/unmerged.

## 1. Missing historical SQL bodies

The Testing001 migration ledger identifies these applied historical versions whose SQL files are absent from the branch:

- `20261127050231_site_studio_one_time_publishing_orders`
- `20261128064423_site_studio_test_payment_ledger`

A Library search for the exact versions/names and a GitHub commit search in `black-jee/bringmyweb-backup` did not recover either original body. The similarly named `supabase/validation/site_studio_test_payment_ledger_proposal.sql` is a proposal/validation artifact, not proof of the applied historical body.

### What can be reconstructed from Testing001

Read-only catalog inspection confirms the current schema contains:

- `private.site_publishing_orders` with project/owner, plan, amount/currency, duration, receipt, provider order/payment IDs, status, creation/payment timestamps, client request ID and provider request timing.
- `private.site_test_payment_orders` with project/owner, client request ID, plan, amount/currency, duration, receipt, provider references, status, verification/webhook state, duplicate count and lifecycle timestamps.
- `private.site_test_payment_webhook_events` with provider event/order/payment references, payload hash, event timestamp, delivery/processing state and duplicate linkage.
- `public.site_billing_accounts`, `private.site_billing_agreements`, and billing enforcement/payment-lane settings.

This is current-state evidence only. Later migrations have altered some columns, constraints, functions and ACLs; current catalog state cannot establish the original ordering, intermediate definitions, data backfills, or exact historical grants/triggers.

### Recovery decision

Do not fabricate or label a current-schema snapshot as the original historical migration. The correct deliverable is a clearly labelled reconstruction package, separate from executable migrations, containing:
1. current table/constraint/index/trigger definitions;
2. current function definitions and ACLs;
3. the applied migration ledger entries;
4. references to later migrations that superseded each object;
5. an explicit unknowns list for historical data transformations and transient definitions.

Until that package is compared against a trusted backup/archive or deployment artifact, the two original versions remain unrecovered and their executable migration bodies must not be recreated under the historical filenames.

## 2. Duplicate migration timestamps — applied-ledger reconciliation

Testing001 already records the logical migration names below at distinct earlier versions. The branch contains additional files with duplicate 29 Nov timestamps:

| Duplicate branch file | Matching logical migration already recorded in Testing001 | Earlier applied version |
|---|---|---:|
| `20261129130000_repair_paid_trial_publication_finalization.sql` | `repair_paid_trial_publication_finalization` | `20261128204136` |
| `20261129130000_site_studio_publish_activation_release_gate.sql` | `site_studio_publish_activation_release_gate` | `20261128192208` |
| `20261129140000_owner_scoped_test_payment_reconciliation.sql` | `owner_scoped_test_payment_reconciliation` | `20261128204338` |
| `20261129140000_site_studio_private_asset_release_gate.sql` | `site_studio_private_asset_release_gate` | `20261128192904` |
| `20261129150000_repair_expired_trial_paid_order_recovery.sql` | `repair_expired_trial_paid_order_recovery` | `20261128204724` |
| `20261129150000_site_studio_public_asset_abuse_budget.sql` | `site_studio_public_asset_abuse_budget` | `20261128193326` |
| `20261129160000_enable_site_public_entitlement_enforcement.sql` | `enable_site_public_entitlement_enforcement` | `20261128205310` |
| `20261129160000_site_studio_asset_delivery_bucket_guard.sql` | `site_studio_asset_delivery_bucket_guard` | `20261128193640` |

The two files in each timestamp group are distinct SQL bodies; timestamp collision is not evidence that one is a duplicate of the other. A timestamp-only rename would cause replay of operations whose logical migration is already recorded and may duplicate data-dependent rollout effects or overwrite later function definitions.

Specific sequencing hazards already identified:
- The 13:00 and 15:00 repair files are transient finalizer repairs that are superseded by later full function replacements.
- The 16:00 asset-bucket guard requires the legacy bucket to be private, but Testing001 intentionally retains the legacy bucket as public for compatibility. Do not apply that guard as written.
- The 16:00 entitlement enforcement is a data-dependent rollout and predates later Preview bucket/switch definitions.
- The 18:00 private Preview bucket and 19:00 Preview activation switch are already recorded at `20261128194539` and `20261128194915` respectively; they must not be replayed merely because branch filenames differ.

Safe resolution requires byte-for-byte body hashes against a trusted archive, plus a dependency/supersession matrix. If a body is identical to an already-applied logical migration, retain provenance in non-executable audit material and remove/retire the duplicate executable copy only after review. If materially different, treat it as a new follow-up migration only after checking side effects, current state, function dependencies and idempotency. No automatic timestamp reassignment is safe.

## 3. Payment Edge Function source/live parity

### Current branch source

All six branch handlers use the evidence-first flow:

| Handler | Evidence RPC | Fulfillment RPC |
|---|---|---|
| `razorpay-test-order-webhook` | `record_site_test_payment_webhook_evidence` | `fulfill_site_test_payment_webhook_evidence` |
| `verify-site-test-payment` | same Test Mode evidence RPC | same Test Mode fulfillment RPC |
| `reconcile-site-test-payment-order` | same Test Mode evidence RPC | same Test Mode fulfillment RPC |
| `razorpay-order-webhook` | `record_site_publishing_payment_evidence` | `fulfill_site_publishing_payment_evidence` |
| `verify-site-publishing-payment` | same publishing evidence RPC | same publishing fulfillment RPC |
| `reconcile-site-publishing-order` | same publishing evidence RPC | same publishing fulfillment RPC |

The current source files were inspected individually. They first persist independently verified provider evidence and then invoke fulfillment separately. They no longer call the legacy single-step finalizer directly.

### Currently deployed Testing001 versions

Read-only inspection of deployed Edge Function source confirms the live versions still use the older single-step RPCs:

| Handler | Live version | Live RPC currently called |
|---|---:|---|
| `razorpay-test-order-webhook` | 7 | `complete_site_test_payment_from_webhook` |
| `verify-site-test-payment` | 12 | `complete_site_test_payment_order` |
| `reconcile-site-test-payment-order` | 10 | `complete_site_test_payment_order` |
| `razorpay-order-webhook` | 10 | `complete_site_publishing_order_from_webhook` |
| `verify-site-publishing-payment` | 14 | `complete_site_publishing_order` |
| `reconcile-site-publishing-order` | 11 | `complete_site_publishing_order` |

This is a confirmed live mismatch, not a branch-source gap.

### Required deployment order

The evidence-first handlers depend on:
- `20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql`
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`

Neither migration has been applied to Testing001. Deploying the new handlers before those SQL functions exist would break payment verification, reconciliation and webhook processing. Applying SQL without the matching handlers would leave the old live behaviour in place.

Required order: recover/reconcile migration history; validate both SQL migrations and all dependent migrations in a disposable PostgreSQL database; review ACLs and transaction/lock semantics; explicitly approve/apply the SQL to Testing001; verify RPCs and grants; deploy the six matching handlers; then test captured payments, duplicate webhook deliveries, account deletion between evidence and fulfillment, failed/pending captures, retries, amount/currency mismatches, and legacy billing exceptions.

## 4. Preview replay and tests

The repository's `package.json` defines the comprehensive test commands:
- `npm run test:billing-edge-runtime` — Deno type-checks the payment handlers and asset proxy.
- `npm run test:billing-sql-runtime` — PGlite integration suite covering one-time orders, Test Mode ledger, entitlements, trial lifecycle, account deletion, evidence/fulfillment and publishing-payment evidence.
- `npm run test:payment-validation` — combines Edge runtime and SQL runtime tests plus Razorpay/Test Mode contract tests.
- `npm run test:asset-budget-runtime` — PGlite asset budget and expired-trial lifecycle tests.

The earlier Render attempt `dep-dc68pvmq1p3s73d59e50` built commit `37a0763cc45a23c4e33860601c35ad4e65c2cd5a` and reported 11 passing / 1 failing Test Mode ledger test. The failure was a fixture collision on the unique partial index `site_test_payment_one_open_intent_uidx`. The source fix in `07e727ae` isolates malformed payment fixtures on a disposable project, but that fix has not yet been executed by Render or CI.

A full disposable replay and payment/storage test pass is therefore **not yet evidenced**. Testing against the already-populated Testing001 database is not a substitute for a clean replay. No live migrations were applied as a shortcut.

## 5. Current conclusion

Completed in this audit:
- confirmed the two absent historical migration identities and that no original body was recovered by the available Library/GitHub search;
- inspected current Testing001 table columns for the missing payment schemas;
- mapped all eight duplicate-timestamp files to already-recorded logical migration identities;
- confirmed the six branch payment handlers use evidence-first RPCs;
- retrieved the six live Testing001 handlers and confirmed all six still use legacy single-step RPCs;
- identified the exact SQL-before-Edge deployment dependency.

Still blocked:
- byte-for-byte recovery or fully reviewed, clearly labelled reconstruction of the two historical migration bodies;
- trusted-source body-hash reconciliation and final retirement/reclassification of the duplicate executable files;
- clean disposable full migration replay and passing end-to-end PGlite/Edge tests;
- approved Testing001 migration application and matching Edge Function deployment.

Production remains fail-closed. This report does not authorize Production schema activation or deployment.


## 6. Historical migration bodies recovered from the applied migration ledger

A second, more authoritative recovery path was found: Testing001's own `supabase_migrations.schema_migrations` table stores the original SQL in its `statements text[]` column. Both target rows have exactly one statement. The statement bodies were retrieved in bounded chunks, reassembled, and checked against the ledger's length and MD5 before writing the files.

| Historical version | Ledger name | Body length | Ledger MD5 | Restored path |
|---|---|---:|---|---|
| `20261127050231` | `site_studio_one_time_publishing_orders` | 31,206 chars | `44b95d500a7481b05e63a1f20db52edf` | `supabase/migrations/20261127050231_site_studio_one_time_publishing_orders.sql` |
| `20261128064423` | `site_studio_test_payment_ledger` | 22,070 chars | `fff2b19954372ce3d3256a10e0c9d35c` | `supabase/migrations/20261128064423_site_studio_test_payment_ledger.sql` |

These are now recovered historical bodies from the applied ledger, not speculative schema reconstructions. Important provenance anomaly: both bodies begin with comments saying “PROPOSAL ONLY” / “Do not apply”. That conflicts with their presence in Testing001's migration ledger and the live schema objects. The comments were preserved byte-for-byte rather than silently edited. Do not replay these files against Testing001; their versions are already applied.

## 7. Duplicate timestamp files reconciled against applied SQL

The same ledger `statements` column was used to retrieve the applied body for each logical migration. Each current branch file was compared as a complete string to its corresponding applied body. All eight comparisons were exact matches (same character count and exact string equality); ledger MD5 values are recorded here:

| Former duplicate file | Applied version/name | Characters | Applied-body MD5 | Result |
|---|---|---:|---|---|
| `20261129130000_repair_paid_trial_publication_finalization.sql` | `20261128204136_repair_paid_trial_publication_finalization` | 9,178 | `00eed64113b7050ec8250acbb3b0cf41` | Exact |
| `20261129130000_site_studio_publish_activation_release_gate.sql` | `20261128192208_site_studio_publish_activation_release_gate` | 18,330 | `eba40334e8cc7e0342d4902ceaa043c2` | Exact |
| `20261129140000_owner_scoped_test_payment_reconciliation.sql` | `20261128204338_owner_scoped_test_payment_reconciliation` | 1,548 | `ab3f4d49feeaebc4176ba05d51b3e873` | Exact |
| `20261129140000_site_studio_private_asset_release_gate.sql` | `20261128192904_site_studio_private_asset_release_gate` | 19,225 | `14af2c34e5b26fe0a9beeaa4848b10fa` | Exact |
| `20261129150000_repair_expired_trial_paid_order_recovery.sql` | `20261128204724_repair_expired_trial_paid_order_recovery` | 1,623 | `eb4c54b67f903a387e713cc9bf67ae2f` | Exact |
| `20261129150000_site_studio_public_asset_abuse_budget.sql` | `20261128193326_site_studio_public_asset_abuse_budget` | 8,706 | `8a597e51aabcdc4d26401f63d4c8636f` | Exact |
| `20261129160000_enable_site_public_entitlement_enforcement.sql` | `20261128205310_enable_site_public_entitlement_enforcement` | 1,332 | `feecf5f7d91ffb4b48513686cf3bd431` | Exact |
| `20261129160000_site_studio_asset_delivery_bucket_guard.sql` | `20261128193640_site_studio_asset_delivery_bucket_guard` | 1,717 | `51de0f3715b0234eca726d3b739de67f` | Exact |

Each body was restored under its actual applied version filename, and the duplicate 29 Nov executable copy was deleted. The public asset budget PGlite test was updated to pin the canonical applied version `20261128193326`. This is a content-proven rename/reconciliation, not timestamp reassignment. The eight logical migration bodies are preserved exactly; no SQL content was rewritten.

## 8. Remaining verification gate

The source-history recovery and duplicate-file reconciliation are now complete. The clean, complete Preview migration replay and the integrated payment/storage/ACL/duplicate-event/recovery test run are still not evidenced. The evidence-first SQL migrations `20261130030000` and `20261130060000` remain unapplied to Testing001. Therefore the six branch handlers must not yet be deployed: the user's deployment authorization is conditional on those SQL dependencies being validated and installed first.

No Testing001 or Production migration was applied in this recovery step. No Edge Function deployment or Production activation occurred.


## 9. Correction to the initial recovery status

Sections 1 and 5 were written before the migration ledger's `statements` column was inspected. Their statement that the original bodies were not recovered reflected the Library/GitHub search result at that time and is superseded by Section 6. Both complete historical SQL bodies are now recovered exactly from the Testing001 applied migration ledger and restored under their original filenames. The remaining historical concern is the provenance anomaly in their leading comments, not absence of SQL bodies.
