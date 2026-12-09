# Commercial financial runtime continuation — 10 December 2026

Decision: NO-GO. Previous stable report: docs/audit/20261210-commercial-runtime-continuation.md at f47be52391f26cadf75095ab3ae66b0b35c845ab. Subsequent refund hardening commit 3fb71ba53acf321c57b2f483f982aacef088ef33; upgrade evidence fixture commit 01b33f7addb36c4a0f024134e41f4a50a7aa7fc6; recovery correction 286ce71b226373c9277e7377995249ee30620f1b. No deployment, CI dispatch, live money, Production change, or permanent Testing001 installation.

## Prior continuation evidence (fresh results not yet in previous persistent report)
- Affiliate candidates: c14b636e467c24c74f4e3b4a6d739c95936e6866, passed, 5 candidates, 0 payable.
- Payout simulation: 897d514bf2ecb20e3a81ab6de451781ddbbebfd0, passed, 3 commissions, 6 refunds, 1 simulated payout.
- Upgrade review: 7f8a0b72e6cfde18c3bc78965367136a0e0f62e9, passed, 28 synthetic settlements.
- Monthly checkout: 87b6ef88c84d9836a36c3bb31fe8f993626e16f1, passed, 2 monthly orders and settlements; exact generator rerun passed after initial equivalent assembly.
- Upgrade short-plan review: 7e9a9bd8885091e9c553c74248190fa6c2e1a157, passed.
- Upgrade reservation: 4b7f6cc785d5a74c1e1307718b58f5e05a27da46, passed.
- Refund adapters: prior session Node 22.16.0 focused regression before 15/18, after 18/18. Exact committed source and tests matched executed blobs, as recorded in prior interaction. Provider payment entity type, canonical local UUID, and provider order string validation strengthened. No real provider calls.

## Current continuation: seven distinct synthetic SQL fixtures
All used exact repository generators with controlled readFileSync and child process emulation, temporary synthetic schemas, transaction rollback. No actual payment, provider refund, payout, or installation. Some fixtures copy existing table definitions using CREATE TEMP TABLE LIKE.
| Fixture in tests/site-studio/ | Blob | Result |
|---|---|---|
| commercial-test-upgrade-provider-evidence-fixture.mjs | 716d175b73b6d8fc069c2d1af2fde14012c782d2 | PASS baseline; quarantine, provider identity/amount and symmetric legacy collision checks |
| commercial-test-owner-monthly-prices-fixture.mjs | 4e6836745db196f98acdde3149ab3214aea6c37d | PASS |
| commercial-test-scheduled-template-offers-fixture.mjs | 1341ec627e734865fbcd9a928979e1abd77cdb9b | PASS |
| commercial-test-short-campaigns-fixture.mjs | 96def856a3bc86ac55689922e5326a03c94498d4 | PASS |
| commercial-test-flex-exception-payout-fixture.mjs | 9c9992edbe25b6b86410d6f2fdcbd06d88b896b2 | PASS; 3 simulations, 4 refunds, 0 recorded payouts |
| commercial-test-short-campaigns-integration-fixture.mjs | 4de72d6b4c0dfca04d0306c745679a499224ec73 | PASS |
| commercial-test-integrated-commission-refund-fixture.mjs | 29b73ede37e7fc6269415ad55896c5df9c1d75cf | PASS; 2 simulations, 4 refunds, 0 payouts |

## BMW-007 — submitted upgrade disappears after reservation expiry (P1, confirmed in proposed SQL)
Paths: supabase/proposals/commercial-test-upgrade-reservation.sql, functions commercial_test_upgrade_reservation_result and commercial_test_my_upgrade_review_reservation; supabase/proposals/commercial-test-upgrade-submission-guard.sql. Original reservation lookup filtered all expired reviews even when immutable submission intent existed. Existing intent guard prevented cancellation and competing purchase, but lookup did not expose the unresolved intent. Impact: unresolved customer payment cannot be found through the account's recovery lookup; risk of customer confusion and indefinite quarantine. No demonstrated unauthorized access or duplicate financial charge.

Reproduction: run evidence fixture, simulate elapsed expiry in temporary reservation table, query same-account recovery. Two initial harness setup attempts failed (JS replacement escaping of SQL dollar quoting; timestamp constraint from two independent clock calls). After fixing harness only, original proposal reproduced P0001 unresolved_upgrade_hidden_after_expiry. Correction: submission-guard proposal replaces the result helper and account lookup with submission_pending state, reconciliation_required=true, payment_enabled=false; lookup prioritizes immutable submitted intent regardless of expiry; retain active-account check, owner scope and existing grants. No new provider or cancellation authorization. Synthetic test checks recovery before/after expiry, closed release, exact request replay, cancellation/new-intent block and cross-account privacy. Temporary fixture explicitly simulates elapsed time by altering only a temp table's immutable reservation trigger and re-enabling it before assertions. No permanent security control weakened.

Candidate run PASS upgrade recovery after expiry passed. Exact revised repository generator and proposal rerun PASS upgrade quarantine, provider evidence and recovery after expiry passed (364416 characters of generated SQL). Updated proposal blob e8791cb498fbf701470269d17b76567260e37e5a and fixture blob 0df72c7ef03db3df4bf3e8e2981f4bc563c21c58. Committed atomically with reviewed rehearsal hash update in 286ce71b226373c9277e7377995249ee30620f1b. Rehearsal pin comparison 28/28; full rollback installation rehearsal still not run. Acceptance: isolated regression complete; deployed UI, provider adapter, actual capture/atomic credit consumption and verified resolution transaction still absent. Do not enable submission release before these exist.

## Persistent database preservation and remaining work
Latest read-only counts: 15 paid finalized publishing orders, 4 unresolved created, 1 paid upgrade. Upgrade submission table absent; checkout-state, monthly quote and verified refund RPCs absent. Affiliate withdrawals false. No row-level full fingerprint claim. 
Generated SQL cache blobs 93a65baa74771693279b34ec5e156b047690ad24, b7d41c11534b07bf640c9a01796687583730e7b4, 641da435de4bb0f45b5601663edb791237e90f17 are unreferenced synthetic fixture artifacts only, not migrations or branch files. 
Remaining: full migration-body reconciliation, full rollback rehearsal and independent concurrency, reviewed disabled-gate Testing001 installation; real provider Test Mode evidence and same-order recovery; upgrade provider adapter and atomic credit/entitlement finalizer; refund/dispute application and real affiliate payable ledger/manual settlement; complete release build, browser/customer journeys, security/R2/legal/performance and Production read-only access. Seven actual browser journeys remain unexecuted. Prior concurrent probes did not overlap. Keep Production untouched and obtain separate deployment approval.
