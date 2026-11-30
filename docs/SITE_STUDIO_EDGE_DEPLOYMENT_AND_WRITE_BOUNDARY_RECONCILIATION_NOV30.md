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
