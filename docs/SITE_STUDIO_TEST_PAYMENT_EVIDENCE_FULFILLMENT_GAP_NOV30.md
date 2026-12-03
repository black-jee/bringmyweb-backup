# Site Studio Test Mode payment evidence vs fulfillment gap — Nov 30

Target: Testing001 project `vctyqqzedytovfsayqae`; source branch `fix/razorpay-testing001-preview-cors`, head reviewed at `a66f15ceb9c83dac74a76910687e7b9a06792d2d`.

Scope: read-only source review of the canonical Test Mode finalizer migration, webhook Edge Function, checkout verification Edge Function, and reconciliation Edge Function. No tests executed and no live changes made.

## 1. The new lock protocol fixes one deadlock candidate, but preserves a payment-evidence coupling

The branch migration `20261129220000_site_test_payment_canonical_finalizer.sql` now probes the order's immutable owner/project association without locking it, then acquires:
1. the per-user advisory lock shared with account-deletion preparation;
2. the project-scoped Test payment advisory lock;
3. the Test order row lock;
4. publication, billing and project row locks, with a second publication/billing read after the project lock.

The checkout creator takes the same owner and project advisory locks before project/order row locks. This removes the previously identified checkout-retry-vs-finalizer inversion at the advisory-lock boundary, subject to real multi-session verification.

The webhook wrapper uses the same owner → project → order lock order. It checks that Auth exists, is not banned/suspended, and has no deletion-job row **before** inserting the webhook event ledger row. It then calls the entitlement finalizer in the same PostgreSQL transaction.

## 2. Confirmed failure mode: captured provider evidence is not persisted while deletion is pending

The current Test webhook Edge Function:
- verifies Razorpay's signature and parses the `order.paid` event;
- calls `complete_site_test_payment_from_webhook(...)`;
- returns HTTP 503 on any RPC error;
- acknowledges HTTP 200 only after the RPC confirms the website is already published.

The SQL webhook RPC rejects `account_unavailable` before inserting the webhook event whenever the Auth account is missing, banned/suspended, or has a durable account-deletion job.

The checkout verification Edge Function independently fetches the payment from Razorpay and confirms `status='captured'`, `captured=true`, exact order, amount and currency. It then calls the same entitlement finalizer, which also rejects a deletion-pending account before recording paid state.

The reconciliation Edge Function also verifies provider order/payment state and calls that same finalizer. On failure it returns a retryable `captured_publication_pending` response, but it does not persist a separate durable captured-evidence record in the database.

Consequences:
- A provider-captured payment may be independently verified by the Edge Function but not durably recorded in the Site Studio database when deletion has started.
- The webhook returns 503, so Razorpay retries; every retry reaches the same deletion barrier and fails before event insertion.
- The retained Test order still has the original non-paid status/provider references and cannot by itself prove which captured payment was verified.
- The account-deletion flow has RESTRICT FKs to the order and project. The account may remain blocked from Auth deletion while this captured-payment reconciliation is unresolved.
- The current implementation therefore does not yet satisfy the documented invariant: provider evidence acknowledgement must remain durable and idempotent even when entitlement fulfillment is withheld.

This is not evidence that a live payment was lost. It is a confirmed source-level gap in how a future captured payment would be recorded during account deletion. Test Mode is not proof of live money movement; the same architectural issue must nevertheless be addressed before relying on the workflow.

## 3. Required correction (design first; no patch applied)

Split the operation into two independent, idempotent database transitions:

### A. Provider evidence ingestion
- Accept only server-verified evidence (webhook signature plus canonical provider verification, or an equivalent trusted server reconciliation).
- Persist provider event identity, payment ID, order ID, exact amount/currency, event time, payload hash, verification source, and verification timestamp.
- Enforce unique provider event/payment identities and collision checks.
- Permit durable evidence ingestion for an account with a deletion job; do not grant workspace, publication or billing access.
- Return HTTP 2xx only after evidence and replay/idempotency state are committed.
- Keep invalid signatures, mismatched amount/currency/order, and unverified payment states out of the trusted evidence ledger.

### B. Entitlement fulfillment
- Run separately and idempotently after evidence is durable.
- Acquire owner → project locks and re-check Auth, suspension, deletion-job and schema/publication readiness.
- If deletion or readiness blocks fulfillment, record a durable withheld/pending/manual-review state and do not grant billing or publication.
- If the account is later restored through an approved recovery process, fulfillment can be retried without another customer charge.
- Preserve immutable payment evidence and never delete or rewrite it merely to make account deletion succeed.

The event ledger should distinguish provider receipt/verification from fulfillment status. A webhook should not call a function that rolls back evidence insertion merely because fulfillment is currently ineligible.

## 4. Tests required before considering this fixed

1. Valid captured webhook for an active account: evidence commits, then fulfillment commits once.
2. Valid captured webhook with deletion job present: evidence commits and is acknowledged; fulfillment remains withheld.
3. Duplicate event with same payload: delivery count increments; no duplicate evidence or entitlement.
4. Same event ID with different payload/payment/order: collision rejected and audited.
5. Checkout verification finds a captured payment while deletion starts: evidence commit survives; fulfillment is withheld.
6. Reconciliation finds a captured payment after Auth deletion: it attaches evidence to the retained subject/order without recreating an Auth identity or project.
7. Retry after a temporary database failure: no duplicate charge and deterministic evidence/fulfillment state.
8. Concurrent deletion, webhook ingestion, checkout verification and fulfillment across independent PostgreSQL sessions: no deadlocks, no lost evidence, no entitlement after deletion barrier.
9. Account deletion with pending/provider-unknown/verified-paid records: no FK cascade or evidence loss; final Auth deletion succeeds only after an approved retained-subject transfer.

