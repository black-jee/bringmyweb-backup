# Production Site Studio application/API dependency inventory

Status: source-derived inventory for the clean Production baseline. This is not a migration script and does not authorize enabling billing or public publishing.

Inspected source commit: `c7421e7ab602f265cbd4953d34edf18f5ab7c5b2`  
Production project: `gttcbcmwibafbvkebhhh` (empty, Mumbai, PostgreSQL 17.12)

## 1. Frontend database contract

The current Site Studio workspace calls or reads the following backend interfaces. Every one must be mapped to an exact SQL object, grant, policy, and test before Production schema readiness can be enabled.

### Owner workspace

| Frontend operation | Backend object | Expected access boundary |
|---|---|---|
| Load and save drafts | `load_site_draft`, `save_site_draft` | Authenticated owner-scoped RPC; optimistic revision |
| Create website | `create_site_draft` | Authenticated owner-scoped RPC; active account required |
| Publish/unpublish | `publish_site_version`, `unpublish_site` | Authenticated owner-scoped RPC; entitlement and release gates |
| Rename project | `rename_site_project` | Authenticated owner-scoped RPC |
| Load projects/drafts | `site_projects`, `site_drafts` | RLS owner-scoped SELECT |
| Load enquiry inbox | `site_enquiries` | RLS owner-scoped SELECT |
| Load form submissions | `site_form_submissions` | RLS owner-scoped SELECT; privacy and retention policy |
| Submit owner support ticket | `create_my_support_ticket`, `list_my_support_tickets` | Authenticated owner-scoped RPC |
| Load billing state | `get_my_site_billing_statuses`, `get_my_site_publishing_entitlement` | Authenticated owner-scoped read RPC |
| Entitlement notifications | `get_my_site_entitlement_notifications`, `mark_my_site_entitlement_notification_read` | Authenticated owner-scoped RPC |
| Test payment history/reconcile | `get_my_site_test_payment_transactions`, `reconcile-site-test-payment-order` | QA-only; must not be part of Production owner UI or real billing |
| Test payment order/verification | `create-site-test-payment-order`, `verify-site-test-payment` | QA-only; must not be deployed as Production payment capability |

### Public published website

| Frontend operation | Backend object | Expected access boundary |
|---|---|---|
| Resolve public site | `get_published_site` or `get_preview_published_site` | Narrow public read; no raw owner/draft exposure |
| Availability check | `get_public_site_availability` | Narrow public read; rate/abuse controls |
| Submit enquiry | `submit_site_enquiry` | Validated public RPC; bounded input and abuse controls |
| Submit universal form | `submit_site_form` | Validated public RPC; consent, retention, privacy snapshots |
| List public reviews | `list_public_site_reviews` | Public only when review feature/release switch is enabled |
| Submit review | `submit_site_review` | Validated public RPC, moderation/abuse controls |
| Resolve private site assets | `site-public-asset` Edge Function | Private bucket/proxy boundary; no public object URL fallback in hosted Preview/Production |

The source also uses a separate `publicSupabase` client for public site resolution. Production must pair that client with the Production URL and public anon key only; service-role credentials must never enter the browser bundle.

## 2. Edge Function deployment inventory

Functions currently present in the repository include:

- `create-site-publishing-order`
- `verify-site-publishing-payment`
- `reconcile-site-publishing-order`
- `razorpay-webhook`
- `site-public-asset`
- `delete-account`
- `delete-payment-evidence`
- `payment-evidence-cleanup-worker`
- `view-payment-evidence`
- `create-site-test-payment-order`
- `verify-site-test-payment`
- `reconcile-site-test-payment-order`
- `razorpay-test-order-webhook`
- `bhavishya-owner-initial-setup`
- organizer/consultation functions: `register-esports`, `request-consultation`, `manage-user-accounts`, `submit-website-problem-report`

Deployment decisions:

