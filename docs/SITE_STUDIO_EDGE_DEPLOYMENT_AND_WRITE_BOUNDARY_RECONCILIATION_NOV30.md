# Site Studio live Edge Function and write-boundary reconciliation

Scope: read-only comparison of Testing001 and the current source branch. No function was deployed, no SQL was applied, and no payment or Storage state was changed.

## Live Edge Function inventory

Testing001 currently reports these Site Studio/payment-related Edge Functions as ACTIVE:

| Function | Active version | JWT verification |
|---|---:|---|
| create-site-test-payment-order | 12 | true |
| verify-site-test-payment | 12 | true |
| reconcile-site-test-payment-order | 10 | true |
| reconcile-site-publishing-order | 11 | true |
| create-site-publishing-order | 13 | true |
| verify-site-publishing-payment | 14 | true |
| razorpay-test-order-webhook | 7 | false |
| razorpay-webhook | 15 | false |
| site-public-asset | 3 | false |
| billing-subscription-preflight | 15 | true |
| delete-account | 17 | true |

This is a live deployment inventory, not proof that deployed source equals the current Git branch. Active version numbers and deployment hashes must be compared with source artifacts before any rollout.

## Source call-site findings

Reviewed current branch source for the following handlers:

- `create-site-test-payment-order`: invokes authenticated `create_site_test_payment_order`; no explicit schema-install readiness preflight observed.
- `verify-site-test-payment`: verifies Razorpay checkout signature, then calls the service-role finalization RPC; no explicit schema-install readiness preflight observed.
- `reconcile-site-test-payment-order`: reconciles provider state and invokes finalization for verified payment; no explicit schema-install readiness preflight observed.
- `razorpay-test-order-webhook`: validates Test Mode configuration and webhook signature before calling the webhook finalization RPC; no explicit schema-install readiness preflight observed.
- `site-public-asset`: public asset-delivery handler uses service-role budget RPCs and legacy/private bucket fallback. This is a delivery/read path with accounting writes; it must receive a deliberate policy decision, not a blanket account-write block.
- `delete-account`: remains a platform safety/cleanup path and must not be disabled by the Site Studio schema gate.

The canonical Test Mode payment finalizer migration checks Preview publication readiness and active-account/deletion state. Those checks are important but are not equivalent to schema-install readiness. The canonical finalizer also preserves a specific lock order and recovery semantics; the new gate must be added without moving or bypassing those checks.

## Critical design distinctions

1. **New checkout vs existing payment recovery:** schema-pending state must deny new provider-order creation. Existing captured/authorized payment recovery must follow a separately tested idempotent recovery policy; do not strand a verified payment by indiscriminately blocking finalization.
2. **Public asset delivery vs owner writes:** public delivery and its budget accounting need a separately defined availability contract. Do not disable public reads, asset cleanup, or pruning accidentally.
3. **Account deletion:** deletion preparation and persisted-manifest cleanup must remain usable while Site Studio writes are paused.
4. **Deployed source drift:** current branch source and active Edge Function versions are separate evidence. Before deployment, fetch/compare deployed function source or verify the deployment hash against the exact source bundle.

## Required next implementation/test sequence

- Add a private fail-closed schema-install state and predicate with no client write path.
- Add checks to new owner write RPCs and public submission mutation internals, preserving ownership, active-account lock, entitlement, and idempotency checks.
- Add the same predicate to authenticated direct-DML policies, retaining narrow column grants.
- Remove browser-side Storage DELETE policies; add schema readiness to Storage INSERT/UPDATE paths while retaining ownership and account-deletion checks.
- Split payment order initiation from verified existing-order recovery and test both paths.
- Keep account deletion and required payment recovery available under the explicitly approved pause policy.
- Decide and test the public asset-delivery/accounting policy independently.
- Compare deployed function source/version hashes against the intended source before any deployment.
- Run disposable PostgreSQL migration replay, policy/ACL tests, Edge handler tests, and real concurrent payment/deletion tests.

## Status

This document records an audit only. No migration, policy, grant, bucket, function, environment variable, payment, account, deployment, or merge was changed. PR #2 must remain draft/open/unmerged.


## Live source parity refresh — 1 Dec 2026

The version numbers in the inventory above are an earlier snapshot. A fresh read-only inventory and source comparison found these current Testing001 versions: `create-site-test-payment-order` v15, `verify-site-test-payment` v15, `reconcile-site-test-payment-order` v13, `razorpay-test-order-webhook` v10, `create-site-publishing-order` v15, `verify-site-publishing-payment` v17, `reconcile-site-publishing-order` v14, `razorpay-order-webhook` v13, `site-public-asset` v5, and `delete-account` v20. All ten active function entrypoints were fetched from Testing001; the first nine listed payment/account handlers are byte-identical to their branch entrypoints. The public asset entrypoint is not byte-identical because the deployed source keeps 3 MiB and 5 MiB values inline while the branch imports shared constants with the same values; the reviewed diff also contains comment changes. No behavior difference was identified in that diff.

This refresh supersedes the earlier version numbers and the statement that all six payment handlers still use the older finalizer. It does **not** prove transitive dependency parity, live database RPC/migration parity, or end-to-end behavior. The earlier rollout dependency warning remains: branch payment code must only be paired with the database RPC definitions and ACLs it expects. Confirm the installed Testing001 migration state and exact RPC definitions before authorizing any rollout.

No Edge Function deployment, SQL change, provider payment, secret change, hosting deployment, or merge was performed. PR #2 remains draft/open/unmerged.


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
