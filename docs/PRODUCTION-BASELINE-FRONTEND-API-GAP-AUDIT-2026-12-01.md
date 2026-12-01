# Production baseline vs deployed frontend API gap audit

Date: 1 Dec 2026  
Branch reviewed: `fix/razorpay-testing001-preview-cors`  
Source commit reviewed: `eb4c624bb58c3d104a67a8a752aad8f38b629983`  
Scope: source-only comparison of the current Site Studio frontend with the 11-module clean Production baseline. No database was modified.

## Finding

The 11-module clean Production baseline is a secure core foundation, but it is not yet a complete database contract for the current Site Studio frontend. The frontend calls RPCs and reads tables that are not defined in modules 001–011. A successful replay of those 11 modules alone would therefore not prove the current application can operate against the new Production project.

## Frontend dependencies present in modules 001–011

The baseline includes these core owner/publication functions:

- `create_site_draft`
- `publish_site_version`
- `unpublish_site`
- `rename_site_project`
- `get_published_site`
- `load_site_draft`
- `save_site_draft`
- `site_project_has_public_entitlement`
- `site_public_asset_delivery_is_enabled`

It also defines the core `site_projects`, `site_drafts`, `site_versions`, `site_publications`, `site_enquiries`, and `site_billing_accounts` tables.

## Frontend dependencies not yet represented in modules 001–011

| Frontend RPC / table | Current source evidence | Clean-baseline status |
|---|---|---|
| `get_public_site_availability(text)` | Historical migration `20261128190836_site_studio_public_entitlement_enforcement.sql` | Missing |
| `submit_site_enquiry(...)` | `20261111022156_site_studio_public_enquiry_submission.sql` | Missing RPC; base enquiries table exists |
| `submit_site_form(text,jsonb)` | `20261124055917_site_studio_unified_forms_privacy.sql` | Missing RPC and privacy/submission tables |
| `site_form_submissions` | Frontend reads it in `SiteStudioWorkspace.jsx`; unified forms migration defines it | Missing table |
| `list_public_site_reviews(text,integer)` | `20261125125535_site_studio_public_customer_reviews.sql`, later wrapper hardening migrations | Missing RPC and review tables |
| `submit_site_review(...)` | Same review migration | Missing RPC and review/rate-limit tables |
| `list_my_support_tickets(integer)` | `20261125171000_site_customer_support.sql` | Missing RPC and support tables |
| `create_my_support_ticket(...)` | Same support migration | Missing RPC and support tables |
| `get_my_site_entitlement_notifications(integer)` | `20261126104738_site_studio_entitlement_lifecycle.sql` | Missing RPC and notification tables |
| `mark_my_site_entitlement_notification_read(bigint)` | Same entitlement migration | Missing RPC and notification tables |
| `get_my_site_billing_statuses()` | `20261124091631_site_studio_billing_owner_list_rpc.sql` | Missing RPC; billing table exists |
| `get_my_site_publishing_entitlement(uuid)` | `20261128190550_site_studio_account_trial_claim.sql` | Missing RPC |
| `get_my_site_test_payment_transactions(uuid)` | `20261128064423_site_studio_test_payment_ledger.sql` | Missing RPC and Test Mode ledger objects; classify as Test Mode-only before Production inclusion |

The frontend also reads `site_projects`, `site_drafts`, `site_enquiries`, and `site_form_submissions` from `SiteStudioWorkspace.jsx`, and the authenticated profile from `SiteStudioApp.jsx`. The first three core tables and profile are represented in the candidate; `site_form_submissions` is not.

## Important scope decisions before adding modules

Do not blindly copy the historical migrations into the clean Production baseline. They include Testing001-specific features, legacy data compatibility, billing/Test Mode flows, and order-sensitive function replacements.

The following decisions are required:

1. Confirm which frontend routes/features are part of the Production launch: public enquiry, unified forms/privacy, customer reviews, customer support, entitlement notifications, owner billing views, publishing checkout, and Test Mode transaction history.
2. Keep Test Mode order creation and reconciliation disabled in Production. If the frontend still calls `get_my_site_test_payment_transactions`, gate that UI and its RPC call explicitly rather than provisioning a Test Mode payment lane.
3. Build new provenance-labelled baseline modules for approved features, using the historical source as evidence but reviewing every dependency and ACL. Do not add a public RPC merely because a frontend call exists.
4. For every public RPC, check input validation, abuse/rate limiting, privacy snapshot/version binding, owner/project binding, SECURITY DEFINER/search_path, and exact EXECUTE grants.
5. Add clean PostgreSQL 17 replay assertions and focused frontend-to-baseline contract tests for every included API. Test public anonymous access separately from authenticated owner access.
6. Keep all billing/publication enforcement and delivery flags default-off until a separate release review.

## Recommended module split

This is a proposed work plan, not SQL already authored or tested:

- **012 — Public site read and enquiry APIs:** public availability, published-site read contract, enquiry submission; reuse the existing core tables and public entitlement predicate.
- **013 — Unified forms and privacy:** privacy draft/version snapshots, form submissions, rate limits, public submit RPC, owner inbox access and retention/deletion behavior.
- **014 — Customer reviews:** review and rate-limit tables, public list/submit wrappers, moderation boundary and abuse controls.
- **015 — Customer support:** support tickets, event history, internal notes, rate limits/settings, owner/customer access and platform support administration.
- **016 — Owner entitlement and billing reads:** owner-only billing/entitlement RPCs and notification tables/reads; omit Test Mode transaction history unless the Production product decision explicitly requires a read-only audit view.
- **017 — Production payment checkout:** only after the real provider checkout/webhook/reconciliation design is approved and separately tested. The current clean baseline's billing records module is deliberately not a checkout implementation.

## Evidence and limits

- Frontend call sites were inspected in `SiteStudioWorkspace.jsx`, `SiteStudioPublicApp.jsx`, `SiteStudioApp.jsx`, and supporting Supabase draft adapters.
- Historical migration files were inspected for the API definitions listed above.
- Testing001 catalog inspection confirms these functions currently exist there, with a mix of SECURITY DEFINER wrappers and SECURITY INVOKER public wrappers. This is evidence of the live Testing001 contract only; it does not prove the clean Production baseline provides them.
- The Testing001 project is read-only in this workstream. No SQL, migration repair, Storage, Auth, Edge Function, payment, or deployment action was performed.
- Production remains an empty, isolated project. No Production operation was performed.

## Release consequence

**Do not mark the 11-module candidate as the complete Production application schema.** It is a core security/data foundation. Production installation must wait until the approved frontend API surface has been represented by reviewed modules and all included features pass the clean replay and integration tests.
