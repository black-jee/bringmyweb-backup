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
