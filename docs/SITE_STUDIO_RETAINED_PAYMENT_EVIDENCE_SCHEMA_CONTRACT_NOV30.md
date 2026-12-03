# Site Studio retained payment evidence schema contract — Nov 30

Target: Testing001 (`vctyqqzedytovfsayqae`).
Source: live catalog metadata only (columns, nullability, defaults, CHECK/UNIQUE/FK constraints).
No data rows or personal identifiers copied into this document. No live changes made.

## 1. Evidence that must survive deletion

The following are not interchangeable and must retain their semantics:

### One-time trial claim
`private.site_account_trial_claims`
- Owner UUID is the primary key (one claim per owner).
- Claimed project UUID and owner UUID are both NOT NULL.
- Claimed timestamp and trial-end timestamp are NOT NULL.
- CHECK enforces exactly 24 hours between claim and end.
- Both owner and project FKs are `ON DELETE RESTRICT`.

Retention requirement: preserve the fact that this account-subject has consumed its one-time trial and the original claimed project/time window. Do not allow re-registration to obtain another trial if the product policy defines continuity by the original subject.

### Publishing orders
`private.site_publishing_orders`
- Retains project and owner UUID, plan, exact amount, INR currency, duration, receipt, provider order/payment references, state, provider order timestamp, paid timestamp, client request ID and provider-request-started timestamp.
- Plan/amount/duration must remain one of the exact supported combinations: 1 month/₹300, 3 months/₹700, 6 months/₹1,200.
- Status values include pending, requesting, provider_unknown, created, paid and failed.
- Check constraint requires provider references and paid timestamp to match state exactly.
- Provider order ID, provider payment ID and receipt are independently unique.
- Owner and project FKs are RESTRICT.

Retention requirement: preserve provider evidence, idempotency identity, state transitions and the original commercial terms. A `provider_unknown` order must not be converted to failed merely to enable deletion.

### Test payment orders
`private.site_test_payment_orders`
- Retains project/owner IDs, client request ID, plan, amount, INR, duration, receipt, provider order/payment IDs, status, verification status, webhook status, duplicate count and relevant checkout/webhook/paid timestamps.
- Unique idempotency key is owner + project + client request ID.
- Provider order ID, payment ID and receipt are independently unique.
- Checks couple plan/amount/duration and status/provider refs.
- A paid row requires provider payment ID, paid timestamp and `verification_status='verified'`.
- A non-paid row requires paid timestamp NULL.
- Owner/project FKs are RESTRICT.

Retention requirement: preserve paid-vs-unpaid distinction, verified-vs-unverified distinction, provider references and idempotency. Test-lane data is not automatically proof of live money movement, but it remains operational audit evidence and must not be silently erased.

### Test webhook events
`private.site_test_payment_webhook_events`
- Provider event ID is the primary key.
- Retains order ID, provider payment ID, payload SHA-256, event creation time, delivery count, processing status, duplicate event reference and receive/process timestamps.
- Payload hash must be lowercase 64-character SHA-256; delivery count positive; status received/processed/failed.
- Order FK is RESTRICT.

Retention requirement: preserve replay detection, duplicate accounting, payload integrity and the link to the relevant retained order evidence.

### Billing agreements
`private.site_billing_agreements`
- Retains project/owner, agreement version/hash, pricing version, exact amount/currency, tax treatment, representative role/confirmation, accepted/created timestamps.
- Hash must be SHA-256; amount fixed at 30000 minor INR units; representative confirmation true; role fixed to adult authorized business representative; tax treatment inclusive/exclusive.
- Unique project/owner/version/hash; project FK RESTRICT.
- Table has an immutable update/delete trigger (verified in prior live audit).

Retention requirement: preserve the accepted terms and evidence of confirmation without exposing old account content or retaining unnecessary direct personal identifiers.

## 2. Test fixture pointer

`private.site_test_payment_lane_settings` is a singleton row. It stores nullable `fixture_owner_user_id` and `fixture_project_id`; a CHECK requires both to be NULL or both non-NULL. Both FKs are RESTRICT.

Deletion must detach the fixture pair atomically under a lock shared with fixture selection/order creation, then ensure the lane remains in the intended safe state. Do not delete or rewrite the global singleton row to remove a user pointer.

## 3. Candidate retained-subject shape (not a migration)

A future retained audit subject could be a random UUID with:
- creation/deletion timestamps;
- a minimal deletion reason/state;
- retention policy/version and expiry date;
- a stable non-reversible pseudonymous identifier only if continuity requirements need it;
- no email, display name, phone, JWT subject or public profile fields by default.

Retained evidence tables should point to this subject and preserve immutable business/provider evidence. They should not reference live `auth.users` or `site_projects` rows if those rows must be deleted. A separate encrypted/restricted mapping from old IDs to the tombstone should exist only if required for legal/accounting reconciliation; it remains personal data and needs a separate retention/access decision.

Do not make the existing order rows owner/project columns nullable until all RPCs, indexes, unique idempotency behavior, provider reconciliation, webhook paths, admin tools, exports and audit use have been redesigned. Existing CHECK constraints and unique keys depend on these fields.

## 4. Migration safety conditions

Before any live schema change:
1. Determine exact retention periods and minimum necessary fields with product/legal owner; do not guess.
2. Build an isolated fixture from the exact live definitions and FKs.
3. Backfill tombstone subjects transactionally and verify row counts, provider IDs, payload hashes, amounts, currencies, statuses, timestamps, trial claim uniqueness and agreement hashes.
4. Test paid and pending orders separately; preserve unresolved provider states for reconciliation.
5. Make tombstone/evidence rows immutable except for explicit, audited retention transitions.
6. Ensure all owner-facing reads and mutations exclude deleted subjects, including stale JWT requests.
7. Keep webhook receipt and immutable evidence durable even when fulfillment is withheld.
8. Detach Test fixture references safely.
9. Run full migration replay, ACL/RLS tests, Edge Function tests and two-session PostgreSQL concurrency tests.
10. Require separate approval before Testing001 migration, Edge Function rollout, readiness activation or hosting deployment.

This document records the observed schema contract, not a decision that the proposed tombstone model is already approved or legally sufficient.
