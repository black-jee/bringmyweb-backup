# Site Payment Upgrade SQL Install Package

**Status:** approval-gated install package; user has approved Testing001 and Production installation, subject to separate pre-install snapshots and access  
**Target for first installation review:** Testing001 (`vctyqqzedytovfsayqae`)  
**Production:** accessible for read-only review, but this Test Mode package is not applicable to Production; Production has a separate clean one-time publishing ledger and requires a separate live-payment upgrade design  
**Package:** `supabase/validation/site_payment_upgrade_install_package.sql`  
**Package Git blob SHA:** `44521de57dd54edc6270ffaa662c167cdf2a1ea5`

## What this package contains

The single SQL file wraps the three reviewed proposal files in one transaction, in dependency order:

1. `site_test_payment_upgrade_order_proposal.sql` — private upgrade order/evidence ledgers, owner-scoped reservation and checkout context, service-role provider-order/evidence/reconciliation/finalization RPCs.
2. `site_test_payment_upgrade_quote_proposal.sql` — authenticated read-only quote RPC and integer-paise proration helper.
3. `site_publishing_payment_history_rpc_proposal.sql` — authenticated owner-scoped payment history combining original publishing orders and upgrade orders, with masked provider references and stable order IDs.

The package is kept byte-for-byte synchronized with those three proposal sources by `tests/site-studio/payment-upgrade-install-package.test.js`.

## Readiness and safety boundaries

- It does not enable or disable the Test Mode lane.
- It does not change Razorpay keys, webhook secrets, Auth settings, Storage, Edge Function deployment, Vercel configuration, or Production settings.
- It does not create customer orders or charge a payment method.
- New upgrade orders require the existing `private.site_studio_schema_installation_ready()` barrier, active-account guard, Preview release gate, and enabled Test Mode lane.
- Idempotent existing-order retrieval occurs before new-order readiness gates so an existing payable or paid order remains recoverable if a gate changes.
- Captured payment finalization remains available after new checkout is disabled.
- The SQL does not delete, rewrite, or reset original payment/order history.
- The payment-history UI remains disabled until its RPC is installed and verified; downloadable tax invoices are not part of this package.

## Testing001 installation and independent verification

The Testing001 pre-install snapshot confirmed schema readiness true, 132 migrations, six existing Test Mode orders, 37 billing accounts and 118 projects; upgrade tables/RPCs were absent. The package was installed atomically as migration `install_site_payment_upgrade_package_20261205`. Independent post-install checks confirmed 133 migrations, both private upgrade tables with RLS enabled and no direct API-role table privileges, owner-scoped quote/reservation/history RPC grants, service-role-only provider/evidence/finalizer RPCs, and unchanged existing order/billing/project counts. The follow-up quote correction was installed in Testing001 and independently verified: 134 migrations, six original orders, 37 billing accounts, 118 projects unchanged; anonymous quote execution denied. Combined history correction is committed but not installed yet.

The live Test Mode lane is configured as a global enabled lane for authenticated owners of eligible registered templates; the retained fixture columns are not owner/project allowlists, as documented by the existing multi-owner migration.

## Validation evidence

- Quote correction: focused run `47461063040` and PostgreSQL 17 run `47461063103` passed.
- History correction: PostgreSQL 17 run `47462246369` passed; focused run `47462246269` failed because the independent one-time-orders fixture lacked the Test Mode ledger. Fixture corrected; new validation required.

- Focused PGlite, Node contract (including package synchronization, exact-receipt Razorpay lookup, and upgrade webhook HMAC/payload validation), and Deno Edge Function type-check workflow: run `47406023847` passed.
- Disposable PostgreSQL 17 proposal replay and assertions: run `47405289974` passed.
- Exact atomic package replay on disposable PostgreSQL 17: run `47405539362` passed.
- Tests use synthetic fixtures only. No live Supabase URL, key, or Production credential is configured.

## Installation procedure — approved, environment-gated

1. Confirm the exact package Git blob SHA and target environment against the user's recorded approval. Testing001 is the first target; Production requires its own fresh snapshot.
2. Take and retain a fresh read-only pre-install snapshot of the target schema, migration ledger, relevant function grants, and readiness state.
3. Apply only `site_payment_upgrade_install_package.sql` as one transaction. Do not apply the three component files separately.
4. Verify both new private tables, all expected RPC signatures, owner/service-role grants, helper ACLs, and the schema-readiness gate.
5. Keep `VITE_SITE_BILLING_HISTORY_ENABLED=false` until the payment-history RPC is independently verified.
6. Do not deploy Edge Functions or enable the upgrade UI until the database install and separate Preview E2E approval are complete.

If the transaction fails, PostgreSQL rolls back the package. If it succeeds but a post-install check fails, keep all customer-facing flags disabled and investigate. Do not drop upgrade ledgers or payment evidence as a rollback shortcut.

**The user has approved Testing001 and Production work. The Test Mode package was installed only in Testing001. It must not be installed in Production: Production has no Test Mode lane and uses the separate `site_publishing_orders` one-time ledger. Production requires its own live-payment implementation and independent release gates.**
