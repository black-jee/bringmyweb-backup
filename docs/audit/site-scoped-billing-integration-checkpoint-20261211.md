# Website-specific billing integration — ordered release checkpoint

Target: Testing001 only (vctyqqzedytovfsayqae). Production and live Razorpay are out of scope. Do not deploy automatically.

## Verified checkpoint
- Five outstanding base/current orders: four legacy created and one Finance V2 reserved/provider-created. No local captured evidence established for these five; unpaid provider state has NOT been established. The separate Razorpay connection failed earlier.
- Test checkout remains enabled. The integration bundle deliberately rejects an enabled checkout or any reserved Finance V2 order.
- Combined diagnostic inventory query executed read-only: five orders, first page four, no inconsistent deterministic V2 receipts.
- 23 local unit tests passed against the committed diagnostic and recovery source, including three new generation/capture cases. Prior PostgreSQL predicate tests are not full integration validation.

## Ordered next actions (approval required for installation/deployment)
1. Install only the standalone read-only diagnostic RPC: supabase/proposals/finance-v2-owner-legacy-order-diagnostic.sql. Verify owner MFA authorization, active account and execute grants. It is intentionally independent of checkout release state. Deploy only its matching Testing001 Edge Function after reviewing dependency files; the owner UI also needs the matching code before using the panel. Do not change checkout settings or financial records during diagnosis.
2. Use the owner diagnostic to verify both pages (four plus one order) against configured Test Mode Razorpay credentials. An observed unpaid order is not a cancelled provider order. Do not infer terminal state from a missing order, failed request, or zero local capture records.
3. Resolve captures through the exact original order's established verification path; preserve captured evidence if fulfillment fails. Do not create replacement orders or force-cancel a submitted order. Unstarted cancellation must pass the exact atomic server check.
4. Before applying the full bundle, validate its four modules on disposable PostgreSQL, confirm the standalone diagnostic definition and ACLs, verify rollback from current installed functions, obtain approval, close new Test Mode checkout, and resolve all reserved Finance V2 orders safely. The standalone diagnostic is not created a second time by the bundle.
5. Apply the reviewed integration only to Testing001, then run fresh DB ACL, ownership, same-site versus unrelated-order, first-purchase, renewal, late-capture, publishing and affiliate checks. Test old and new accounts using both templates on mobile and desktop. Do not reopen new checkout until those checks pass and the provider release gates are verified.

## Stop conditions
- Provider status unavailable or inconsistent: retain order and payment evidence.
- Outstanding provider-created order: no blind status changes. A definitive retirement mechanism that handles late captures remains unfinished.
- Missing diagnostic, unexpected definition, enabled checkout, or reserved V2 order: integration must abort.
- No paid services, Production writes, real payments, or deployment without owner authorization.
