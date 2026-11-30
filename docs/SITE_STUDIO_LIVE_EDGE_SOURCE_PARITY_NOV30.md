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
