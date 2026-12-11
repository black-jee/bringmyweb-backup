# Refund reconstruction — pre-deployment acceptance checkpoint (Testing001)
Date: 2026-12-11. Validated application and SQL source: 99394a1773e564434a81c3b16a59c4e481f2c5bf. Do not deploy automatically; obtain explicit owner approval for the exact Preview and Testing001 Edge Function deployment. Production is out of scope.

## Verified installed state
Target vctyqqzedytovfsayqae; 5 Finance V2 orders (3 fulfilled, 2 reserved), 3 captures, 0 refunds, 0 requests, 0 net receipts, 0 open old withdrawals, 0 legacy carryovers. All six release booleans false (enabled and 5 readiness flags).
Migration history:
- 20261211171501 finance_v2_refund_closed_gate_testing001 (19-module package; CI 48833746513).
- 20261211172629 finance_v2_refund_net_cost_lock_testing001 (CI 48835824366).
- 20261211173352 finance_v2_refund_affiliate_history_testing001 (CI 48837472297).
- 20261211174033 finance_v2_refund_payment_history_testing001 (CI 48838656921).
- 20261211174634 finance_v2_refund_entitlement_status_testing001 (CI 48839630325).
- 20261211175911 finance_v2_refund_unsettled_capture_testing001 (CI 48840429990; fulfillment fingerprint 6da2f5b60e18485b5712357d447b5ab1).
- 20261211181533 finance_v2_refund_withdrawal_capability_testing001 (CI 48844972982).
The consolidated SQL builder now generates all 25 modules in one rollback-only candidate by default. Rehearse on a matching fresh baseline, never reapply the package over installed Testing001. Each proposal is target-specific, not a Production migration.

## Pre-deployment validation
The latest comprehensive workflow [48844972982](https://github.com/black-jee/bringmyweb-backup/actions/runs/48844972982) passed: 38 targeted Node tests, 7 targeted SQL suites, 1,959 frontend tests, 35 commercial refund tests, 27 historical billing SQL suites, existing release contracts, actual provider entrypoint Deno type check and development-mode frontend bundle. Previous broader run 48842903107 also passed before the withdrawal-mode change. No actual browser/provider acceptance is implied.

## Actual acceptance (not yet passed)
1. Review exact candidate diff and dependency inventory; ensure auto-deploy remains disabled. Explicit approval for only the Testing001 provider function and exact Preview commit. Keep checkout and original functions intact; preserve verify_jwt=true. Verify deployment env points at Testing001, not Production. Do not expose secrets. No real transfers.
2. In the deployed owner session with verified MFA, perform read-only readiness and historical order diagnostic against the project's exact Test Mode account. Two existing reserved provider orders returned not-found via a separate connector; this is not proof of cancellation or nonpayment. Reconcile them without destructive cleanup. Check provider webhook identity, actual capture and recovery evidence.
3. Establish a bounded test-only acceptance mechanism before opening global refund intake. Current release check is deliberately all-or-nothing; provider acceptance cannot truthfully be marked complete to unlock itself. A reviewed isolated test account/order and owner-scoped temporary acceptance mechanism is required, or a separately isolated sandbox. Do not set all five readiness flags merely to run live tests. Verify fail-closed behavior for every other account and restoration/expiry.
4. Test customer checkout disclosure, cancellation, genuine Test Mode capture, first acquisition, publishing, repeated editing, renewal, request, owner MFA approve/reject, exact provider submission, independent refund recovery (including uncertain POST), partial and full finalization, other website isolation, notifications and payment history. Verify 72-hour window using server evidence (currently first recorded verified capture, not exact capture timestamp), historical policy review, legally required exceptions, and no duplicate provider submission. Referred purchase: frozen rate/cost evidence, hold 15 days, withdrawal minimum 50000 minor units after recovery, no real money, net quote revalidated and no duplicate deduction. Browser acceptance mobile and desktop, two supported templates.
5. Verify email provider contract and delivery to configured test sink; worker is manual one-event and no automatic retries. Real customer recipient resolution/scheduled delivery is not implemented; review verified recipient, privacy and retention before commercial use.
6. Independent owner review of statutory refund exceptions, policy disclosure, retention/deletion behavior and evidence, legacy payout cutover and holds, renewal gaps and prior commitments. Do not claim a loss-free or commercially approved system from synthetic tests. Keep policy and retention flags false until reviewed.

## Stop conditions
No Production changes, no Live Mode secrets, no real refund/payout/email, no automatic deployment. Rollback any synthetic SQL fixture; never treat a database rollback as a reversal of provider money. Any ambiguity in capture, refund, destination, authorization or readiness remains held for review.

## Latest deployment preflight
Read-only check confirmed the deployed Testing001 finance-v2-provider is still version 7, ACTIVE, verify_jwt=true. Refund route changes are not deployed. Vercel project environment metadata includes Preview deployment environment and Supabase URL entries; no VITE_FINANCE_V2_REFUNDS_ENABLED entry was returned. No branch-specific override for the refund reconstruction branch was returned. Values of encrypted credentials were not inspected. Before any approved deployment, verify exact effective Preview URL and all deployment build contracts. Do not change global or Production environment variables. Scope the refund frontend flag to the approved Preview branch, and keep execution/recovery/email flags disabled until an explicitly bounded acceptance setup is authorized. The capability endpoint is installed but all six global release booleans remain false. No data changes, deploys or activation in this documentation step.
