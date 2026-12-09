# Complete commercial SQL rollback rehearsal — 10 December 2026

Decision: NO-GO for deployment or paid commercial release. Major database preservation gate passed; permanent install, actual provider/entitlement settlement, concurrency and customer acceptance not established.

## Confirmed cross-module regression — BMW-008 / one-site binding

Base 228e73374911328edf08f0b723d6ad4daf6605d3. Earlier commercial-test-access-publishing.sql retained the access binding check in private.commercial_test_assert_new_intent; both subsequent upgrade-reservation.sql and upgrade-submission-guard.sql replacements omitted it. A bound account with a draft-only complimentary binding could pass the intent check for a second owned project when no historic trial, publication or paid order existed. Reproduced with synthetic fixture: P0001 unexpected successful competing intent: access_account_already_bound. The omission was in uninstalled proposals; not a demonstrated deployed vulnerability.

Restored exact earlier access-binding predicate in both replacements, and added same-site positive and second-site negative checks to the respective upgrade fixtures. Both executed against temporary synthetic tables and rolled back:
- Reservation generator 341124 characters: upgrade reservation regression passed.
- Provider-evidence generator 366344 characters: upgrade quarantine, provider evidence and recovery after expiry passed.
- Corrected proposal blobs a26e8c0300381f6a52dd7bd0e92d459f417d1913 and 943179fc49ee7464d2e430c602ed403fd5567781; regression blobs 7bd108d226a857484ec1f1624817980016bb83e9 and eed398f872a17db82706d4dc7ef641b513ff9f55. Updated pinned generator blob 0ce82f9a93d12f771dcc54d0aae2655b1b4cd905. Commit 789aea620d20cea53afe0a5ff974e783992b8942. All 28 pins match repository tree.

## Complete 28-proposal preservation rehearsal — PASS

Read and assembled the exact module contents in two batches from the committed pins. Checked source order, hash identifiers, no internal commit or rollback, scanned for external network/scheduler calls and top-level DML; no external calls found, only new-table seed inserts identified at top level. Generated the existing script's prefix/suffix and ordered SQL parts. The resulting 422536-character statement batch began with BEGIN, lock_timeout=2s and statement_timeout=40s, ended with a single ROLLBACK, contained no COMMIT. The batch temporarily applied proposal DDL inside the explicitly rollback-only Testing001 transaction (not permanent installation or production write). Executed via Testing001 PostgreSQL connector. Returned:
- result: 28-proposal preservation rehearsal passed
- unchanged_tables: 15
- preserved_rows: 464

Built-in assertions confirmed column-preserving historical row fingerprints, closed commercial release flags, catalogue/monthly/refund/affiliate/owner/campaign/upgrade ACLs, private-table RLS and targeted grants, zero payable commission review, absent upgrade submission/provider/capture facts. Later assertions ran before rollback without error. This is a full ordered rehearsal against the current Testing001 schema, not a migration replay from empty database, real provider exercise, or independent concurrent test. The row count is the aggregate across monitored tables, not 464 unique customers. It covers monitored pre-existing columns and rows, not every relation, sequence or system-level side effect.

Post-rollback independent query: 15 paid/finalized publishing orders, 4 unresolved created orders, 1 paid upgrade. New settlement, checkout-release and upgrade submission tables absent; checkout-state/monthly/refund RPCs absent. Affiliate withdrawals remain disabled. No actual refund, capture, payout, permanent schema installation, Production change or deployment.

Unreferenced Git cache blobs (generated test/rehearsal artifacts, not branch files or migrations): 51b1c1ff1a0fe456e60a33a94eb4e1827c312c71 synthetic baseline, f3811c0c732e6be84b273555d206a65aab035ec1 and 63fdccb091d1d48bcb011d11268e766cf6969a76 pinned SQL batches.

## Atomic commercial upgrade settlement: implementation dependency identified, not completed

The billing guard in commercial-test-fulfillment.sql requires the ordinary commercial order terms and settlement to match the billing row; verified-access and renewal/read paths also consume those same ordinary settlement records. A commercial upgrade capture records the amount due (target price less consumed credit) and lives in separate immutable provider evidence tables. It cannot safely be represented as a full-price ordinary payment or a legacy fixed-price upgrade. Merely changing billing would either reject the upgrade or misstate captured cash; simply adding an independent ledger without integrating the readers would break verified publishing access. Need a new immutable settlement and source-credit-consumption contract, one-to-one verified capture and settlement, exact source binding/snapshot, consistent account/project locks, refund/dispute completeness, atomic guarded billing transition, preserved historical records, same-order recovery/resolution, correct entitlement/renewal/history reads and no second acquisition commission. Test rollback injection, replay, partial and late capture, price revision, invalidated source, credit reuse, ownership and true concurrency before enabling anything. Existing submission quarantine must remain fail-closed until the resolver exists. No finalizer or provider adapter was added this continuation.

Remaining: reconcile historical migration bodies, reviewed permanent Testing001 installation with closed gates, atomic upgrade and provider adapters, actual affiliate payable ledger and dispute handling, true independent concurrency, four unresolved historic orders, full build, R2/legal/security, Production read-only access and 7 actual browser journeys. No CI or deployment initiated.
