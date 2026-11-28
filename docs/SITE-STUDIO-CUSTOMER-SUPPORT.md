# Site Studio Customer Help & Feedback

Updated: 25 November 2026

## Scope

This is a private authenticated customer support channel, separate from anonymous public website-problem reports. It has two interfaces:

- Customer workspace: Help & Feedback, ticket submission and the customer's own ticket history.
- BHAVISHYA owner workspace: private inbox, ticket detail, status changes and BHAVISHYA-only internal notes.

## Implemented in Preview source

- Proposal SQL: `supabase/validation/site_studio_customer_support_proposal.sql`.
- Isolated database contract test: `tests/site-studio/customer-support-pglite.test.ts`.
- Customer UI: `SiteCustomerSupportPage` in `src/site-studio/SiteStudioWorkspace.jsx`.
- Customer navigation: Help & Feedback entry in `src/site-studio/refresh/StudioRefreshShell.jsx`.
- Owner inbox: `src/site-studio/BhavishyaDashboardApp.jsx`.
- Owner inbox styles: `src/site-studio/bhavishya-dashboard.css`.
- Contract tests: `tests/site-studio/customer-support-ui.test.js` and `tests/site-studio/bhavishya-support-inbox.test.js`.

## Security model in the proposal

- Customer identity comes from `auth.uid()`; callers cannot nominate an owner ID.
- Optional project attachment is checked against `site_projects.owner_user_id`.
- Ticket, event, internal-note and rate-limit tables are private, RLS-enabled, and have direct table privileges revoked.
- Customer list routine filters to the authenticated owner only.
- BHAVISHYA inbox/detail/status/note routines repeat active-account and owner AAL2 checks server-side.
- Internal notes are never returned by customer-facing RPCs.
- New ticket requests are limited atomically to five per customer per fixed hour.
- Status changes are recorded in an event table; invalid transitions are rejected.
- Public wrappers are SECURITY INVOKER and delegate to private SECURITY DEFINER routines with empty search paths.

## Feature gating and current activation state

Both interfaces are gated by `VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"`. The default Preview configuration leaves this flag off. The customer screen shows a preparation message and the owner inbox remains unavailable.

The SQL file is a validation proposal only. It has **not** been applied to Testing001 or Production. It includes a separate private database-side switch (`private.site_customer_support_settings.enabled`) which is inserted as `false`, has RLS and no direct API grants, and is checked by customer and owner RPCs. Therefore applying the proposal alone still leaves the backend disabled; the UI feature flag alone cannot bypass the database switch. Do not enable either switch until the SQL has been reviewed, approved, applied through the authorized migration process, and verified against the intended environment.

No email, SMS, WhatsApp or other external notifications are sent. This feature does not activate payment, checkout, public report intake, or any production data flow.

## Preview validation — 25 November 2026

Render Preview deployment `dep-dc3cin5g1s2s73ef37o0`, source commit `c76bdad29bb69b8559b5ca22ed8260b81c0f4a89`, is LIVE.

- Node Site Studio tests: 1,026 passed, 0 failed.
- Deno runtime tests: 6 passed, 0 failed.
- Disposable PGlite SQL runtime tests: 4 passed, 0 failed.
- Vite production build completed successfully.
- BHAVISHYA static route is part of the existing build process.

This validates source contracts and synthetic SQL behavior only. It is not a live database deployment, real customer support activation, external notification test, or production readiness certification.

## Remaining before activation

1. Review the proposal against the exact deployed database helper functions and grants.
2. Run multi-session PostgreSQL concurrency and privilege tests in a genuinely disposable PostgreSQL environment.
3. Apply only after explicit approval and a reviewed migration plan.
4. Enable the feature flag only after backend verification.
5. Add retention/deletion policy and a documented operational response process before real customer use.
