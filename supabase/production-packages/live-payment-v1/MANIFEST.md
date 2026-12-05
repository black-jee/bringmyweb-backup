# Live payment package v1

This is the ordered, approval-gated SQL package for the Live payment lane. It
is deliberately outside `supabase/migrations`: copying these modules into an
automatic migration stream or applying one module in isolation is unsupported.

The installer must run every module in this exact order, inside the reviewed
Production installation procedure, and must stop on the first error. Keep all
Live release flags false until every module, function deployment and Testing001
journey check has succeeded.

| Order | Source module | SHA-256 | Purpose |
| --- | --- | --- | --- |
| 1 | `supabase/proposals/production-payment-mode-boundary.sql` | `41c24d085515a49eaab83adee29ba63f2b78e6a9fd7d2a1851f466139705f036` | Adds immutable payment-mode separation and prevents cross-mode evidence. |
| 2 | `supabase/proposals/production-payment-legacy-mode-guards.sql` | `ddb61dae68dfb05d7629bdfa264d68ce09f9464ebd33561b6f70d70a74f36f16` | Keeps legacy/Test payment procedures from accepting Live records. |
| 3 | `supabase/proposals/production-payment-live-rpcs.sql` | `fe74fdf1fef430b32e249c36f5159c19fd836f8ee1c750b08d9bcdfc265b13e9` | Creates the Live publishing order, evidence and entitlement RPC boundaries. |
| 4 | `supabase/proposals/production-payment-live-upgrades.sql` | `da1d35180b2c072a82676a188e1cf8ad7bc14b70e62b7c887612a32b3b6c062d` | Adds the locked proration quote and Live upgrade ledger. |
| 5 | `supabase/proposals/production-payment-live-history-refund-review.sql` | `a44956fe362d2600f0f9daa6f45e5c2595dfbe62f2befa735f16fc341ab4aad1` | Adds owner-scoped billing history and non-executing refund reviews. |

| 6 | `supabase/proposals/production-payment-live-upgrade-claim.sql` | `a0e30e606d8e9c1aa31f232561ddb532f6d9a9e53155ef8d7317571374f4c58c` | Adds a closed atomic provider claim and rechecks captured Live evidence immediately before provider POST. |

This is an intermediate validation package, not the complete approved launch installation. Later trial, retention, grant and frontend modules remain pending. Never activate this package in isolation.

## Required verification

1. Check every source file against the SHA-256 value above before installation.
2. Run `production-payment-mode-boundary.test.sql` and
   `production-payment-rpc-isolation.test.sql` on a fresh PostgreSQL 17 fixture.
3. Validate Live-only functions in isolated runtime tests with mocked provider
   transport. Their Production project lock deliberately denies Testing001.
   Use the separately named Test Mode lane for Testing001 customer acceptance.
4. Execute the customer test matrix: payment-mode isolation, cancellation and
   recovery, duplicate-payment prevention, proration, history, refund review,
   expiry and deletion.
5. Re-check grants, RLS, `SECURITY DEFINER` search paths and direct PostgREST
   denial. Only then prepare the target-specific Production install approval.

This package never copies customers, orders, payments, websites, subscriptions
or Storage objects between Testing001 and Production.

Deploy the matching handlers listed in [FUNCTIONS.md](FUNCTIONS.md) only after
the SQL package has passed its isolated PostgreSQL validation.

## Nine-module atomic review candidate

The historical six-module SHA-256 table above remains a regression contract. The extended ordered inventory is pinned by exact Git blob IDs in [ATOMIC-CANDIDATE.json](ATOMIC-CANDIDATE.json). It includes trial entitlement, financial retention and manual refund-review operator SQL. The same manifest lists the separate five-module Testing001 lane. `scripts/assemble-launch-payment-candidate.py --lane production` emits one review-only transaction; it never connects to a database. The CI runner replays the atomic transaction against the pinned disposable baseline. These are not final release approvals. Legacy closure, grant review, existing Test history reconciliation, hosted installation and customer acceptance remain required.

## Legacy payment closure (module 10)

Production-only final closure revokes all external execute privileges on eleven legacy payment RPC signatures. It rejects any existing Test-mode order or evidence before closure. The old endpoints and function definitions are retained for historical review, not enabled for Production. The separate Testing001 lane and its recovery RPCs are unchanged. Production frontend recovery selects reconcile-my-site-live-publishing-order and not the legacy endpoint. The six historical Edge callers (create-site-publishing-order, reconcile-my-site-publishing-order, reconcile-site-publishing-order, verify-site-publishing-payment, razorpay-site-publishing-webhook and razorpay-order-webhook) must not be deployed to Production with the Live lane. Final grant/HTTP verification remains required.
