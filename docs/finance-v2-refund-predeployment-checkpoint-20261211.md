# Refund reconstruction — pre-deployment acceptance checkpoint (Testing001)
Date: 2026-12-11. Source under validation: fb38b654d3ed03c7c95433617d6ffb63803d013b. Do not deploy automatically; obtain explicit owner approval for the exact Preview and Testing001 Edge Function deployment. Production is out of scope.

## Verified installed state
Target vctyqqzedytovfsayqae; 5 Finance V2 orders (3 fulfilled, 2 reserved), 3 captures, 0 refunds, 0 requests, 0 net receipts, 0 open old withdrawals, 0 legacy carryovers. All six release booleans false (enabled and 5 readiness flags).
Migration history:
- 20261211171501 finance_v2_refund_closed_gate_testing001 (19-module package; CI 48833746513).
- 20261211172629 finance_v2_refund_net_cost_lock_testing001 (CI 48835824366).
- 20261211173352 finance_v2_refund_affiliate_history_testing001 (CI 48837472297).
- 20261211174033 finance_v2_refund_payment_history_testing001 (CI 48838656921).
- 20261211174634 finance_v2_refund_entitlement_status_testing001 (CI 48839630325).
- 20261211175911 finance_v2_refund_unsettled_capture_testing001 (CI 48840429990; fulfillment fingerprint 6da2f5b60e18485b5712357d447b5ab1).
The original SQL builder generates the initial 19 modules; apply follow-ups in the above recorded order on a matching fresh Testing001 baseline, not over an already installed schema. Each proposal is target-specific, not a Production migration.

## Pre-deployment validation
The broader workflow [48842484601](https://github.com/black-jee/bringmyweb-backup/actions/runs/48842484601) is pinned to the source above. It adds full frontend regression, existing release contract checks, commercial refund regression, provider entrypoint Deno type check, and a development-mode Vite bundle to the existing targeted SQL and transport tests. It does not deploy or use real credentials. Verify its conclusion and exact source before requesting deployment approval.

## Actual acceptance (not yet passed)
1. Review exact candidate diff and dependency inventory; ensure auto-deploy remains disabled. Explicit approval for only the Testing001 provider function and exact Preview commit. Keep checkout and original functions intact; preserve verify_jwt=true. Verify deployment env points at Testing001, not Production. Do not expose secrets. No real transfers.
2. In the deployed owner session with verified MFA, perform read-only readiness and historical order diagnostic against the project's exact Test Mode account. Two existing reserved provider orders returned not-found via a separate connector; this is not proof of cancellation or nonpayment. Reconcile them without destructive cleanup. Check provider webhook identity, actual capture and recovery evidence.
3. Establish a bounded test-only acceptance mechanism before opening global refund intake. Current release check is deliberately all-or-nothing; provider acceptance cannot truthfully be marked complete to unlock itself. A reviewed isolated test account/order and owner-scoped temporary acceptance mechanism is required, or a separately isolated sandbox. Do not set all five readiness flags merely to run live tests. Verify fail-closed behavior for every other account and restoration/expiry.
4. Test customer checkout disclosure, cancellation, genuine Test Mode capture, first acquisition, publishing, repeated editing, renewal, request, owner MFA approve/reject, exact provider submission, independent refund recovery (including uncertain POST), partial and full finalization, other website isolation, notifications and payment history. Verify 72-hour window using server evidence (currently first recorded verified capture, not exact capture timestamp), historical policy review, legally required exceptions, and no duplicate provider submission. Referred purchase: frozen rate/cost evidence, hold 15 days, withdrawal minimum 50000 minor units after recovery, no real money, net quote revalidated and no duplicate deduction. Browser acceptance mobile and desktop, two supported templates.
5. Verify email provider contract and delivery to configured test sink; worker is manual one-event and no automatic retries. Real customer recipient resolution/scheduled delivery is not implemented; review verified recipient, privacy and retention before commercial use.
6. Independent owner review of statutory refund exceptions, policy disclosure, retention/deletion behavior and evidence, legacy payout cutover and holds, renewal gaps and prior commitments. Do not claim a loss-free or commercially approved system from synthetic tests. Keep policy and retention flags false until reviewed.

## Stop conditions
No Production changes, no Live Mode secrets, no real refund/payout/email, no automatic deployment. Rollback any synthetic SQL fixture; never treat a database rollback as a reversal of provider money. Any ambiguity in capture, refund, destination, authorization or readiness remains held for review.
