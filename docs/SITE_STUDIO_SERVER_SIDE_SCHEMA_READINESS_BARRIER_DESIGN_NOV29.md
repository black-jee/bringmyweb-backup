# Site Studio server-side schema-readiness barrier design

Date: 2026-11-29  
Repository: `black-jee/bringmyweb-backup`  
Branch: `fix/razorpay-testing001-preview-cors`  
Scope: source architecture review only. This document does not create or enable a gate.

## Why the frontend flag is insufficient

The Production UI currently checks the build-time value `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY` in `src/site-studio/SiteStudioApp.jsx`. When false, the normal workspace does not mount. This is useful defense in depth, but it is not an authorization boundary: an authenticated client can call Supabase RPCs, exposed tables, Storage, or Edge Functions without rendering the React application.

The Test Mode payment Edge Functions independently check `DIMW_TEST_PAYMENT_LANE_ENABLED` and `RAZORPAY_MODE`. Those variables protect the Test Mode lane, not the installation state of the Site Studio schema. Disabling the Test Mode lane is not the right schema-readiness mechanism and is explicitly outside this design.

## Proposed source-of-truth contract

Create a private, singleton release-control record for the Site Studio schema installation, separate from billing and payment-lane configuration. It should contain at least:

- stable singleton key;
- explicit `schema_ready` boolean, default false;
- monotonically increasing schema/release generation or immutable approved migration-set identifier;
- `approved_at`, `approved_by`, and a non-secret approval/change reference;
- optional expected schema fingerprint / migration-set digest;
- update timestamp.

Only the database owner / tightly controlled release operator may update it. No client role, service-role application path, payment handler, webhook, or frontend build should be able to set readiness. The readiness record must not be inferred from a Vite variable, a payment-lane flag, a Preview entitlement flag, a bucket's existence, or the migration ledger alone.

Provide a private, stable predicate such as `private.site_studio_schema_is_ready()` with a fail-closed result for missing table, missing singleton row, false flag, unexpected generation, or malformed release record. It should not reveal internal schema details to callers.

## Where the barrier must be enforced

### 1. Authenticated database mutation RPCs

Every Site Studio account-scoped mutating RPC must check the readiness predicate inside the same transaction before doing work. The check belongs inside the database function, not only in an Edge wrapper.

Inventory and classify at least:

- draft/project creation and draft saves;
- project metadata updates;
- publish and unpublish;
- account trial claim and trial publication;
- Test Mode payment order creation and finalization;
- payment reconciliation and repair;
- entitlement notification acknowledgement;
- support-ticket creation;
- any Site Studio admin/review mutation;
- account deletion preparation/cleanup only if the operation is specifically Site Studio-owned (do not block the platform-wide deletion safety path).

The readiness check must run before provider orders, entitlement writes, version creation, publication changes, or customer-data mutation. Existing account-active/deletion advisory locks and project/order lock order must remain intact. The gate must not introduce a lock-order inversion.

### 2. Direct table DML / RLS

A database function gate does not stop direct table DML. For each exposed Site Studio table, enumerate authenticated INSERT/UPDATE/DELETE grants and policies. Any direct owner mutation must include both ownership/column constraints and the schema-ready predicate in both `USING` and `WITH CHECK` where applicable.

Preserve least-privilege column grants. In particular, the form-inbox status path must retain UPDATE on `status` only and add the shared active-account/deletion barrier; do not grant broader row updates.

For service_role, RLS is not a reliable boundary. Prefer revoking direct DML and routing trusted writes through narrowly scoped, audited SECURITY DEFINER RPCs. Before revocation, prove every legitimate Edge/admin caller uses those RPCs. Do not blanket-revoke service_role writes on all tables without that compatibility inventory.

### 3. Storage

Authenticated Storage upload/update/delete policies for Site Studio buckets must fail closed while schema readiness is false, in addition to project ownership and account-deletion checks. Keep legacy public bucket delivery separately gated by the public-entitlement release contract; schema readiness must not silently make a public bucket private or copy/delete objects.

Privileged account-deletion cleanup remains available as a safety mechanism. It must not be disabled by the Site Studio release gate.

### 4. Edge Functions

All Site Studio write Edge Functions should query the private readiness predicate after validating the caller/webhook signature and before provider calls or database writes. This includes checkout, browser payment verification, webhook finalization, reconciliation, publishing-payment flows, and asset/admin write handlers.