| Function | Production decision |
|---|---|
| `site-public-asset` | Include after private bucket, auth/entitlement, CORS, and rate/abuse tests |
| `delete-account` | Include after full object and Storage ownership inventory and concurrency tests |
| `create-site-publishing-order`, `verify-site-publishing-payment`, `reconcile-site-publishing-order`, `razorpay-webhook` | Source-prepared but disabled until merchant authority, terms, tax, credentials, webhook and refund/reconciliation approval |
| `create-site-test-payment-order`, `verify-site-test-payment`, `reconcile-site-test-payment-order`, `razorpay-test-order-webhook` | Exclude from Production deployment unless there is a separately isolated non-customer QA project; never activate on Production |
| organizer/consultation/payment-evidence functions | Exclude from Site Studio-only baseline unless an explicit Production product decision includes the organizer product |
| `bhavishya-owner-initial-setup` | Do not deploy unchanged: source contains a preview-only origin allowlist and hard-coded initial identity. Replace with a dedicated, one-time, server-only Production bootstrap procedure after owner identity is verified |

## 3. Template package release mismatch

The frontend registry currently has nine packages, but only two have metadata status `active`:

- `tpl_dimw_universal_business_v1` — DIMW Universal Business
- `tpl_leadflow_digital_agency_v1` — LeadFlow — Digital Agency Edition

Seven registry packages are marked `retired`: Serene Studio, Solstice Roastery, Imported Website, Bhavishya Residences, Maison Velour, Lumen Folio, and Vibe Card.

The original Site Studio foundation migration seeds `tpl_serene_studio_v1` as active. That is inconsistent with the current frontend registry. **Do not copy that historical seed statement into Production.** Build the Production package-release seed set from the current canonical registry metadata and validate the package ID/version/schema version directly against the JSON manifests. The first Production seed should contain only the two currently active packages, unless a separate release review changes that decision.

## 4. Production release flags and environment separation

The frontend source uses these independent gates:

- `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY`
- `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED`
- `VITE_SITE_TRIAL_ACTIVATION_ENABLED`
- `VITE_SITE_TEST_PAYMENT_LANE_ENABLED`
- `VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL`
- `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY`

Production rules:

1. `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=false` until database readiness has been verified independently.
2. Production URL must exactly match the dedicated Production Supabase project; Testing001 must be rejected.
3. Private asset delivery must be enabled for hosted Production.
4. Public entitlement enforcement must be enabled before any public paid/trial publication path.
5. Trial activation remains disabled until its policy, abuse, and entitlement lifecycle checks pass.
6. `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=false` in Production, permanently for customer-facing Production.
7. Production billing/payment remains disabled independently of frontend flags until server-side merchant, legal, tax and provider approvals are satisfied.
8. Template-on-demand consultation currently depends on the legacy `consultation_requests` table and `request-consultation` Edge Function, neither of which belongs to the clean Site Studio Production baseline. Keep `VITE_SITE_TEMPLATE_ON_DEMAND_ENABLED=false` in Production until a dedicated privacy-reviewed Production table, owner inbox contract, rate limits, retention/deletion behavior, and Edge Function are added and tested. The gallery CTA, dashboard query, and owner inbox are feature-gated by this variable and default off.
9. Environment variables are not security controls by themselves. Every privileged write must be guarded in SQL/Edge Functions.

## 5. Source-derived schema modules required by the application

Candidate dependency order for the clean baseline:

1. Minimal private schema and safe schema grants/default ACL policy.
2. Auth-linked profile and account-state contract, including active-account read/write helpers and trusted owner bootstrap.
3. Site Studio package-release registry, projects, drafts, versions, publications and indexes.
4. Owner RLS, narrow public published-site read policies, and explicitly granted RPC wrappers.
5. Draft create/load/save, publish/unpublish, rename and publication access functions.
6. Enquiry submission, universal forms, privacy snapshots, retention, owner inbox and indexes.
7. Private asset bucket/policies, owner object path authorization, asset delivery proxy, cleanup integration.
8. Trial/entitlement state, billing read models and expiry/reconciliation logic, initially disabled.
9. Real payment order/webhook/evidence/fulfillment schema, initially disabled and only after full review.
10. Support/reviews/reporting modules only when frontend and product scope confirms they are required.
11. Database schema installation state and catalog-based readiness verifier.

