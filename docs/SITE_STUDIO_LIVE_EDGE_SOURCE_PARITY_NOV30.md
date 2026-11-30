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


## Superseding deployment update — 30 Nov 2026

The earlier deployment inventory above is a historical snapshot and is superseded for the seven functions listed below. Following explicit user approval, these seven functions were deployed to Supabase Testing001 only from `fix/launch-critical-safety-20261130`, then fetched back from Supabase and confirmed `ACTIVE`:

| Function | Active version after approved deployment | JWT verification |
|---|---:|---|
| `razorpay-order-webhook` | 11 | false |
| `razorpay-test-order-webhook` | 8 | false |
| `verify-site-publishing-payment` | 15 | true |
| `verify-site-test-payment` | 13 | true |
| `reconcile-site-publishing-order` | 12 | true |
| `reconcile-site-test-payment-order` | 11 | true |
| `delete-account` | 18 | true |

The existing JWT verification settings were preserved. Deployed payment handlers use the evidence-recording then fulfillment RPC paths; the account-deletion handler includes the storage-cleanup receipt/recovery path. Deployed source was inspected after deployment for the expected RPC calls and absence of the legacy combined `finalize_site_*` payment RPC calls.

This verifies deployment state and source presence, **not end-to-end runtime behavior**. No post-deployment invocation evidence was present in the queried log window. No real payment, webhook replay, account deletion, or destructive smoke test was performed.

The separate Site Studio schema-installation readiness marker remains `ready=false`; the two database order-insert guards remain enabled. No Render/Vercel deployment, CI run, migration apply, or readiness activation was performed by this deployment update. Primary was not touched. PR #2 remains draft/open/unmerged.
