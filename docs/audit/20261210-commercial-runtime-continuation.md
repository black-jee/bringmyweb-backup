# Commercial audit continuation — 10 December 2026

Base checkpoint 07ff27b943608ceae6631b6f78687cbeec946fa4. Decision NO-GO. No deployment, Production change, payment, payout, refund, historical deletion or permanent database installation. All PostgreSQL fixture writes below were synthetic and rolled back in temporary schema; some read existing table definitions through CREATE TEMP TABLE LIKE, not customer data. All provider client tests used mocks.

## BMW-007 client recovery — corrected, focused runtime passed

Source: src/site-studio/commercial/commercial-test-client.js:14,43,45–49 at base. The server's verify-site-test-payment/index.ts:108,134 independently validates HMAC and provider order identity; client issues were defense-in-depth and recovery defects, not a demonstrated server authorization bypass.
- Missing/mismatched razorpay_order_id was not checked locally. Reproduction: supply a callback for another order or with no order ID. Expected: only reconcile the existing saved order; actual: verifier invoked with mismatched callback evidence. Correction: require exact original provider order ID or reconcile only original orderRecordId.
- A thrown transport error escaped reconcileCheckout. Expected: unknown payment status, no new provider order. Actual: rejected promise rather than explicit unknown. Correction: catch network/transport errors while retaining invalid local ID rejection.
- Malformed flex_enabled and exception_enabled accepted by checkout-state validator, unlike monthly_enabled. Expected: reject non-boolean optional gate values. Actual: accepted as valid state. Correction: validate all three flags consistently. Downstream strict checks and server release gates remain intact.

New regression cases in tests/site-studio/commercial-test-client.test.js. Byte-for-byte fetched source and tests matched original Git blobs fc5b1ea1a3cfbd3d736996a5c5f62742d3ca5a3e and 3fba12f3c347d13666c7e17d61e126baa805e352. Node 22.16.0: before 5 pass / 3 fail; after 8 pass / 0 fail / 0 skip. Corrected Git blobs abdf0369a0f0cd4e396f7ffc88ab0ec620bef477 and ba2eba40087aec4399a2d38b7b1b7231a1c85e17 matched locally executed files. Both committed atomically in b799a59b56a0082c3fd845712951cdee89260e21. Acceptance: focused regression passed; actual provider/browser recovery and full CI pending.

## BMW-002/003/004/005 — synthetic database execution

Executed repository fixture SQL with Testing001 PostgreSQL connector. Fixture generation used repository-pinned source with file/subprocess access emulated in the tool runtime, or extracted exact generator strings. SQL checked for explicit BEGIN/ROLLBACK, no COMMIT and no permanent schema references except CREATE TEMP TABLE LIKE metadata reads. Each returned fixture_status=passed. Test fixtures are not installations, complete migration replays, production proofs, true concurrent sessions or genuine provider payments.

| Fixture under tests/site-studio/ | Git blob | Result |
|---|---|---|
| commercial-test-verified-refunds-fixture.mjs | 6719c0d37cbe501becc438eb1721e1bc5ea1979e | PASS; duplicate and conflicting IDs, cumulative refund cap, association, full refund and immutable evidence |
| commercial-test-verified-commission-review-fixture.mjs | edea769c92b6c3dca5f7cd857c994bb0bcf0f085 | PASS; cumulative rounding, provisional hold, full refund and missing/bad evidence; never payable |
| commercial-test-flex-pricing-fixture.mjs | ffed4a40a113027d451c7cdcb3030dffa649f904 | PASS; 60 duration cases and 3 revisions |
| commercial-test-affiliate-application-fixture.mjs | 56d814d9607790b34627b365143101c4f962dcfc | PASS; synthetic application lifecycle and access restrictions |
| commercial-test-customer-plan-availability-fixture.mjs | 062e4d16b4b68ae54c0ddea13bf8a453991df525 | PASS; release availability and anonymous rejection |
| commercial-test-exception-policy-fixture.mjs | 0c45dd85f572db32a8c8d1bb206c0d21dd17b848 | PASS; 3 offers, 2 rates, 3 revocations |
| commercial-test-access-passes-fixture.mjs | d62f6c429a6a3ac2b25c003cd16c09ec8477d445 | PASS; 3 passes, 1 claim, 2 access periods, 0 paid acquisitions |
| commercial-test-fulfillment-fixture.mjs | eec5428f2914b558a556bf3213e5bfebfae68e81 | PASS; 14 synthetic paid orders |
| commercial-test-offer-lifecycle-fixture.mjs | 971282a7f0d448b5d7bed705354cb4f3b49ae132 | PASS; 1 released hold, 1 redeemed hold, 1 paid order |
| commercial-test-billing-history-fixture.mjs | 36e76d6634e8a0c7986c804e85617415c2248e9f | PASS; 4 synthetic settlements, including prerequisite fixture setup |

All 10 independent fixture executions passed. Counts of synthetic entities are not counts of separate tests. Full monthly integrated generator attempt exceeded connector call budget; not executed. Existing pinned 28-proposal rollback generator hashes 28/28 match, but full 28-module installation rehearsal not executed here.

## Dependency reconciliation

supabase/proposals/commercial-test-unified-catalogue.sql explicitly supersedes commercial-test-shared-fixed-plan-review.sql; do not install both. Payout simulation proposal depends on affiliate candidates and is intentionally private, synthetic gross-basis only, not a payable or production withdrawal ledger. Do not include simulation blindly in final financial install; validate independent settlement/adjustment policy first. Six other unpinned proposals correspond to existing named foundations; body equivalence still requires reconciliation. 

## Concurrency probe — not passed

Two attempts using parallel connector requests and unique synthetic advisory locks. Separate PostgreSQL backend IDs observed, but no temporal overlap:
- 1.5s probe: A pid 4053376 finished 2026-12-09 22:07:26.910034 UTC; B pid 4053377 started 22:07:28.577882 UTC.
- 5s probe: A pid 4053380 finished 22:07:48.150654 UTC; B pid 4053383 started 22:07:49.927088 UTC.
Connector serializes observed calls. No financial concurrency conclusion. Require genuine overlapping sessions on isolated PostgreSQL with shared synthetic fixtures.

## Preservation check after tests

Read-only query: 15 historical paid/finalized publishing orders, 4 unresolved created orders, 1 historical paid upgrade remain. Refund RPC/table, monthly quote RPC and checkout-state RPC still absent from persistent schema. Test lane true; affiliate withdrawals false. This confirms key counts and absence of installation, not row-by-row full fingerprint preservation.

## Remaining release work

Full Node/Deno dependency workspace and build; full migration reconciliation and reviewed disabled-gate installation; actual independent PostgreSQL concurrency; monthly/upgrade/affiliate/refund/dispute integration; provider Test Mode account recovery; R2/security/Production read-only access; all seven real browser journeys; WCAG and performance; legal/landing acceptance. No CI/deployment initiated. Release remains NO-GO. Prior file coverage ledger is a snapshot at its recorded commit; this continuation adds evidence keyed to exact original/test blobs and correction commit, not an exhaustive source review.
