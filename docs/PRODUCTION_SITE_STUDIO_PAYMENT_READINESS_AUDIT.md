# Production Site Studio payment readiness audit

Status: review artifact only. No Production database, Auth, Storage, secrets, or Edge Function changes are performed by this document.

Audited repository ref: `fix/razorpay-testing001-preview-cors`  
Audited application commit: `303295c459e1fee3b28273e82934dbad48818a4e`  
Production Supabase project: `gttcbcmwibafbvkebhhh`

## Current verified state

- Render static site is Live on `fix/razorpay-testing001-preview-cors`; auto-deploy remains off.
- Production Site Studio baseline is present, but the payment-order/evidence structures and payment RPCs were absent in the read-only Production inspection.
- Production Edge Functions currently include `production-owner-bootstrap` and `site-public-asset`; neither is a payment processor.
- Public asset delivery's database switch remains false. Public entitlement enforcement must not be enabled before payment, entitlement, and public-read paths are verified.
- The repository's Render build pipeline runs `test:billing-edge-runtime` and `test:billing-sql-runtime` in `prebuild`. The current Live build completed, so these configured checks passed for that build. This is not an end-to-end checkout test.

## Payment implementation inventory

### Site Studio one-time payment path

- `20261127050231_site_studio_one_time_publishing_orders.sql`: marked PROPOSAL ONLY. Defines private publishing-order ledger, allowlisted INR plan amounts/durations, authenticated order creation, service-only provider-order attachment/finalization, and retry-safe request states. It modifies existing billing-account constraints/columns; existing legacy billing rows require reconciliation before applying.
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`: separates durable provider payment evidence from fulfillment. Uses owner/project/order lock ordering and preserves evidence even when entitlement fulfillment is rejected.
- `20261130093043_site_studio_payment_creation_schema_barrier.sql`: adds a fail-closed schema-installation marker and blocks new payment-order inserts until the full schema/security contract has been verified. This is distinct from publication readiness.
- `20261130094250_payment_evidence_retry_compatibility.sql`: updates both Test Mode and production payment-evidence RPC retry behavior. Must be reviewed as a whole; do not cherry-pick only one function without dependency analysis.
- `20261130040000_serialize_site_trial_claim_with_account_deletion.sql` and `20261130050000_preserve_site_payment_history_on_account_deletion.sql`: alter trial/payment-history deletion semantics and foreign-key behavior. These are coupled to account-deletion lifecycle and need explicit disposable replay coverage before inclusion.
- `20261130100000_restore_publish_active_account_write_guard.sql`: restores the active-account/deletion guard on the publish write path; preserve this guard in any release sequence.

### Test-only path (not a Production entitlement substitute)

The `site_test_payment_*` ledger, fixture lane, and Test Mode webhook functions are isolated QA machinery. The app's own contract says Test Mode is not allowed to grant real customer publishing entitlement. Do not enable Test Mode as a production checkout path.

### Exclude from Site Studio payment package

- `20261130094305_durable_payment_evidence_upload_lifecycle.sql` and `20261201090000_payment_evidence_manual_delete_lifecycle.sql` are for the separate public registration/organizer payment-evidence upload lifecycle (organizers, registrations, `public.payment_evidence`). They are not Site Studio publishing checkout migrations and must not be installed as a shortcut for it.

## Edge Function deployment set to validate

Repository contains the production-oriented functions:
- `create-site-publishing-order`
- `razorpay-order-webhook`
- `verify-site-publishing-payment`
- `reconcile-site-publishing-order`

These are not deployed to Production. Their imports, RPC signatures, JWT requirements, webhook signature validation, amount/currency checks, idempotency, and error/retry behavior must be checked against the final SQL package before any deployment. Do not deploy the Test Mode counterparts as a replacement.

## Release gates (must all pass before public publishing)

1. Reconcile every existing `site_billing_accounts` row, legacy subscription, trial timestamp, and plan/amount constraint against the proposed one-time model.
2. Replay the exact ordered SQL package on a disposable PostgreSQL/Supabase-compatible environment, including existing schema state and account-deletion tests.
3. Verify every function's EXECUTE ACL, SECURITY DEFINER search_path, caller authorization, owner/project binding, and service-role-only operations.
4. Verify webhook HMAC, raw request body handling, event deduplication, captured-payment status from Razorpay, payment/order/amount/currency matching, and reconciliation retry safety.
5. Verify cancellation, abandoned provider requests, provider timeouts, duplicate webhooks, already-paid retries, account suspension/deletion races, and preservation of captured-payment evidence.
6. Configure Razorpay Test Mode secrets only after the final function/schema contracts are accepted; never store secret keys in frontend or Render public build variables.
7. Run controlled Test Mode checkout end-to-end, with no real charge and no entitlement granted by a test-only path.
8. Independently verify production Auth provider configuration, customer signup/login, project ownership, draft save, checkout, paid entitlement, publication, unpublish/expiry, and account management.
9. Only after separate review, enable the independent schema-ready and public entitlement/public asset release switches.

## Explicitly not done

- No Production SQL or migration applied.
- No Production Edge Function deployed or replaced.
- No Auth provider setting, webhook secret, Razorpay key, or other secret changed.
- No public entitlement or asset-delivery switch enabled.
- No existing account, billing row, payment record, or customer data deleted.
- No pull request merged.

This audit is a dependency map, not an approval to install. The final ordered SQL package and its exact contents still require review and explicit approval before any Production schema write.
