# Final Perfection Programme — Chat 05: Publishing & Subscription

Status: initial inventory/source audit; not release validated.
Base: 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b (master observed, 68 commits ahead of f3059fa641d11faa89ebfa4ddad59645e315e6b4; compare showed support changes, one shared workspace line, workflows and configuration).
Latest observed unified deployment: dpl_CzF9ZcBvJPisCGtXEqqEeG9kaDeX READY at 7135b3e7e9f0e8861c7b56a366598d9dbbc32eb7, not the source HEAD.
Historical integrated run 48964650002: verify succeeded including billing contracts, synthetic renewal/existing-order screen capture, publishing-pass screenshots and full build. Not fresh certification.

## Scope and coordination
Own customer publishing, trial, payment/order lifecycle, extension/renewal, expiry, upgrade and entitlement logic/presentation. Finance V2 publishing panels and entitlement UI; legacy and commercial checkout routes must remain gated. Shared SiteStudioWorkspace.jsx narrowly scoped; coordinate Chat 02 site selection/status/navigation, Chat 03 draft/save binding, Chat 04 public template/asset/form access, billing workstream payment history/refund records, support guidance and auth. Do not modify pricing or flags without approval. Do not rewrite the customer business model.
Concurrent heads observed: Chat 01 4226ae943da63b0ac760fbe345a0b87ca9550c21; Chat 02 f14ac5cd25ba7089ab92ed166f627f1862fd8815; Chat 03 bc69cd0cef59739ba5a228cf4efa887ad44317e0; Chat 04 4074fe02f62f2a27cba6927a18c5d68a39a417f7; billing 5e067f388b3a4a44c9e88628173a7ee994a9e938; studio b713d5096c7544d8f94328d46f7907abbf444150; support 570b143839c379e7ae6c212d7a8366d260afec43. Reverify before handoff.

## Initial source inventory
- SiteStudioWorkspace.jsx: publishing benefits/disclosures, trial/reminder, plan entry, consent and policy acceptance, server-confirmed publication, private/public enforcement gates, test/live separation, checkout/upgrade/recovery, entitlement and My Sites refresh.
- finance-v2/FinancePublish.jsx: site-scoped access, plan selection, purchase summary, active extension, renewal, existing order, unpaid cancellation, captured draft recovery, blocked checkout, billing readiness, retry.
- finance-v2/FinanceWebsiteAccess.jsx: website picker, status and verified publishing intervals, loading/unconfirmed states and refresh.
- commercial/CommercialCheckout.jsx: quote validation/expiry, reservation, existing-order check/resume/release; AccessPassPanel.jsx: gated complimentary access.
- entitlement-ui.js: recognized states and expiry validation, fail-closed unknown status, paid/trial/complimentary presentation, exact project confirmation. Server remains authoritative.
- supabase/functions/_shared/site-publishing-plans.js: legacy allowlisted one-time 30/90/180-day prices; once-per-account 24-hour trial, immutable trial project, UTC durations, expiry unpublishes and preserves content. Do not infer currently deployed Finance V2 pricing or paid-site scope from legacy constants. Resolve commercial/site-scoped vs historical one-site rules with authoritative evidence, not by changing pricing.
- Test payment create/verify Edge sources: origin, method, test lane, mode, credentials and authentication guards. Full provider evidence, locks, ownership and RPC review still required.
- package.json tests: entitlement and expiry PGlite, proration, test/live Edge contracts, payment evidence fulfillment, history retention, customer recovery, finance-v2 site scope and paid republish integration; test-mode-publish-flow-contract tests callback, webhook, cancellation, recovery, unknown history and duplicate-order guards.

## Acceptance and eight phases
1. Complete inventory of all reachable/gated panels and authoritative RPCs.
2. Source/fixture/runtime/security audit: one trial, expiry boundary, correct site/template/draft, integer money, signatures/capture, idempotency/concurrency, cancellation, renew/extend, proration, stale quote/revision, failed/unknown state, cross-account and test/live isolation.
3. Reproduce defects and reconcile shared boundaries; no speculative changes.
4. Fix verified defects only; add focused regression evidence.
5. Review all interiors and back navigation on mobile/desktop; preserve established design and disclosures.
6. Run local focused checks and reuse evidence; combined regression/browser/DB fixture validation only as required and within CI budget.
7. Independent exact-commit recheck; verify concurrent heads and branch exclusion.
8. Freeze validated commit and prepare master handoff; no merge or deployment.

Current limits: source inspection plus historical CI only; installed behavior, current checkout, actual authenticated browser and fresh regression not yet verified. No defect declared fixed. No payment, refund, migration, activation, deployment, Production change or CI dispatch. Exclude this branch before creating its ref; Render manifest targets another branch.

## Executed local evidence
- Node v22.16.0: node --test tests/site-studio/entitlement-ui.test.js — 17 passed, 0 failed, 0 skipped. Both reconstructed local file blobs matched remote Git hashes before execution: source 9d9fdd99cee51a63f34d4005e1acc42a06477b6c, test 81141e0a58434871a20969c9170a86dc43db2ce1. Tests cover eligibility gate, trial republish, exact expiry, stale active status, paid status, malformed responses, project identity and unsafe routes. This is UI logic only, not a live authorization test.
- Initial branch commit 1e719d1532e415e688e35850f649f1db0029880f verified remotely, only audit document and Vercel config changed; deploymentEnabled=false verified and Vercel branch deployment count 0. No new CI dispatch or runtime backend write. No defect fixed or full release certification claimed.
