# Finance V2 refund reconstruction — Testing001 rehearsal checkpoint
Date: 2026-12-11
Validated source: `0fbeca7aa895a42822b99f9a55947fa0fccd9fcb`
Target: Testing001 only (`vctyqqzedytovfsayqae`). Production not accessed.
CI: [48831909508](https://github.com/black-jee/bringmyweb-backup/actions/runs/48831909508), success.

## Actual database rehearsal
Two complete 18-module installation rehearsals executed through Testing001 SQL, inside explicit BEGIN/ROLLBACK with local lock and statement timeouts. The second rehearsal captured existing checkout state and entitlement before applying the candidate and checked the following before rollback:
- Closed release and all readiness flags false.
- Existing checkout state and entitlement unchanged on all three projects with Finance V2 orders.
- All three projects classified as financial history.
- Accounts with reserved orders protected against deletion.
- Existing refund-free renewal preflight unchanged.
- Anonymous finalization denied; authenticated service-only recovery and direct table access denied; service recovery grant present.
Post-rollback verification: 5 orders, zero refunds, refund release/request tables absent. Original fulfillment, entitlement and deletion definitions unchanged. PostgreSQL 17.11.

## Outstanding provider reconciliation
Two reserved orders have provider state created and no locally verified captures. Both exact Razorpay order lookups returned order ID does not exist using the connected account; payments collection returned zero for each. This is NOT proof of no payment or of matching Test Mode credentials. Do not cancel or mutate either order. Resolve through the project's exact Test Mode provider account and independently verified order/attempt evidence.

## Release blockers (not passed)
- Provider acceptance against the exact project Test Mode credentials, including real test capture/refund and ambiguous-response recovery.
- Owner and customer authenticated browser acceptance, actual site validity/renewal/withdrawal end-to-end paths; historical finance and privacy retention policy acceptance.
- Policy disclosure/version binding at purchase, rate limit and exception review audit.
- Email worker wiring/acceptance (transport simulation only).
- Reconcile old payout controls and pre-existing independent financial review holds before enabling replacement.
- Verify current baseline again before a committed installation. The current package is NOT installed, deployed or enabled. Keep Production untouched. Do not activate the release from these rehearsal results alone.
