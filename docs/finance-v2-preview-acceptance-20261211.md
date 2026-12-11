# BringMyWeb — financial Preview acceptance checkpoint

## Verified release candidate (2026-12-11)

- Application source: `90c7b4eed9ffa7c5259b8da42daddc81f6e4e1d1`.
- CI: https://github.com/black-jee/bringmyweb-backup/actions/runs/48786741824 (success).
- 1,921/1,921 site-studio tests, 24/24 billing SQL runtime tests, 23 browser PASS scenario groups across mobile, desktop and shared release-gate checks, full build successful.
- Testing001 only: `vctyqqzedytovfsayqae`. All 17 function bodies from the latest four affiliate proposals matched installed definitions, accounting for subsequent replacements.
- Installed modules: finance_v2_affiliate_attribution_guard; finance_v2_affiliate_commission_hold; finance_v2_affiliate_batch_withdrawals; finance_v2_affiliate_risk_review.
- Legacy earnings retained (one row); zero current referred acquisitions, withdrawal requests and risk reviews at audit time. Real withdrawals disabled; earlier standalone V2 payout execution revoked.
- No approval to deploy is implied by this document. No Production changes or live payment/payout actions.

## Acceptance checklist — do not mark passed from simulated fixtures

Use explicitly authorized Preview, approved affiliate, a separate eligible new customer account, and provider Test Mode only. Do not enter real payment credentials, change clock/hold timestamps, or create fake captures in Testing001. Do not use an existing customer as a first-purchase test.

| Case | Required observation | Status |
|---|---|---|
| Release binding | Preview uses exact validated application commit and Testing001, not Production; affiliate enrollment and Test Mode enabled, real withdrawals disabled | Pending |
| Enrollment | New affiliate applies; owner MFA verified; approve; affiliate receives one referral link | Pending |
| First referral | New customer opens link, signs in within signup eligibility window, backend attribution exists before checkout | Pending |
| First purchase | Use a verified Test Mode plan. Confirm exact website, frozen price/rate, captured payment ID, one acquisition, successful publish, validity | Pending |
| Earnings | Current ledger displays the first qualifying purchase; after verified cost review the commission equals captured payment less applicable tax/gateway costs times frozen rate | Pending |
| Repeat purchase | Same customer buys a separate website or extends existing access; no second affiliate commission; previous validity retained | Pending |
| Competing link | Existing paid customer opens another affiliate link; no new attribution or commission | Pending |
| Recovery | Dismiss checkout then check same order; no duplicate charge or cross-site blocking | Pending |
| Hold | Recent successful commission is not eligible for withdrawal for 360 hours from later of capture/fulfillment | Pending |
| Withdrawal | Only when naturally matured eligible aggregate is at least 50000 minor units; approved fictional @test destination; single request; no real transfer | Pending |
| Review | Manual hold prevents recording; clear with exact revision and evidence; refund/dispute remains independently blocking | Pending |
| Receipt | Record fictional SIM reference only for eligible approved request; history changes once; no old competing API | Pending |
| Browser acceptance | Actual signed-in owner and customer journeys on mobile and desktop; compare visible copy, rates and balances with backend | Pending |

Current least-cost Test Mode plan at audit: BioStudio Weekly ₹29; SkillBridge Weekly ₹49. Both use 1500 basis points standard commission. These are test catalogue amounts, not approved commercial launch prices. A ₹29 purchase alone cannot reach the ₹500 withdrawal threshold. Hold and aggregate payout behavior already have disposable-database and simulated browser coverage; do not bypass them merely to accelerate hosted acceptance.

## Known blockers and limitations

- No authenticated referred provider purchase has yet been observed in Finance V2; synthetic browser fixtures are not provider evidence.
- Older Razorpay historical order verification unresolved; legacy renewal switch remains off. Preserve existing entitlement and evidence.
- Distinct accounts with distinct verified emails cannot always be linked to the same person; current captures lack stable verified payer identity. Review signals are not fraud verdicts.
- Live payment and real manual payout rollout need separate approval, reconciliation and security validation.
- No deployment, merge, secret access or Production changes authorized by this checkpoint.
