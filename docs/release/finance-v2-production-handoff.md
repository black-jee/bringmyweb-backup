# Finance V2 release handoff — Testing001, 10 December 2026

## Verified baseline
- The four `finance-v2-testing001-applied-{1,2,3,4}.json` archives contain the 24 applied migrations (287,655 SQL characters) in database-ledger version order, including their original statement arrays and database-computed MD5 checksums. They are historical evidence, not automatic migrations.
- Latest installed database change: `finance_v2_paid_multisite_closed` (20261210180227).
- Global Test Mode checkout enabled administratively at switch revision 1; 10 template-specific active plans. Existing paid websites remain separate. Free trials and first acquisition remain account-scoped; one in-flight payment per account.
- At the time of this handoff the provider has a created ₹49, seven-day SkillBridge order, but no recorded capture or settlement. Do not replace or cancel it simply to make tests pass.

## Production release gate — NOT approved or certified
1. Read-only compare the Production schema/migration ledger against the archived SQL and current code. Resolve dependencies and differences in a disposable database; never run the Testing001 archives directly on Production.
2. Build a reviewed forward-only production migration set, with explicit target/mode identity, closed checkout default and historical payment/entitlement reconciliation. Do not copy test orders, test credentials, synthetic captures, owner or customer fixtures, or the Test Mode release row into Live.
3. Verify authorization, all payment and publishing state transitions, concurrent attempts, idempotency, refunds/disputes, old payment recovery, paid multi-site republishing, renewal and expired/complimentary access. Preserve prior data and outstanding provider references.
4. Finish real Razorpay Test Mode capture and publication tests for both launch templates, including the second paid website, cancellation/retry, and renewal. Verify price isolation and correct customer history.
5. Validate cost/tax policy and actual hosting economics before adopting Preview prices in Production. Confirm approved Live provider credentials, webhook signing, account identity and reconciliation, and prohibit cross-mode entitlements.
6. After the owner says "I love the preview", obtain approval to execute GitHub CI and verify full build, SQL replay and mobile/desktop browser acceptance. Current Preview UI commits explicitly skip CI per owner instruction.
7. Prepare a rollback/forward-recovery plan and secure backup before any Production write. Keep Live checkout closed until the owner explicitly authorizes the reviewed Production deployment and the readiness checks pass.

## Current scope
The archived Test migrations provide reproducible source evidence, not a proven Live-mode release. Global activation, historical renewal, payout simulation and refunds are distinct controls. Do not represent a successful provider order creation as captured funds or a completed publication. No Production changes authorized by this handoff.