Edge preflight is defense in depth, not the primary gate: direct RPC/table callers still need database enforcement. For webhook flows, validate signature and bounded payload first, then fail closed before any ledger/event mutation if schema readiness is false. Never expose secrets or detailed migration diagnostics in the response.

### 5. Frontend

The Production build flag should remain false until the server-side contract is installed and independently verified. Prefer deriving the release build setting from the same approved release manifest in deployment automation, but never treat that build setting as the authorization source.

The normal UI should continue to show the setup-pending state while false. Public read-only pages may have a separately defined availability policy; do not let this design accidentally disable or expose public reads.

## Test Mode separation

Keep the existing Test Mode payment-lane setting unchanged. The intended decision matrix is:

| Schema ready | Test Mode enabled | Site Studio writes |
|---|---|---|
| false | false | denied |
| false | true | denied by schema gate |
| true | false | non-payment Site Studio writes follow their own release gates; Test Mode payment denied |
| true | true | permitted only when each operation's ownership, account, entitlement, and payment checks also pass |

A schema-ready value of true is not a payment authorization and must not bypass the Preview/public entitlement gate, account-deletion barrier, ownership checks, amount verification, or Test Mode provider checks.

## Safe activation sequence

1. Reconcile migration history and live object drift. Do not replay already-installed migration bodies.
2. Add the schema readiness record and fail-closed predicate in a unique, dependency-ordered forward migration.
3. Add the predicate to all mutating RPCs, direct DML policies/grants, Storage policies, and Edge preflights.
4. Prove all legitimate service-role writers use guarded RPCs before reducing direct DML grants.
5. Run ordered disposable PostgreSQL migration replay, RLS/grant/policy tests, PGlite/runtime tests, and real two-session concurrency tests.
6. Inspect Testing001 read-only and compare the exact object/policy/function definitions and migration ledger.
7. Obtain explicit approval before applying the reviewed migration bundle to Testing001.
8. Verify the installed server-side gate remains false; test direct RPC, direct DML, Storage and Edge attempts all fail closed without creating provider orders or changing account data.
9. Only after all installation checks pass, obtain separate approval to set the schema-ready record true.
10. Obtain separate deployment approval before setting the Production build flag true or deploying. Keep PR #2 draft/open/unmerged until separately approved.

## Fail-closed acceptance tests

- missing readiness table, row, field, or expected generation denies every mutation;
- explicit false denies every mutation, including authenticated direct RPC and direct table DML;
- Test Mode enabled does not bypass false schema readiness;
- service-role payment webhook cannot insert a ledger/event row while false;
- checkout cannot create a provider order while false;
- account deletion cleanup remains functional while Site Studio is paused;
- public read-only behavior follows its separately documented policy;
- enabling readiness does not bypass ownership, suspension/deletion, entitlement, amount, currency, signature, or lock-order checks;
- no policy broadens column privileges or exposes the private readiness record to client roles.

## Current status

This is a design artifact, not an implementation. No readiness table, predicate, policy, RPC, Edge Function, environment setting, or live database object was changed. Test Mode remains enabled. Production remains gated. No CI, deployment, migration application, payment, Storage, Auth, or merge action was performed.

## Follow-up: exact live form-inbox policy and column grants

A fresh read-only inspection of Testing001 (`vctyqqzedytovfsayqae`) on 2026-11-29 confirmed:

- UPDATE policy: `owners update inbox status only`, role `authenticated`.
- Its current `USING` and `WITH CHECK` both enforce `owner_user_id = auth.uid()` and existence of a `site_projects` row with matching `project_id` and owner.
- Neither expression calls `private.is_active_account_for_write()`.
- Authenticated has SELECT on the inbox columns and UPDATE on `status` only. No other UPDATE column grant was returned.
- The live helper `private.is_active_account_for_write()` is SECURITY DEFINER with an empty search_path. It rejects a null `auth.uid()`, acquires the same per-user transaction advisory lock used by deletion preparation, then calls `private.is_active_account()`.

The intended forward-policy shape is therefore narrow: retain the existing ownership/project predicates verbatim and add the active-account predicate to both `USING` and `WITH CHECK`, while leaving the column grants unchanged. This ensures an inbox status update serializes with account deletion and cannot proceed for an inactive/deletion-pending owner. The exact installed policy name and expressions have now been observed; no policy was changed.

The server-side schema-ready predicate should be added alongside this active-account helper in the eventual reviewed policy, not substituted for it. Both checks serve different purposes: schema installation state and per-user deletion/suspension state. Preserve both.
