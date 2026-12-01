# Testing001 Site Studio Edge Function source parity — 30 Nov 2026

Target: Supabase Testing001 (`vctyqqzedytovfsayqae`), source branch `fix/razorpay-testing001-preview-cors`.

This is a read-only comparison of active deployed Edge Function source against the current Git branch. No Edge Function was deployed and no database object was changed.

## Result

The six active payment handlers differ from the current branch. The active public-asset handler matches the branch byte-for-byte at its `index.ts` entrypoint.

| Function | Active version | Deployed RPC path | Current branch RPC path | Entry source match |
|---|---:|---|---|---|
| `razorpay-test-order-webhook` | 7 | `complete_site_test_payment_from_webhook` | `record_site_test_payment_webhook_evidence` then `fulfill_site_test_payment_webhook_evidence` | No |
| `verify-site-test-payment` | 12 | `complete_site_test_payment_order` | `record_site_test_payment_webhook_evidence` then `fulfill_site_test_payment_webhook_evidence` | No |
| `reconcile-site-test-payment-order` | 10 | `complete_site_test_payment_order` | `record_site_test_payment_webhook_evidence` then `fulfill_site_test_payment_webhook_evidence` | No |
| `razorpay-order-webhook` | 10 | `complete_site_publishing_order_from_webhook` | `record_site_publishing_payment_evidence` then `fulfill_site_publishing_payment_evidence` | No |
| `verify-site-publishing-payment` | 14 | `complete_site_publishing_order` | `record_site_publishing_payment_evidence` then `fulfill_site_publishing_payment_evidence` | No |
| `reconcile-site-publishing-order` | 11 | `complete_site_publishing_order` | `record_site_publishing_payment_evidence` then `fulfill_site_publishing_payment_evidence` | No |
| `site-public-asset` | 3 | Existing delivery/budget RPC path | Same delivery/budget RPC path | Yes |

The deployed Test Mode webhook currently calls the older single-transaction `complete_site_test_payment_from_webhook` RPC. It does not yet use the branch's evidence-first record/fulfill split. The deployed publishing webhook similarly calls the older single finalizer. Checkout verification and reconciliation handlers also still call the older finalizer RPCs.

## Deployment dependency

The branch's new Edge Function call paths depend on the forward migrations that create the evidence tables and service-role-only RPCs:

