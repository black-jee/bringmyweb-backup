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
