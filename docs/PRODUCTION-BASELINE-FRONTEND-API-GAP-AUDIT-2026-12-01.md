# Production baseline vs deployed frontend API gap audit

Date: 1 Dec 2026  
Branch reviewed: `fix/razorpay-testing001-preview-cors`  
Source commit reviewed: `eb4c624bb58c3d104a67a8a752aad8f38b629983`  
Scope: source-only comparison of the current Site Studio frontend with the 11-module clean Production baseline. No database was modified.

## Finding

The 12-module clean Production baseline is a secure core foundation, but it is not yet a complete database contract for the current Site Studio frontend. The frontend calls RPCs and reads tables that are not defined in modules 001–011. A successful replay of those 11 modules alone would therefore not prove the current application can operate against the new Production project.

## Frontend dependencies present in modules 001–011

The baseline includes these core owner/publication functions. Module 012 replaces the bootstrap public-site read with the current five-column response shape and requires the canonical public entitlement predicate:

- `create_site_draft`
- `publish_site_version`
- `unpublish_site`
- `rename_site_project`
- `get_published_site`
- `load_site_draft`
- `save_site_draft`
- `site_project_has_public_entitlement`
- `site_public_asset_delivery_is_enabled`

Module 012 also provides the public-safe availability hint and ensures the public app uses `get_published_site` rather than the owner Preview entitlement RPC. The public app no longer calls `get_preview_published_site` for public site rendering. Module 012 returns an empty privacy snapshot until the separately reviewed forms/privacy module is installed; public form submission remains a release blocker.\n\nIt also defines the core `site_projects`, `site_drafts`, `site_versions`, `site_publications`, `site_enquiries`, and `site_billing_accounts` tables.

## Frontend dependencies not yet represented in modules 001–011

| Frontend RPC / table | Current source evidence | Clean-baseline status |
|---|---|---|
| `get_public_site_availability(text)` | Historical migration `20261128190836_site_studio_public_entitlement_enforcement.sql`; clean baseline module 012 | Covered by module 012 |
| `submit_site_enquiry(...)` | Historical source; clean baseline module 013 | Covered by module 013; public entitlement trigger enforced |
| `submit_site_form(text,jsonb)` | Historical source; clean baseline module 013 | Covered by module 013; privacy snapshots included |
| `site_form_submissions` | Frontend reads it in `SiteStudioWorkspace.jsx`; clean baseline module 013 | Covered by module 013 with forced RLS and column-only inbox status updates |
| `list_public_site_reviews(text,integer)` | Historical source; clean baseline modules 014/017 | Covered by module 014; public entitlement gated; owner moderation in module 017 |
| `submit_site_review(...)` | Historical source; clean baseline modules 014/017 | Covered by module 014; AAL2 owner moderation in module 017 |
| `list_my_support_tickets(integer)` | Historical source; clean baseline modules 015/017 | Covered by module 015; feature switch defaults OFF; AAL2 operator inbox in module 017 |
| `create_my_support_ticket(...)` | Historical source; clean baseline modules 015/017 | Covered by module 015; feature switch defaults OFF; AAL2 operator inbox in module 017 |
| `get_my_site_entitlement_notifications(integer)` | Historical source; clean baseline module 016 | Read RPC covered; no notification producer/scheduler included |
| `mark_my_site_entitlement_notification_read(bigint)` | Historical source; clean baseline module 016 | Read RPC covered; owner-scoped and idempotent |
| `get_my_site_billing_statuses()` | Historical source; clean baseline module 016 | Covered by module 016; owner-scoped read only |
| `get_my_site_publishing_entitlement(uuid)` | `20261128190550_site_studio_account_trial_claim.sql` | Not included: trial-claim FK uses ON DELETE RESTRICT and conflicts with current account-deletion flow; product/data-retention decision required |
| `get_my_site_test_payment_transactions(uuid)` | `20261128064423_site_studio_test_payment_ledger.sql` | Intentionally excluded from Production; frontend now skips the RPC unless the sandbox lane flag is enabled |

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

