# Final Perfection Programme — Chat 06: Payments, Billing & Refunds

Status: initial inventory and source review; not validated or release approved.
Frozen source base: 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b, 13 commits ahead of unified Preview source 7135b3e7e9f0e8861c7b56a366598d9dbbc32eb7 and 68 ahead of consolidated f3059fa641d11faa89ebfa4ddad59645e315e6b4. Changes since Preview affect Support. Latest deployment status not independently re-read in this chat.
Billing predecessor: 5e067f388b3a4a44c9e88628173a7ee994a9e938; refund predecessor f13294df9e4d517f1983e7418f0112c1e5c7f1eb. Billing predecessor is divergent due to integration; do not merge wholesale. Exact blob equality verified for BillingInterior, BillingWebsiteFocus, FinanceHistory, FinancePublish, PaymentDocuments, RefundPanels, publishing-interior.css, CommercialBillingHistory, billing-workspace.css and billing-interior.test.js. Shared Workspace requires separate reconciliation. Concurrent Chat 01 4226ae943da63b0ac760fbe345a0b87ca9550c21; Chat 02 f14ac5cd25ba7089ab92ed166f627f1862fd8815; Chat 03 and 04 branches observed. Recheck all workstream heads before freeze.

## Ownership
Financial presentation and adapters for checkout/payment verification and recovery, billing identity/history/interiors, document evidence, refund request/decision/recovery/finalization and financial reconciliation. Coordinate SiteStudioWorkspace.jsx with Chats 02/03/05/support; publishing entitlement semantics with Chat 05; owner workspace and affiliate adjustments with their respective workstreams. Do not change payment amounts, policies, capabilities, grants or gates without separately reviewed evidence and approval. No new functionality. Preserve existing refund and payout fences, explicit owner authorization and test/live isolation.

## Initial repository inventory
- Finance V2: PublishingPasses, BillingPaymentCentre, BillingWebsiteFocus, BillingInterior, FinanceHistory, FinancePublish, FinanceWebsiteAccess, CustomerIdentityPanel, CommercialBillingHistory, PaymentConsentDialog, PaymentDocuments, RefundPanels, RefundNotifications, OwnerRefundExecution, OwnerRefundWorkspace, legacy order diagnostics and payment recovery.
- Checkout/verification: finance-v2-provider and shared provider adapter; test/live order creation, upgrade, verification, reconciliation and webhook routes. Historical and current paths coexist; do not assume all are installed or exposed.
- Receipt model checks exact order/project/price/term, Test Mode, provider reference, duplicate refunds, summed amount and net balance; HTML escapes fields and restricts content with CSP. Not a tax invoice or bank-credit confirmation.
- Refund adapter explicitly restricts to Preview Testing001 plus feature flag and capability response. General execution is closed unless released; isolated scope is exact request and 24900 minor-unit capture with separate decide/submit/recover permissions. Preserve the gate; never invoke financial mutations during this audit. Customer panel uses idempotency key and lock; owner review and provider evidence/finalization are distinct.
- Existing repository handoff records historical closed checkout-abandonment installation, unresolved historical orders and remaining genuine-provider acceptance; these are prior records, not current live evidence.
- CI 48964650002 verify job completed successfully including focused refund/billing contracts, synthetic mobile/desktop refund/billing/identity, renewal and existing-order screens, full build and PostgreSQL support concurrency. Not evidence of new branch acceptance or real provider execution.

## Gates
1. Complete route, feature-flag, UI and endpoint inventory, including every opened inner screen.
2. Source, fixture, authenticated browser and read-only hosted audit; distinguish evidence levels.
3. Reproduce root causes and cross-feature conflicts; include ambiguous checkout outcomes, stale state, duplicate actions and mismatched order/project identity.
4. Repair only verified defects; retain authoritative provider/server decisions.
5. Inspect every existing interior at mobile and desktop, preserve Fresh Mint/Publishing Pass.
6. Targeted local/regression tests first; CI only if necessary and approved; synthetic tests never imply actual provider success.
7. Independent exact-commit diff, evidence and concurrent-head recheck.
8. Freeze only validated commit; handoff without merge/deploy.

No application fix or fresh runtime test claimed in this initial record. Actual authenticated checkout, receipts and refund UI, hosted capability status, reconciliation and visual evidence remain open. No new CI dispatch, deployment, migration, database write, refund, service activation or Production change authorized. Branch exclusion set in the candidate tree before creating the ref; Render manifest targets another branch.