- `20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql`
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`

Those migrations have not been applied to Testing001. Therefore deploying the new branch Edge Functions before installing and verifying their database RPC dependencies would break payment verification/reconciliation/webhook paths. Conversely, applying the migrations without deploying the matching Edge Function source leaves the new evidence-first path unused.

The safe rollout order is: reconcile migration history and dependencies; validate the migration bundle on disposable PostgreSQL; obtain approval and apply the reviewed migrations to Testing001; verify RPC ACLs and behavior; deploy the matching Edge Functions; then test captured-payment recovery, duplicate delivery, account deletion, and pending fulfillment. Production remains separate.

## Related build repair

The latest Render build reached the PGlite SQL runtime suite: 11 tests passed and `test-mode-payment-ledger-pglite.test.ts` failed with `column reference "project_id" is ambiguous`. Commit `e8d287b939ac17d4394045a1d0a13c1c7188666b` qualifies the two UPDATE targets in the canonical Test Mode finalizer. That repair has not yet been rerun.

## No changes performed

- No Edge Function deployment.
- No SQL migration or schema change.
- No Storage bucket or policy change.
- No payment, account, or user data change.
- No readiness flag change.
- No hosting deployment or merge.
- PR #2 remains draft/open/unmerged.


## Reconciliation refresh — 1 Dec 2026

The earlier inventory above is historical and is superseded for the functions listed below. A fresh read-only fetch of Testing001 active Edge Function source was compared with the exact branch entrypoint files on `fix/razorpay-testing001-preview-cors`. No deploy or database change was performed.

| Function | Active Testing001 version | Entry source result |
|---|---:|---|
| `razorpay-test-order-webhook` | 10 | Exact byte-for-byte match |
| `verify-site-test-payment` | 15 | Exact byte-for-byte match |
| `reconcile-site-test-payment-order` | 13 | Exact byte-for-byte match |
| `create-site-test-payment-order` | 15 | Exact byte-for-byte match |
| `razorpay-order-webhook` | 13 | Exact byte-for-byte match |
| `verify-site-publishing-payment` | 17 | Exact byte-for-byte match |
| `reconcile-site-publishing-order` | 14 | Exact byte-for-byte match |
| `create-site-publishing-order` | 15 | Exact byte-for-byte match |
| `delete-account` | 20 | Exact byte-for-byte match |
| `site-public-asset` | 5 | Not byte-identical; reviewed differences are inline 3 MiB/5 MiB constants versus imports of shared constants with the same values, plus comments. No behavioral difference identified in the reviewed diff. |

Thus, 9 of 10 payment/account entrypoints plus the public asset entrypoint were reviewed; **10 of 11 entrypoints are byte-identical** and the remaining entrypoint has only the described constant-source/comment differences. This is entrypoint comparison, not a cryptographic comparison of every transitive dependency or a full behavioral proof. In particular, deployed Edge Function versions must still be paired with the live database RPC/migration state before rollout.

The previous rows showing versions 7/12/10/10/14/11/3 and claiming that payment handlers still used the old finalizers are historical snapshots, not current status. The current deployed payment handlers listed above now match the branch entrypoint call paths. This does not establish that the required branch migrations are installed in Testing001.

No Edge Function was deployed, no SQL was applied, no provider payment was initiated, no secret or environment setting was changed, and no hosting deployment or merge was performed. PR #2 remains draft/open/unmerged.


## Testing001 database follow-up — 1 Dec 2026

A fresh read-only query of `supabase_migrations.schema_migrations` confirms that the database has recorded the following relevant forward migrations (these are live ledger versions, not necessarily the source filenames' timestamp prefixes):

- `20261130094137` — `harden_account_deletion_completion_barrier`
- `20261130094142` — `split_test_payment_webhook_evidence_and_fulfillment`
- `20261130094147` — `serialize_site_trial_claim_with_account_deletion`
- `20261130094153` — `preserve_site_payment_history_on_account_deletion`
- `20261130094212` — `split_site_publishing_payment_evidence_and_fulfillment`
- `20261130094250` — `payment_evidence_retry_compatibility`
- `20261130094254` — `account_deletion_operator_recovery`
- `20261130094259` — `require_storage_cleanup_receipt_for_account_deletion`
- `20261130094305` — `durable_payment_evidence_upload_lifecycle`

The wider 30 Nov ledger slice contains 21 entries from `20261130093043` through `20261130094824`, including payment-creation schema barrier, private-asset/deletion guards, canonical Test Mode finalizer, project rename, publication lock protocol, conflict constraint, and finance/FK indexes. The exact source SQL-to-live-definition equivalence for every entry has not yet been established; the live migration ledger name alone is not proof of byte-identical migration content.

Read-only catalog inspection also confirms these functions exist in Testing001: `record_site_test_payment_webhook_evidence`, `fulfill_site_test_payment_webhook_evidence`, `record_site_publishing_payment_evidence`, `fulfill_site_publishing_payment_evidence`, and `complete_account_deletion_storage`. All five are SECURITY DEFINER with an empty pinned search_path. Catalog privilege checks returned EXECUTE=false for anon and authenticated, EXECUTE=true for service_role. The deletion completion function is likewise service-role-only.

This supersedes earlier statements in this document that the evidence-split migrations had not been applied to Testing001. No write was issued during this refresh. Remaining work is a migration-source/live-definition reconciliation and end-to-end behavior confirmation; do not reapply these already-recorded migrations. No Primary/Production action is implied.


## Migration source coverage gap — 1 Dec 2026

A recursive read-only Git tree inventory of the branch contains 117 SQL migration files. Comparing the 21 live Testing001 ledger entries in the 30 Nov sequence against checked-in migration filenames/names shows that the live database contains forward changes for which no clearly corresponding standalone migration source is present in this branch. At minimum, the following live ledger names have no same-named migration file in the branch inventory:

- `site_studio_payment_creation_schema_barrier` (live version `20261130093043`)
- `restore_publication_project_lock_protocol` (live version `20261130094238`)
- `payment_evidence_retry_compatibility` (live version `20261130094250`)
- `account_deletion_operator_recovery` (live version `20261130094254`)
- `require_storage_cleanup_receipt_for_account_deletion` (live version `20261130094259`)
- `durable_payment_evidence_upload_lifecycle` (live version `20261130094305`)
- `cover_site_studio_foreign_key_indexes` (live version `20261130094824`)

The live `add_platform_finance_fk_indexes` entry (`20261130094742`) has an older branch migration with the same name at `20261113120000_add_platform_finance_fk_indexes.sql`; that filename/name resemblance does not prove that the SQL body matches the live application. Likewise, several other live entries map to branch files with earlier local timestamp prefixes (e.g. `site_studio_account_deletion_private_assets`, `site_studio_version_asset_delete_guard`, and `site_test_payment_canonical_finalizer`). Migration-ledger reconciliation must therefore be based on verified SQL bodies and installed catalog state, not filename timestamps alone.

### Confirmed installed-definition deltas

- The checked-in `20261130020000_harden_account_deletion_completion_barrier.sql` is not the complete current live definition of `public.complete_account_deletion_storage(uuid)`. Testing001 now additionally verifies a non-null cleanup completion timestamp and manifest MD5 receipt, deletes associated `private.payment_evidence_upload_jobs`, and uses a fully pinned empty search_path. The older branch source only checks Auth identity absence and deletes the deletion job. Do not replay or deploy the older source over the stronger live definition.
- The checked-in publishing evidence migration compares `payload_sha256` unconditionally on event replay; the installed Testing001 `record_site_publishing_payment_evidence` definition compares the payload hash only for `verification_source = 'webhook'`, consistent with a later retry-compatibility adjustment. That later migration source is absent from the branch inventory. Do not overwrite the live function with the older source.
- The installed Test Mode evidence recorder retains the source's webhook-only payload-hash replay comparison and both recorders enforce the service-role-only ACL boundary confirmed by catalog inspection.

**Release blocker:** source migration coverage is incomplete for already-installed live changes, and at least two checked-in migration bodies are superseded by later live definitions. Reconstruct the missing migration bodies from trusted source/repository history or explicitly document them as unavailable; never invent SQL or replay an older body to make the ledger appear aligned. A clean disposable replay of the current branch does not prove it can reproduce the current Testing001 schema.

No live write, migration, Edge Function deployment, payment, secret/config change, build, CI dispatch, hosting deployment, or merge was performed for this reconciliation.


## Authoritative Testing001 migration-source reconciliation — 1 Dec 2026

This section supersedes the earlier "seven source files missing" finding above. The seven files were recovered from trusted repository history and are present in the current PR branch. A read-only comparison was performed against the exact SQL stored in Testing001's `supabase_migrations.schema_migrations.statements[1]` for the 21-entry ledger slice from `20261130093043` through `20261130094824`.

### Source body results

- The seven previously missing source files are present in the PR branch under the exact live ledger version/name:
  - `20261130093043_site_studio_payment_creation_schema_barrier.sql`
  - `20261130094238_restore_publication_project_lock_protocol.sql`
  - `20261130094250_payment_evidence_retry_compatibility.sql`
  - `20261130094254_account_deletion_operator_recovery.sql`
  - `20261130094259_require_storage_cleanup_receipt_for_account_deletion.sql`
  - `20261130094305_durable_payment_evidence_upload_lifecycle.sql`
  - `20261130094824_cover_site_studio_foreign_key_indexes.sql`
- Two source bodies were corrected from the trusted installed statements:
  - The Test Mode evidence-split migration now preserves the original strict payload-hash comparison. The later, separately recorded retry-compatibility migration applies the webhook-only exception for API snapshot retries.
  - The publishing evidence-split migration now explicitly enables RLS on `private.site_publishing_payment_evidence`, matching the installed migration body and live catalog.
- After those corrections, 20 of the 21 live migration statements match the checked-in source text byte-for-byte. The remaining foreign-key-index migration differs only in leading comments/formatting; the executable SQL statements match.
- Live catalog inspection confirms RLS is enabled on `private.site_publishing_payment_evidence`, `private.site_test_payment_webhook_events`, and `private.payment_evidence_upload_jobs`. It is not FORCE RLS. Anon, authenticated and service_role have no direct table privileges on those three private evidence tables; trusted SECURITY DEFINER RPCs are the intended access path.

### Remaining migration-version mapping blocker

The 21 migration names and SQL bodies are now reconciled, but 14 checked-in migration filename prefixes still differ from the version recorded in Testing001. The source body is not missing; the local version identity is different.

| Current branch filename prefix | Testing001 ledger version | Migration |
|---|---|---|
| `20261129200000` | `20261130093929` | `site_studio_account_deletion_private_assets` |
| `20261129210000` | `20261130094041` | `site_studio_version_asset_delete_guard` |
| `20261129220000` | `20261130094122` | `site_test_payment_canonical_finalizer` |
| `20261129230000` | `20261130094127` | `site_form_submission_account_deletion_write_guard` |
| `20261130010000` | `20261130094132` | `site_studio_owner_scoped_project_rename` |
| `20261130020000` | `20261130094137` | `harden_account_deletion_completion_barrier` |
| `20261130030000` | `20261130094142` | `split_test_payment_webhook_evidence_and_fulfillment` |
| `20261130040000` | `20261130094147` | `serialize_site_trial_claim_with_account_deletion` |
| `20261130050000` | `20261130094153` | `preserve_site_payment_history_on_account_deletion` |
| `20261130060000` | `20261130094212` | `split_site_publishing_payment_evidence_and_fulfillment` |
| `20261130070000` | `20261130094223` | `site_publication_conflict_constraint` |
| `20261130090000` | `20261130094228` | `website_problem_reports_backend` |
| `20261130100000` | `20261130094233` | `restore_publish_active_account_write_guard` |
| `20261113120000` | `20261130094742` | `add_platform_finance_fk_indexes` |

The other seven entries in this slice already have matching filename prefixes and ledger versions. Do not run `supabase db push`, reapply these migrations, or mark remote history repaired based on name-only matches. Before any future Testing001 migration operation, the 14 version identities must be remapped safely, every test/script/document reference to the old filenames must be updated, and the full disposable replay must pass. The wider historical ledger still has older divergence outside this 21-entry slice.

No live SQL, migration, Storage, Auth, Edge Function, payment, secret, deployment or Production operation was performed during this reconciliation.
