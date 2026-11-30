# Site Studio payment schema readiness barrier — 2026-11-30

## Applied to Testing 001

Repository migration file: `supabase/migrations/20261130093043_site_studio_payment_creation_schema_barrier.sql`  
Testing 001 ledger version: `20261130093929` (the recorded ledger version differs from the repository filename timestamp; preserve both identifiers rather than rewriting migration history).

The migration creates a private singleton installation-state row, initially `ready=false`, an internal fail-closed predicate, and BEFORE INSERT triggers on both `private.site_publishing_orders` and `private.site_test_payment_orders`.

The barrier is independent of preview and publication release checks. It does not modify payment finalizers, webhook evidence, reconciliation, account-deletion cleanup, or existing order rows.

## Live verification

- `private.site_studio_schema_installation_ready()` returned false.
- Singleton state is false with `verified_at=NULL`.
- Both insert triggers are enabled.
- A rollback-safe live SQL probe attempted an insert into each order table; both raised the expected `site_studio_schema_not_ready` exception. No rows were created.
- Authenticated users retain EXECUTE on the two order-creation RPCs, but inserts are rejected at the database boundary while readiness is false.
- Payment finalizers remain non-executable by authenticated users and executable by service_role.
- No payment, webhook, publication, or account data was changed by the probe.

## Historical migration provenance remains unresolved

The repository files for applied ledger versions `20261127050231` and `20261128064423` both begin with `PROPOSAL ONLY`. They are not accepted as source-of-truth migration bodies.

The Testing 001 migration ledger confirms those versions were applied under names:
- `site_studio_one_time_publishing_orders`
- `site_studio_test_payment_ledger`

The same proposal-marked files are present on `fix/razorpay-testing001-preview-cors` and `staging/validation-fixes-20261130`; they are absent from `main`. The current repository tree contains no backup archive or dump that proves the exact historical bodies. Do not replay or rewrite these historical versions.

## Activation status

Schema readiness intentionally remains false. Do not set it true until the full live schema, policies, ACLs, storage delivery, Edge Function behavior, payment retry/renewal semantics, and account-deletion recovery have passed a complete source-to-live verification. This barrier only closes new order creation; it is not the complete Production activation gate.