## 6. Identity and owner bootstrap blockers

The current Testing001 profile catalog has `profiles(id, display_name, platform_role, created_at, updated_at)`; `platform_role` defaults to `organizer`. That is a legacy product model, not automatically the right clean Production identity model.

The current active-account helper reads Auth ban state, `raw_app_meta_data.account_suspended`, and `private.account_deletion_jobs`. The Site Studio write guard takes a per-user advisory transaction lock before checking active state. A clean baseline must define the deletion-job table and same lock contract before depending on this helper.

The existing `private.is_platform_owner_aal2()` delegates to `private.is_platform_owner()` and does not verify AAL2/MFA. It must not be represented as MFA enforcement. The repository has a forward migration proposal to require an active account for platform-owner checks; its behavior must be integrated into the new owner helper.

The current owner setup Edge Function is preview-origin-specific and contains fixed identity details. It is not a safe reusable Production bootstrap. Production owner assignment must be done by a separately authorized one-time operation, not self-service signup or editable user metadata.

## 8. Acceptance work before creating the first executable baseline

- Resolve every listed frontend RPC/table/function to one canonical SQL definition and exact migration provenance.
- Inventory all RLS policies and explicit grants for those objects.
- Confirm every SECURITY DEFINER function has a pinned search_path, minimal owner privileges, and explicit EXECUTE grants.
- Ensure public clients cannot read drafts, form submissions, enquiries, billing records, payment evidence, webhook ledgers, or owner profiles.
- Verify all public form RPCs have bounded payloads, rate limits, anti-abuse policy and data retention.
- Verify account deletion serializes against uploads, publishing, billing, payment evidence and form submission.
- Confirm only active template manifests are seeded.
- Exclude all QA Test Mode tables, RPCs, secrets, and Edge Functions from Production.
- Replay the complete candidate on a clean PostgreSQL 17 instance and run adversarial role tests.
- Keep Production empty until all checks pass.

No Production DDL or configuration changes were made while preparing this inventory.


## 9. Updated clean Production baseline and privacy release decision — 1 Dec 2026

The source-derived candidate described above has since been consolidated into 20 ordered SQL modules under `supabase/production-baseline/`, validated on disposable PostgreSQL 17 by [run #46707755064](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064). The current candidate includes:

- identity/account state and Site Studio core;
- active package registry, owner/publication RPCs, immutable versions and private asset storage;
- public asset/site entitlement and read contracts;
- unified forms/privacy snapshots, customer reviews, support and owner notification/billing reads;
- AAL2 owner operations and entitlement lifecycle operations;
- durable account deletion with a manifest-bound Storage cleanup receipt;
- fail-closed public submission release settings and form-retention cleanup.

Privacy release settings default off for enquiries, reviews and forms. Enquiries and reviews remain disabled because their current records do not yet have complete privacy snapshots and retention/deletion contracts. Forms remain disabled until a trusted scheduled invoker is installed for the bounded `purge_expired_site_form_submissions` RPC. Form retention accepts only `submitted_at`; unsupported anchors are rejected. The public UI also withholds enquiry/form callbacks unless `VITE_SITE_PUBLIC_ENQUIRIES_ENABLED` and `VITE_SITE_PUBLIC_FORMS_ENABLED` are explicitly true.

The earlier module-020 dependency item "database schema installation state and catalog-based readiness verifier" remains a release-process requirement, not a claim that the current candidate has been installed. The frontend Production readiness flag must stay false until the packaged schema, catalog, Storage, Edge Function and owner checks have been independently verified.

The 20-module replay does not close the remaining launch blockers: no scheduled entitlement/retention invoker, no Production Razorpay checkout/webhook/refund/reconciliation, no trial activation, no Production owner bootstrap, Testing001 migration identity divergence, unresolved Production CORS domain verification, and no final full local Supabase/Auth/Storage integration pass on the latest branch head.
