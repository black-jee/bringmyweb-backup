# Site Studio constraints, triggers and table privilege follow-up — Nov 30

Target: Testing001 `vctyqqzedytovfsayqae`
Method: read-only PostgreSQL catalog queries. No DDL/DML was executed.

## 1. Payment-order constraints that shape the recovery design

### `private.site_publishing_orders`

Live constraints include:
- Status allowed: `pending`, `requesting`, `provider_unknown`, `created`, `paid`, `failed`.
- Provider references check:
  - pending/requesting/provider_unknown/failed => provider order ID, payment ID and paid_at all NULL;
  - created => provider_order_id present, provider_payment_id and paid_at NULL;
  - paid => provider_order_id, provider_payment_id and paid_at all present.
- Amount/currency/plan-duration are tightly coupled: INR; 1 month = ₹300, 3 months = ₹700, 6 months = ₹1200.
- Unique provider_order_id, provider_payment_id and receipt.
- Project and owner FKs are RESTRICT.

**Implication:** there is no existing durable state for “provider captured and verified, but publication fulfillment paused.” The current constraint forces a paid order to have paid_at and provider_payment_id, but status paid is also the natural completed-order state. Do not overload `created`, `provider_unknown` or `failed`. A forward migration needs an explicit fulfillment state or separate immutable payment-evidence/fulfillment record, designed around the exact current finalizer and renewal model.

### `private.site_test_payment_orders`

Live constraints include:
- Same status values: pending/requesting/provider_unknown/created/paid/failed.
- Verification status: not_started/pending/verified/failed.
- Webhook status: not_received/received/processed/failed.
- Paid evidence requires status=paid, provider_payment_id present, paid_at present and verification_status=verified; non-paid status requires paid_at NULL.
- Provider refs check requires provider_order_id for created/paid; pending/requesting/provider_unknown/failed require paid_at NULL.
- Unique owner/project/client_request_id, provider_order_id, provider_payment_id and receipt.
- Amount/plan/duration/currency are coupled to INR pricing tiers.
- Payment webhook events have provider_event_id primary key, FK to order, positive delivery count, SHA-256 payload hash, and received/processed/failed processing states.

**Implication:** Test Mode has useful evidence fields, but no separate pending-fulfillment state either. Reconciliation must distinguish payment verification from entitlement activation without violating these constraints.

### `private.site_account_trial_claims` and `private.site_billing_agreements`

- Trial claim is one per owner (owner_user_id PK), has a fixed 24-hour window, and RESTRICT FKs to owner/project. This is not a harmless retry write; the first claim is an irreversible owner-level entitlement decision. Gate new claims.
- Billing agreements have immutable UPDATE/DELETE trigger protection, a unique project/owner/version/hash key, fixed amount 30000 minor units and INR, SHA-256, adult authorized representative role and explicit confirmation. Keep immutable historical agreements readable; deny new acceptance while setup is pending.

## 2. Trigger inventory and defensive boundaries

Live triggers observed:

| Table | Trigger | Event | Function |
|---|---|---|---|
| `private.site_billing_agreements` | `site_billing_agreements_immutable` | BEFORE UPDATE/DELETE | `private.prevent_site_billing_agreement_mutation()` |
| `private.site_customer_reviews` | `site_customer_reviews_entitlement_gate` | BEFORE INSERT | `private.enforce_site_review_entitlement()` |
| `public.site_billing_accounts` | `site_billing_trial_timestamps_immutable` | BEFORE UPDATE | `private.prevent_site_billing_trial_reset()` |
| `public.site_enquiries` | `site_enquiries_entitlement_gate` | BEFORE INSERT | `private.enforce_site_submission_entitlement()` |
| `public.site_form_submissions` | `site_form_submissions_entitlement_gate` | BEFORE INSERT | `private.enforce_site_submission_entitlement()` |
| `public.site_publications` | `site_billing_trial_on_first_publication` | AFTER INSERT/UPDATE | `private.create_site_billing_trial_on_first_publication()` |
| `public.site_versions` | `site_versions_privacy_publish_gate` | BEFORE INSERT | `private.enforce_site_form_privacy_publish_gate()` |
| `public.site_versions` | `site_versions_privacy_snapshot` | AFTER INSERT | `private.snapshot_site_form_privacy()` |

Required treatment:
- Submission entitlement trigger should include schema readiness as a defensive DB-level barrier in addition to published-site entitlement. The public submission internal functions must also reject before mutation, so trigger is defense-in-depth rather than the only check.
- Review entitlement trigger receives the same schema-compatible public-submission policy.
- First-publication billing trigger must not create a trial from a publication written by an alternate trusted path while schema readiness is false. Gate publication writer(s) and add a defensive check in this trigger.
- Version privacy gate/snapshot must remain atomic with version creation. Version creation is a content mutation and must be readiness-gated before the BEFORE/AFTER trigger chain begins.
- Billing agreement immutability and billing trial timestamp immutability remain unchanged.

## 3. Direct table grants: browser versus service role

Read-only ACL query showed the following direct table grants for Site Studio tables:
- `authenticated`: SELECT on site_billing_accounts, site_drafts, site_enquiries, site_form_submissions, site_package_releases, site_privacy_config_versions, site_privacy_draft_configs, site_projects, site_publications and site_versions.
- `anon`: SELECT on site_package_releases and site_privacy_config_versions.
- `service_role`: broad table privileges (including INSERT/UPDATE/DELETE/TRUNCATE) on site_drafts, site_enquiries, site_package_releases, site_projects, site_publications and site_versions.
- No browser direct DML grants appeared in this table-level scan; the narrow column-level `site_form_submissions.status` UPDATE grant was separately observed previously and must be preserved only with owner/project/account/readiness checks.

This is a table-level ACL scan, not a complete effective-privilege report: it does not replace column-level ACL enumeration, role membership/inherited privileges, function EXECUTE ACLs or RLS policies. It does confirm service_role has a broad capability surface. Do not revoke it until every trusted writer and cleanup path is enumerated and replaced with narrow RPCs or service-only helpers.

## 4. Migration design consequence

The migration cannot safely add only a boolean readiness row and sprinkle a few checks. It must:
1. Introduce a fail-closed installation record with verified schema contract/version/checksum.
2. Gate all owner content mutation entry points and direct DML policies.
3. Gate public submissions and first-publication triggers using a publication-aware rule.
4. Gate both Storage uploads while preserving private reads and trusted cleanup.
5. Gate new payment order creation.
6. Add a durable payment-evidence/fulfillment separation compatible with current order constraints and renewal idempotency.
7. Preserve webhook evidence ingestion, account deletion, maintenance and public asset delivery accounting under their separate rules.
8. Add exhaustive tests for roles, policy paths, triggers, duplicate webhooks, provider uncertainty, account deletion and concurrent finalization.

## 5. Explicit remaining blockers

- The current finalizer source/lock hierarchy still needs a full call-chain and two-session concurrency review.
- Full effective column privileges and role inheritance have not been enumerated.
- Trigger function bodies and all indirect trigger callers need a complete definition review.
- The two missing historical migration bodies remain unresolved; no original SQL may be fabricated.
- Duplicate migration version groups remain unresolved.
- Disposable PostgreSQL fixture and full replay are not yet available.

No database, storage, Edge Function, environment, or deployment changes were made.
