# Final Perfection Programme — 08 Owner Dashboard
Date: 2026-12-12. Status: route inventory and initial static audit; not release certified.
Base: 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b (master integration, 68 commits ahead of f3059fa641d11faa89ebfa4ddad59645e315e6b4). CI 48964650002 passed at the earlier unified checkpoint; not evidence for current head. Branch isolation commit 2341945df1286459b3a00357effce5546229fa12 explicitly sets git.deploymentEnabled for this branch false. No deployment, CI dispatch, database writes, payment actions or service activation authorized.

## Existing route inventory (source-confirmed)
- BhavishyaDashboardApp.jsx: password sign-in, role/email verification, session restoration, initial owner setup; overview metrics; 30-second count and activity polling; support, reviews, reports, templates, refund and affiliate queue links.
- WebsiteSubscriptionsPanel.jsx: subscriptions, websites, customers, billing; inventory/filtering and expiry reminders.
- BhavishyaExistingModules.jsx: template catalogue, security/authenticator setup, service health.
- OwnerRefundWorkspace.jsx / OwnerFinanceAccess.jsx: refund queue and aggregate counts, explicit AAL2 UI, delegated provider and refund controls.
- FinanceLegacyOrderDiagnostic.jsx: read-only provider readiness and earlier order diagnostics.
- FinanceAdvancedControls.jsx: release status, checkout stop, plan management, affiliate rates, offers, commission review, test payouts, reconciliation and retention.
- FinanceReviewCentre.jsx: investigation, abandonment resolution, evidence notes.
- OwnerBillingRetention.jsx / CustomerDiscovery.jsx: protected billing retention and customer discovery summaries.
- GrowthStudio.jsx: older pricing, offers, growth actions, current-plan/affiliate navigation.
- AffiliateOperatorPanel.jsx: application review, payout and commission submodules, separate MFA.
- OwnerProblemReports.jsx: list/detail/status via existing RPCs, preview gated.
- TemplateRequestsPanel.jsx: requests, status and consultation time confirmation, feature gated.
- SupportThread.jsx / OwnerSupportIntelligence.jsx: private threads, replies, activity, resolution, intelligence and knowledge review, gated by existing switches.
- owner-queue-counts.js / useOwnerRefundAttention.js: validated count-only aggregates, unknown states, polling and legacy compatibility.

## Initial static findings
1. Refund queue is present as dedicated nav, priority card and notification action, but only in Testing001 Preview mode. OwnerFinanceAccess requires AAL2 and Queue requires api.released === true; do not bypass either. Actual missing-button cause for a given session remains unverified.
2. The attention hook collapses RPC errors, failed data validation and network failures into error:true. Dashboard copy says “Verify owner MFA to check” for every error. This is a source-confirmed misleading diagnosis, not proof MFA is failing. Correct neutral wording and verify actual cause separately.
3. Support ticket detail requests do not have latest-request arbitration; rapid selection can allow older responses to overwrite the later selection. Shared supportBusy is also toggled by overlapping list and detail loads. Reproduce with deferred fixtures before change; verify account/session isolation and note safety.
4. Prior owner visibility report documents duplicate legacy/current controls and a historical owner helper name that does not guarantee AAL2. Do not change common owner policy or relax financial MFA. Recheck SQL contracts and deployed capability read-only before any conclusion.
5. Initial setup endpoint has a single Render origin allowlist; latest Vercel Preview origin is different. Determine intended setup state/host before deciding whether this is a defect; never expand allowlist indiscriminately.

## Coordination boundaries (proposed pending master manifest reconciliation)
Chat 08 owns owner shell, owner navigation/notifications, owner-only presentation and owner-specific tests. Chat 01 owns shared authentication, Chat 02 customer dashboard, Chat 03 studio, Chat 04 templates/reports intake, Chat 05 entitlement, Chat 06 refunds/payment logic, Chat 07 affiliate financial logic, support workstream owns support domain/provider. Shared files require reviewed handoff; do not modify migrations, provider activation, release flags or shared business logic. Reconcile branch exclusion entries during master integration, do not overwrite.

## Remaining evidence
Phase 1 top-level module map is recorded; exhaustive child action inventory still pending. Phase 2 static review started; actual authenticated Testing001 permissions and disposable fixture validation not performed. Phase 3 candidate conflicts above; phase 4–8 pending. Require independent owner/non-owner/anonymous/expired/AAL1/AAL2 role matrix, no-side-effect financial fixtures, race/failure tests, all enabled interior desktop/mobile screenshots, disabled feature verification, combined regression and independent review. No final frozen application commit. No new CI run requested.
