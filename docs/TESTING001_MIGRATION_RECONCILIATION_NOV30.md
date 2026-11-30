# Testing 001 migration reconciliation — 2026-11-30

## Scope and safety

- Target: Testing 001, Supabase project `vctyqqzedytovfsayqae`.
- Primary was not modified.
- No user, payment, webhook, or storage records were deleted.
- No Render/Vercel deployment or Edge Function deployment was performed.
- Schema installation readiness remains **false**.

## Reconciled migration ledger and repository

Latest verified state:

| Measure | Count |
|---|---:|
| Testing 001 migration ledger | 131 |
| Executable repository migration files | 120 |
| Repository-only migration names | 0 |
| Version mismatches for source-backed migrations | 0 |
| Applied ledger entries without an authoritative executable source | 11 |

The 52 existing migration files whose timestamps differed from the Testing 001 ledger were renamed to their exact applied ledger versions. Duplicate migration names were retained as separate versions. No historical ledger row was rewritten.

Two files that were marked `PROPOSAL ONLY` were moved out of `supabase/migrations/` and into `supabase/reconstruction/proposals/`. They must not be replayed as historical migrations.

The obsolete, superseded `20261128201500_site_test_payment_active_account_guard.sql` was moved to `supabase/reconstruction/superseded/`. Its older function body predates the current preview-release and schema-readiness gates and must not be replayed over the current implementation.

## Forward migrations installed on Testing 001

All 18 forward migrations below were fetched from the working branch, replayed together inside a rollback-only transaction, and passed PostgreSQL parsing/dependency checks. They were then applied sequentially to Testing 001 and recorded in the live migration ledger:

1. `site_studio_account_deletion_private_assets`
2. `site_studio_version_asset_delete_guard`
3. `site_test_payment_canonical_finalizer`
4. `site_form_submission_account_deletion_write_guard`
5. `site_studio_owner_scoped_project_rename`
6. `harden_account_deletion_completion_barrier`
7. `split_test_payment_webhook_evidence_and_fulfillment`
8. `serialize_site_trial_claim_with_account_deletion`
9. `preserve_site_payment_history_on_account_deletion`
10. `split_site_publishing_payment_evidence_and_fulfillment`
11. `site_publication_conflict_constraint`
12. `website_problem_reports_backend`
13. `restore_publish_active_account_write_guard`
14. `restore_publication_project_lock_protocol`
15. `payment_evidence_retry_compatibility`
16. `account_deletion_operator_recovery`
17. `require_storage_cleanup_receipt_for_account_deletion`
18. `durable_payment_evidence_upload_lifecycle`

Additional forward fixes were also dry-run and applied:

- `add_platform_finance_fk_indexes`: covers the platform finance/storage foreign keys.
- `cover_site_studio_foreign_key_indexes`: adds covering indexes for the seven remaining Site Studio foreign keys flagged by the advisor.

The schema-readiness barrier migration is also applied and remains fail-closed.

## Live verification

- Migration ledger reports 131 entries.
- The 18 forward migrations and both index migrations are recorded.
- The private publishing-payment evidence table exists.
- The durable payment-evidence upload-jobs table exists.
- The private problem-report table exists.
- The test-payment finalization version columns exist.
- The account-deletion upload-intent guard trigger exists.
- Both payment-order schema-readiness triggers exist.
- Both payment-order insertion probes were rejected with the exact `site_studio_schema_not_ready` error; no order rows were created.
- The installation-ready predicate and singleton state both remain false.
- The performance advisor no longer reports unindexed application foreign keys.

The pgTAP file `supabase/tests/site_studio_payment_creation_schema_barrier.test.sql` could not run on the live project because the pgTAP `no_plan()` function is not installed. Equivalent live catalog/privilege checks and rollback-safe insertion probes were run directly and passed. No hosted CI run was started.

## Remaining historical source gaps

The following nine applied ledger entries have no matching authoritative source file in the available repository branches:

- `isolated_testing_profile_demo`
- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiries_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`
- `register_dimw_universal_business_template_release`
- `site_public_asset_proxy_budget`

Two more applied entries have repository files, but those files are explicitly proposal-only and therefore are not authoritative historical sources:

- `20261127050231 / site_studio_one_time_publishing_orders`
- `20261128064423 / site_studio_test_payment_ledger`

The live database confirms that effects from these missing-source areas exist (including business-enquiry tables/rate limits/provisioning, the DIMW universal-business package release, and public-asset budget state/functions). That confirms live schema presence, **not** the exact historical SQL bodies.

Available branches were checked; exact-path commit history and repository workflow artifacts did not yield authoritative copies. No historical SQL was fabricated, and no placeholder was inserted into the executable migration directory.

## Advisor notes

- The performance advisor no longer reports unindexed application foreign keys. Remaining unused-index notices are informational in this low-traffic test environment.
- Four multiple-permissive-policy notices correspond to owner/public SELECT access on site projects, versions, publications, and privacy snapshots. They were not consolidated blindly because their combined owner/public visibility behavior must be preserved.
- Security advisor notices include private tables with RLS and no policies (private schema plus revoked direct grants), intended public read RPCs, authenticated SECURITY DEFINER RPCs, and leaked-password protection being disabled. These require function-by-function access review; they are not silently treated as migration failures or changed in this migration pass.

## Closure gate

The migration **application and version-alignment work** is complete for all source-backed migrations. Full migration provenance is not complete until the 11 historical SQL sources above are recovered from a trusted backup, original deployment artifact, or database backup and verified against live catalog effects.

Do not set schema readiness true, deploy Edge Functions, or activate public publishing until the historical source gaps, Storage asset release gate, Edge Function checks, and remaining security review are closed.


## Deployed Edge Function compatibility gate

The database migrations are installed, but the currently deployed Testing 001 Edge Function versions are behind the source branch for the new two-phase payment and deletion protocols:

| Edge Function | Deployed version | Live behavior | Branch source |
|---|---:|---|---|
| `razorpay-order-webhook` | 10 | Calls legacy combined publishing webhook RPC | Records evidence, then fulfills separately |
| `razorpay-test-order-webhook` | 7 | Calls legacy combined test-payment webhook RPC | Records evidence, then fulfills separately |
| `verify-site-publishing-payment` | 14 | Calls legacy combined publishing finalizer | Records checkout evidence, then fulfills |
| `verify-site-test-payment` | 12 | Calls legacy combined test-payment finalizer | Records checkout evidence, then fulfills |
| `reconcile-site-publishing-order` | 11 | Calls legacy combined publishing finalizer | Records reconciliation evidence, then fulfills |
| `reconcile-site-test-payment-order` | 10 | Calls legacy combined test-payment finalizer | Records reconciliation evidence, then fulfills |
| `delete-account` | 17 | Removes Storage objects and Auth, but does not call the new Storage-cleanup receipt RPC | Calls `mark_account_deletion_storage_cleanup_complete` before clearing the deletion job |

This is a real activation blocker. In particular, the new database completion barrier requires a Storage cleanup receipt. The deployed `delete-account` helper does not record that receipt, so a deletion can leave its durable job pending after Auth removal. Do not weaken the database receipt requirement to accommodate the old function.

The repository source already contains the split evidence/fulfillment flows and the deletion receipt call, with contract tests covering the ordering. Deploying those Edge Function updates to Testing 001 is a separate live deployment action and has **not** been performed. It requires explicit approval. Primary remains untouched.