## 5. Status

- Source-level finding only; no migration or Edge Function patch created.
- The branch's shared advisory-lock protocol is an improvement, but real two-session PostgreSQL tests remain outstanding.
- The existing webhook currently couples event persistence and fulfillment in one transaction.
- No Testing001/Production schema, Auth, Storage or Edge Function changes occurred.
- PR #2 remains draft/open/unmerged.
- No Render or Vercel deployment was triggered.

## 6. Live-state correction — 30 Nov 2026 (supersedes the earlier status above)

The preceding sections document the earlier source-level gap. A later implementation and Testing001 rollout changed that state. The earlier statements that the live webhook still couples evidence and fulfillment, and that no Testing001 Edge Function/schema changes had occurred, are no longer current.

Read-only verification against Testing001 (vctyqqzedytovfsayqae) found:

- Migration ledger contains version 20261130094142, name split_test_payment_webhook_evidence_and_fulfillment.
- Both public.record_site_test_payment_webhook_evidence and public.fulfill_site_test_payment_webhook_evidence exist as SECURITY DEFINER functions with an empty search path.
- The live function bodies now match the corresponding function bodies in repository migration proposal 20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql. The applied ledger version differs from the repository proposal filename/version, so this establishes effect/body parity for these RPCs, not byte-for-byte provenance of the originally applied migration.
- EXECUTE is granted to service_role only. authenticated, anon, and PUBLIC have no EXECUTE privilege on either RPC.
- Active Testing001 Edge Functions: razorpay-test-order-webhook v8, verify-site-test-payment v13, and reconcile-site-test-payment-order v11. Their deployed entrypoint sources were compared with the branch. The webhook, checkout verifier and reconciliation entrypoints now match the branch exactly after commit ac2618a8f0de2e703e8b8a1b3c78d8c7aad62f21; the shared canonical payment-evidence hash helper was also synchronized.
- The evidence migration proposal was corrected in commit 4b9affc8a5bb341c5b0fa38b07aa5255499b99f4 so payload-hash equality is enforced for webhook retries, while provider-API evidence uses the canonical immutable payment identity hash. This matches the live RPC's idempotency behavior and avoids collisions caused only by mutable Razorpay metadata.

### Historical paid orders

The two existing paid/verified Test orders were created and checkout-verified on 28 Nov, before the evidence-first migration was recorded on 30 Nov. Their current rows still have webhook_status='not_received' and zero evidence events. The historical verifier POSTs returned HTTP 200, but that alone is not a provider evidence ledger record. The current connected Razorpay API did not return either historical order/payment ID, and no signed order.paid webhook POST has been observed. Do not synthesize or backfill provider evidence.

### Remaining activation blocker

The webhook endpoint is active and accepts POST only. Its last observed request was a GET that correctly returned 405; no successful signed POST is recorded. The Supabase Edge Function secrets and Razorpay webhook dashboard configuration remain unverified because the available connection cannot read or set Edge Function secrets. The webhook must be configured against the same existing Razorpay Test Mode account and subscribe to order.paid. No request is being made to connect a different account or expose secrets in chat.

### Current repository/release state

- PR #2 remains draft/open/unmerged.
- Latest source commits: ac2618a8f0de2e703e8b8a1b3c78d8c7aad62f21 (deployed-source alignment and canonical hash test) and 4b9affc8a5bb341c5b0fa38b07aa5255499b99f4 (migration/test parity correction).
- Manual validation workflow run #27 passed on the prior commit 53519f967f547832458e5a388622edab9045b298. The two newer commits have not yet been run through that workflow; do not call them CI-green.
- Render's static site remains live on 53519f967f547832458e5a388622edab9045b298. The new commits contain no frontend asset change; no redundant static-site redeploy was triggered.
- No new migration or Edge Function deployment was performed during this follow-up. No payment was created and no evidence row was fabricated.

## 7. Test-order Edge Function deployment — 1 Dec 2026

A final source parity check found that Testing001's create-site-test-payment-order v12 lacked the account_unavailable response mapping already present in the repository and frontend contract. The branch version was deployed to Testing001 only as Edge Function v13.

- Function: create-site-test-payment-order
- Project: Testing001 (vctyqqzedytovfsayqae)
- Active version: 13
- verify_jwt: true (preserved)
- Entrypoint source: exact match with branch supabase/functions/create-site-test-payment-order/index.ts
- Shared dependencies uploaded: request-body.ts, site-publishing-plans.js, razorpay-provider-core.js, and site-publishing-cors.js.
- No migration, payment creation, or Primary project change was performed.
- The first deployment packaging attempt failed because the entrypoint path omitted the source/ prefix; no deployment resulted from that attempt. The corrected package deployed successfully and was then read back to verify version, source equality, and JWT setting.
- CI workflow run #29 passed on commit 4b9affc8a5bb341c5b0fa38b07aa5255499b99f4. It covers the code changes through that commit, including canonical payment-evidence hashing and the corrected migration/test contract. The subsequent commits are documentation-only.
- An authenticated end-to-end order-creation request was not executed because no user JWT is available in this connection. Deployment success and source parity are verified; live provider checkout is not claimed.
