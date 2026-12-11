# Site-scoped publishing billing — rebuild contract (2026-12-11)

## Customer contract
- One website = one independent publishing entitlement. The publish page concerns the selected project only.
- Never published and no verified payment: display the current catalogue and Pay & Publish. An old draft is not a financial state.
- Active entitlement: publish changes without charge; show its expiry and a separate extension action.
- Expired entitlement: renew using the current catalogue. Preserve saved content and prior receipts.
- Captured payment without publication: recover the exact paid project, never charge twice. A created provider order is not proof of payment.
- Cancelled/failed/unpaid attempts: verify provider evidence and safely resolve; offer a fresh checkout when safe.
- No automatic renewal. No legacy plan names/prices in new checkout. Owner manages plans, offers and prices through the current catalogue. Historical receipts retain their actual original prices/validity.
- Account billing is an optional separate overview, not a prerequisite for publishing unrelated sites.

## Implementation boundaries
The initial UI change retains the current catalogue during legacy review but leaves checkout disabled and the existing recovery entry available. It is not a completed backend fix.
Testing001 read-only inspection found four legacy payment orders in created status across three accounts. Their provider state has not yet been established. The installed private.finance_v2_assert_paid_intent still fences unresolved legacy orders across accounts, and public.finance_v2_publish_state and reserve_order also inspect account-wide reservations. Do not bypass these fences or blindly change statuses.
1. Inventory installed functions, constraints, provider recovery endpoints and legacy order evidence; compare with repository and deployment. Verify each unresolved order in the correct Razorpay mode. Preserve all records and handle late captures/idempotency.
2. Define one project-scoped read model and authoritative payment transition model, with exact account/project/order identity. Make unrelated resolved history irrelevant. Keep account-wide anti-fraud and concurrency invariants where genuinely required, including trial and first-acquisition attribution. Do not allow unsafe overlapping provider submissions.
3. Make automatic reconciliation available server-side before starting checkout; only expose a specific actionable exception if it cannot be safely resolved. Provide recovery for the exact affected site and provider order.
4. Retire legacy initiation and pricing paths from customer checkout after verified cutover; retain historical recovery and financial evidence. Do not delete paid records or rewrite historic prices.
5. Make the same catalogue and eligibility rules drive template selection, purchase, renewal and owner-managed offers. Maintain a single authoritative total and one payment action.
6. Validate migration on disposable PostgreSQL and Testing001 before release; preserve existing customer data. Production and deployments require separate explicit approval.

## Non-negotiable acceptance
- Old draft with no payment, new draft, and second independent paid website.
- Abandoned legacy order: verified unpaid, uncertain, authorized, captured, late captured and already settled cases; no blind expiry of a payable provider order.
- Published active site republish with unrelated old order; expired site renewal; captured but unpublished site recovery.
- Same-site duplicate submits, cross-site concurrent checkout, replay, cancellation, retry, interrupted checkout and price change.
- Per-site history and receipt ownership; other site validity and prices unaffected; test/live isolation.
- One-time first acquisition affiliate attribution, legitimate commission accounting and owner-controlled offers; no accidental renewed acquisition.
- Mobile and desktop hosted authenticated tests for both launch templates, plus real Test Mode evidence.
No live charge, database change, deployment, CI trigger or production write authorized by this document.