## Recommended remaining module split

This is a proposed work plan, not SQL already authored or tested:

- **013 — Unified forms and privacy:** privacy draft/version snapshots, form submissions, rate limits, public submit RPC, owner inbox access and retention/deletion behavior.
- **014 — Customer reviews:** review and rate-limit tables, public list/submit wrappers, moderation boundary and abuse controls.
- **015 — Customer support:** support tickets, event history, internal notes, rate limits/settings, owner/customer access and platform support administration.
- **016 — Owner billing and notification reads:** owner-only billing status and notification feed reads. The notification producer/scheduler is not included; the feature flag stays off.
- **017 — Production payment checkout:** only after the real provider checkout/webhook/reconciliation design is approved and separately tested. The current clean baseline's billing records module is deliberately not a checkout implementation.

## Evidence and limits

- Frontend call sites were inspected in `SiteStudioWorkspace.jsx`, `SiteStudioPublicApp.jsx`, `SiteStudioApp.jsx`, and supporting Supabase draft adapters.
- Historical migration files were inspected for the API definitions listed above.
- Testing001 catalog inspection confirms these functions currently exist there, with a mix of SECURITY DEFINER wrappers and SECURITY INVOKER public wrappers. This is evidence of the live Testing001 contract only; it does not prove the clean Production baseline provides them.
- The Testing001 project is read-only in this workstream. No SQL, migration repair, Storage, Auth, Edge Function, payment, or deployment action was performed.
- Production remains an empty, isolated project. No Production operation was performed.

## Release consequence

**Do not mark the 11-module candidate as the complete Production application schema.** It is a core security/data foundation. Production installation must wait until the approved frontend API surface has been represented by reviewed modules and all included features pass the clean replay and integration tests.


## Module 012 implementation and validation — 1 Dec 2026

Module `012_public_site_read_entitlement.sql` is now authored and included in the clean PostgreSQL 17 replay. It:

- Replaces the bootstrap `get_published_site(text)` with the frontend's five-column response shape, matching project/publication/version owner bindings, and the canonical `site_project_has_public_entitlement(uuid)` check.
- Adds the public-safe `get_public_site_availability(text)` RPC. It returns only `expired` or `unavailable`, with no owner or billing details, and defaults to `unavailable` while public enforcement is off.
- Grants both public read RPCs to anon/authenticated only; the service-role-only entitlement predicate remains unavailable directly to browser roles.
- Returns an empty privacy snapshot for now. This is intentional: the clean baseline does not yet install unified forms/privacy, so public form submission must remain disabled until its own module is reviewed.

A frontend mismatch was also corrected: `SiteStudioPublicApp.jsx` previously switched to `get_preview_published_site` when the public-entitlement flag was enabled. That public route could therefore use the Preview entitlement predicate while the asset proxy used the public entitlement predicate. The public app now always calls `get_published_site`, which is governed by the canonical public predicate.

