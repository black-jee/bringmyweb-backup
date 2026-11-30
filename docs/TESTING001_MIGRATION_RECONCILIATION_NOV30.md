# Testing 001 migration reconciliation — 2026-11-30

Scope: `vctyqqzedytovfsayqae` only. Primary was not inspected or modified.

## Verified live ledger

The Testing 001 ledger contains 110 rows before the new schema-barrier installation. It includes the historical versions:
- `20261127050231 / site_studio_one_time_publishing_orders`
- `20261128064423 / site_studio_test_payment_ledger`

The exact SQL bodies for those two historical applied versions have not been recovered. The matching repository files are proposal-marked and therefore cannot be represented as authoritative applied sources.

## Repository source-only migrations

The following later Site Studio migration files are present on this branch but are not represented by matching names/versions in the observed Testing 001 ledger. They must be reviewed as a forward-only batch, not replayed blindly:

- `20261129200000_site_studio_account_deletion_private_assets.sql`
- `20261129210000_site_studio_version_asset_delete_guard.sql`
- `20261129220000_site_test_payment_canonical_finalizer.sql`
- `20261129230000_site_form_submission_account_deletion_write_guard.sql`
- `20261130010000_site_studio_owner_scoped_project_rename.sql`
- `20261130020000_harden_account_deletion_completion_barrier.sql`
- `20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql`
- `20261130040000_serialize_site_trial_claim_with_account_deletion.sql`
- `20261130050000_preserve_site_payment_history_on_account_deletion.sql`
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`
- `20261130070000_site_publication_conflict_constraint.sql`
- `20261130090000_website_problem_reports_backend.sql`
- `20261130100000_restore_publish_active_account_write_guard.sql`
- `20261130110000_restore_publication_project_lock_protocol.sql`
- `20261130120000_payment_evidence_retry_compatibility.sql`
- `20261130130000_account_deletion_operator_recovery.sql`
- `20261130140000_require_storage_cleanup_receipt_for_account_deletion.sql`
- `20261130150000_durable_payment_evidence_upload_lifecycle.sql`

These changes affect payment finalization, account deletion, Storage cleanup, and publication locking. A single bulk apply without exact replay, dependency validation, and preservation of existing payment recovery behavior is unsafe.

## Applied schema barrier migration filename alignment

The barrier was applied through the Supabase migration API and recorded by the live ledger as:
`20261130093043 / site_studio_payment_creation_schema_barrier`.

The repository filename is now aligned to that exact ledger version:
`supabase/migrations/20261130093043_site_studio_payment_creation_schema_barrier.sql`.

The former mismatched `20261130170000_...` filename was removed. Its SQL body was copied unchanged.

## Safe closure criteria

1. Recover original source bodies for the two applied historical payment migrations from a trusted backup, original CI artifact, or signed deployment artifact. Do not reconstruct and label them as originals.
2. For each source-only migration above, classify its live effect as absent, partially present, or already present. Produce one consolidated forward-only delta migration only after object-level comparison.
3. Replay that consolidated migration on a disposable PostgreSQL/Supabase-compatible database with the same extensions and roles.
4. Run pgTAP, RLS/ACL, Storage, payment retry/renewal, webhook idempotency, and account-deletion recovery tests.
5. Apply only the reviewed forward delta to Testing 001. Preserve all existing user and payment records.
6. Verify live catalog definitions and migration ledger after apply.
7. Set schema installation readiness true only after the entire release gate passes.

## Current protection

The independent schema readiness barrier is installed on Testing 001. Its singleton state remains false. Both new payment-order insertion paths were tested and rejected with `site_studio_schema_not_ready`. Existing payment finalizers remain service_role-only. This prevents new payment orders while migration reconciliation is incomplete.

## Explicit non-actions

No historical ledger rows were rewritten or deleted. No historical migration was replayed. No Primary database changes, payment configuration changes, Storage object moves, Edge Function deployments, Render/Vercel deployments, or production activation were performed.
