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