Validation:
- [Production baseline identity contracts #46689278554](https://github.com/black-jee/bringmyweb-backup/actions/runs/46689278554) passed: identity contract and all 12 modules replayed on PostgreSQL 17 with public-site entitlement/availability assertions.
- [Site asset security contracts #46689279150](https://github.com/black-jee/bringmyweb-backup/actions/runs/46689279150) passed, including the public-app entitlement-route regression assertion.

Remaining frontend API gaps listed in this audit are not implemented by module 012 and still block calling the clean baseline a complete Production application schema.


## Current baseline status after modules 013–016 — 1 Dec 2026

The clean Production candidate now contains 18 modules. The remaining gaps are explicit:

- `get_my_site_publishing_entitlement(uuid)` is not included. Its trusted source depends on `private.site_account_trial_claims`, whose owner FK is `ON DELETE RESTRICT`. The current account-deletion completion path does not remove that claim. Adding the table as-is would block Auth user deletion for accounts that claimed a trial. Do not change the FK to CASCADE or silently delete the claim until the trial-after-account-deletion policy is approved.
- The UI now calls that entitlement RPC only when `VITE_SITE_TRIAL_ACTIVATION_ENABLED=true`; otherwise it reports publishing as not released and leaves the draft private.
- Test Mode payment history is deliberately excluded from Production. `SiteStudioWorkspace.jsx` now skips `get_my_site_test_payment_transactions` entirely unless `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true`. Test Mode checkout remains disabled unless that sandbox flag is explicitly set.
- Public review submission/listing is implemented, but no platform-owner AAL2 moderation API is included. Reviews remain pending until a separate moderator contract is designed.
- Customer support submission/listing is implemented behind a database switch defaulting to `false`. Platform-owner AAL2 inbox, internal-note and status-management APIs are not included.
- Owner notification reads are implemented, but no producer, cron schedule or external delivery is included. The frontend notification flag must remain off until a trusted producer is reviewed.
- Production Razorpay checkout, webhook finalization, reconciliation and refund/chargeback handling are not implemented by modules 001–016. Module 009 is records-only.

Latest validation:
- [Production baseline identity contracts #46691540569](https://github.com/black-jee/bringmyweb-backup/actions/runs/46691540569) passed the full 16-module PostgreSQL 17 replay and Auth identity contract.
- [Site asset security contracts #46692056662](https://github.com/black-jee/bringmyweb-backup/actions/runs/46692056662) passed, including the Production Test Mode RPC gate and unpublished trial-status RPC gate.
- [Payment-evidence contracts #46687738119](https://github.com/black-jee/bringmyweb-backup/actions/runs/46687738119) passed the payment-evidence and account-deletion PGlite regression.

The baseline is materially broader but is still not the complete application schema or launch-ready payment system.


## Module 017: platform-owner AAL2 operator controls — 1 Dec 2026

Module `017_platform_owner_aal2_operations.sql` adds:
- A private platform-owner helper requiring a server-controlled `profiles.platform_role='owner'`, a JWT `aal='aal2'`, and an active account.
- AAL2-gated review listing and moderation.
- AAL2-gated support inbox, ticket detail, internal notes and status transitions.
- No user-metadata path to grant platform-owner privileges; profile role remains server-controlled.
- Support operations remain disabled until the module 015 support feature switch is explicitly enabled.

The disposable PostgreSQL 17 harness now includes an `auth.jwt()` test stub and verifies that AAL1 is denied, AAL2 plus the owner profile is accepted, review moderation succeeds only for the AAL2 owner, and the support operator workflow can list, read, note and transition tickets.

[Production baseline identity contracts #46693022660](https://github.com/black-jee/bringmyweb-backup/actions/runs/46693022660) passed the Auth identity contract and full 17-module PostgreSQL 17 replay.

Remaining API gaps: `get_my_site_publishing_entitlement(uuid)` remains intentionally excluded because the historical trial-claim table's `ON DELETE RESTRICT` conflicts with the current account-deletion flow. Notification producer/scheduling and Production checkout are also not included.


## Module 018: entitlement notification and expiry lifecycle operations — 1 Dec 2026

Module `018_entitlement_lifecycle_operations.sql` adds:
- AAL2-only owner entitlement monitor and manual expiry reminder.
- Service-role-only bounded batch RPCs for automatic notification enqueue and expiry/unpublish.
- Both batch RPCs return zero and make no changes while `private.site_asset_release_settings.public_enforcement_enabled=false`.
- When the public enforcement release switch is on, the expiry batch pauses expired billing, unpublishes the public publication and returns the project to draft; saved project/version content is retained.
- No `pg_cron` schedule or Edge Function scheduler is installed. The service-role batch RPCs are not invoked automatically yet.

The PostgreSQL 17 replay verifies the default-off release gate, AAL1 denial/AAL2 approval for manual reminders, service-role-only batch ACLs, a 6-hour trial reminder, and expiry behavior without deleting content.

[Production baseline identity contracts #46695618095](https://github.com/black-jee/bringmyweb-backup/actions/runs/46695618095) passed the full 18-module replay and identity contract.

Remaining:
- `get_my_site_publishing_entitlement(uuid)` is still gated off pending the trial-claim/account-deletion policy decision.
- Automatic notification and expiry operations need a separately reviewed scheduled service-role invoker.
- Production Razorpay checkout/webhook/finalizer/reconciliation remains out of scope and disabled.


## Module 019 closes the clean-baseline account-deletion RPC gap — 1 Dec 2026

The earlier 18-module status above is superseded for the current candidate. Module `019_account_deletion_operations.sql` now supplies the five service-role-only RPCs used by the existing `delete-account` Edge Function:

- `prepare_account_deletion(uuid)`
- `prepare_site_asset_deletion(uuid)`
- `resume_account_deletion_storage(uuid)`
- `mark_account_deletion_storage_cleanup_complete(uuid)`
- `complete_account_deletion_storage(uuid)`

The Production baseline installs only the private Site Studio asset bucket; it does not include the legacy public asset bucket or a Production payment-evidence bucket. Accordingly, the Production payment-evidence manifest is empty, while private Site Studio objects are inventoried by owner metadata and project path. The existing Edge Function safely skips empty Storage removal batches.

The new PostgreSQL 17 contract test verifies the write barrier, private-asset manifest persistence, no-receipt rejection, manifest-tampering rejection, receipt-bound completion and recovery after Auth removal. Run [#46704149015](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704149015) passed all 19 modules and the account-deletion contract test on commit `41bc3b55571a96ea9f3306a75a54e37131fc2a29`.

This closes the schema/RPC presence gap, not the full release gate. The separate real local Supabase Storage API integration must pass on the latest branch head, and the Edge Function CORS origin list must be reconciled with the actual Production website domain before deployment. No Production operation has occurred.


### Final module 019 contract pass — 1 Dec 2026

The strengthened module 019 test now also proves the Auth-linked profile and owner project cascade away while the deletion job and its Storage manifest remain durable. Run [#46704579744](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704579744) passed all 19 modules and the expanded account-deletion lifecycle test on commit `72fca66126b8333fd112b0922f6fa7bb10d61997`.

The separate HTTP Storage API test harness now verifies the target objects are actually absent from `storage.objects` before it records the receipt. This last harness enhancement still requires the full manual Supabase workflow; it has not yet been claimed as passed.


## Module 020 closes public PII submission release gaps — 1 Dec 2026

The 20-module candidate now gates public enquiries, customer reviews and unified forms at the database boundary. This was necessary because hiding a UI control alone would not prevent direct calls to the granted public RPCs.

- Enquiries remain off: the current enquiry row has no privacy snapshot or expiry contract.
- Reviews remain off: review author details lack a complete retention/deletion contract.
- Forms remain off until a trusted scheduled retention cleanup invoker is installed and monitored.
- Only `submitted_at` is accepted as a form retention anchor. Unsupported `closed_at` and `last_interaction_at` values are rejected rather than left pending indefinitely.
- The bounded service-role-only purge RPC deletes only expired, non-pending form submissions and logs counts/cutoff without PII.
- The public frontend callbacks are also withheld by default via `VITE_SITE_PUBLIC_ENQUIRIES_ENABLED` and `VITE_SITE_PUBLIC_FORMS_ENABLED`.

Run [#46707755064](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064) passed all 20 modules and the new privacy-release/retention contract on commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`. Focused frontend security checks passed in [#46706657853](https://github.com/black-jee/bringmyweb-backup/actions/runs/46706657853).

This is a safe release gate, not a claim that these submission features are ready to turn on. Enquiries/reviews still need privacy snapshots and retention; forms still need a scheduled cleanup invoker.
