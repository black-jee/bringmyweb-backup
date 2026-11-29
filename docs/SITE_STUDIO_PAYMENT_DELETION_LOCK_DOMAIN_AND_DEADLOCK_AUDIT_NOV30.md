# Site Studio deletion/payment lock-domain and deadlock audit — Nov 30

Target: Testing001 Supabase project `vctyqqzedytovfsayqae`.
Evidence: live PostgreSQL function definitions and lock-statement inventory.
No writes, migration applications, test executions, or deployments occurred.

## 1. The owner-write barrier and account deletion use the same lock key

Live `private.is_active_account_for_write()`:
- Requires `auth.uid()`.
- Acquires `pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0))`.
- Then evaluates `private.is_active_account()`.

Live `public.prepare_account_deletion(uuid)` acquires:
`pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0))`.

Live `public.prepare_site_asset_deletion(uuid)` also acquires the per-user advisory transaction lock (catalog inspection confirms the advisory call; exact expression should remain part of the implementation test).

This means the main owner-authenticated Site Studio mutation wrappers serialize behind deletion preparation, provided they reach an internal routine that calls `is_active_account_for_write()`. The live internal draft create/save, publish, unpublish and privacy-config routines do so.

The advisory lock is transaction-scoped. It is not a durable "deletion in progress" state by itself; the deletion-job row and active-account check provide the durable barrier after preparation commits.

## 2. Provider finalizers are outside that owner-write lock domain

Live function source inspection confirms:
- `public.complete_site_publishing_order(...)` locks its order row, then writes the paid order and billing entitlement.
- `public.complete_site_test_payment_order(...)` locks the Test order, then project/billing/draft rows and writes the paid order, billing entitlement and (for a previously unpublished project) publication/project status.
- Both webhook-specific finalizer wrappers lock event/order rows and invoke finalization in the same transaction.
- These finalizer functions do not call `private.is_active_account_for_write()`, do not acquire the per-user advisory lock, and do not check `private.account_deletion_jobs`.

This is intentional in one respect: a provider webhook must not be discarded merely because the owner is deleting an account. But the current single transaction couples payment evidence acknowledgement and entitlement fulfillment. A finalizer can therefore race deletion and activate billing/publication after the deletion barrier has begun.

Required architecture: separate durable provider payment evidence/event acknowledgement from entitlement fulfillment. Evidence ingestion must remain available and idempotent; fulfillment must check account/deletion/readiness state and be safely retryable or terminally withheld. Do not simply add a readiness/deletion exception that rolls back captured-payment evidence and causes endless provider retries.

## 3. Concrete lock-order inversion candidate in Test checkout

Live lock statements show:

Test order creation (`create_site_test_payment_order`):
1. Acquire owner advisory lock through `is_active_account_for_write()`.
2. Lock the project row `FOR UPDATE`.
3. Lock billing row if present.
4. Lock draft row `FOR SHARE`.
5. Lock matching/existing Test order row `FOR UPDATE`.
6. Insert new order if none exists.

Test payment finalization (`complete_site_test_payment_order`):
1. Lock the Test order row `FOR UPDATE`.
2. Lock project and billing rows (the function contains project/billing `FOR UPDATE` reads).
3. Lock draft row `FOR UPDATE`.
4. Write billing, version/publication/project state and order status.

For an existing Test order on an unpublished project, the following cycle is possible in principle:
- Session A starts an idempotent checkout retry, acquires the project lock, then waits for the existing order row.
- Session B finalizes the same order, acquires the order lock, then waits for the project row before it can complete publication.
- A waits for B's order lock while B waits for A's project lock.

This is a catalog-derived deadlock candidate, not a reproduced deadlock. It must be tested in real disposable PostgreSQL with two independent sessions and deterministic barriers. PGlite single-connection/static tests are not sufficient proof of absence of deadlocks.

A safer global lock hierarchy must be selected and applied consistently. Candidate hierarchy to evaluate (not approved): owner/deletion advisory lock → project → billing → order → draft/publication, with provider evidence ingestion using a separate minimal event/evidence transaction that does not hold an order lock while waiting for owner/project locks. Validate all webhook, checkout retry, reconcile, publish trigger and deletion paths before choosing.

## 4. Other lock observations

- Publishing order creation takes project `FOR UPDATE` before its existing order `FOR UPDATE`.
- Publishing payment finalization locks the publishing order first and writes billing; it does not show the same project row lock in the inspected definition. Still check unique-key/upsert waits and first-publication trigger interactions.
- The Test webhook wrapper locks webhook event/order records before invoking the Test finalizer; the exact event/order ordering must be included in the concurrency matrix.
- The first-publication trigger locks billing and trial-claim rows and can insert billing. It must be tested against both Test and publishing payment finalizers.
- `private.claim_site_account_trial` reads/locks an existing claim before calling `is_active_account_for_write()`; the existing-claim idempotent return therefore does not independently acquire the owner advisory lock. The normal publish wrapper acquires the owner lock earlier, but direct execution permissions/callability of this private routine should be checked and the invariant should be enforced at the mutation boundary, not assumed from one caller.

## 5. Deletion workflow implications

Account deletion obtains the owner advisory lock before preparing its durable job and relational organiser cleanup. That serializes with owner write paths that call `is_active_account_for_write()`.

It does not serialize with provider finalizers. In addition, RESTRICT foreign keys on Test payment orders, publishing orders and trial claims currently prevent deleting the Auth/project rows while those retained rows still point at them.

Do not:
- change the financial/trial FKs to CASCADE;
- delete pending/paid order rows to make deletion succeed;
- block webhook evidence acknowledgement behind the deletion/readiness gate;
- mark deletion successful while Auth/project deletion is blocked;
- release the deletion-job barrier while Storage manifests remain incomplete.

## 6. Required real-Postgres concurrency suite

Use two or three independent connections, explicit barriers, lock timeout and deadlock detection. Capture SQLSTATE 40P01/55P03 and transaction outcomes. Cover:
1. Test checkout idempotent retry vs Test payment finalizer on same unpublished project/order.
2. Test webhook event processing vs Test checkout retry.
3. Publishing checkout retry vs publishing webhook finalizer.
4. Account deletion preparation vs Test and publishing finalizers.
5. Account deletion vs checkout order creation.
6. Account deletion vs trial claim and first publication.
7. Test finalizer vs first-publication trigger.
8. Duplicate webhook delivery vs finalizer/reconciliation.
9. Test fixture owner/project detach vs order creation.
10. Partial Storage deletion retry vs a previously issued signed upload URL.

Assert no deadlock/lost evidence/duplicate entitlement, no post-deletion owner mutation, no orphan public publication, no second trial, and deterministic retry behavior.

## 7. Next implementation order

1. Specify immutable provider-event/payment-evidence rows and independent fulfillment state machine.
2. Specify deletion tombstone/retained-audit subject and how RESTRICT references are moved without erasing evidence.
3. Choose and document one global lock hierarchy.
4. Add disposable PostgreSQL fixtures reproducing actual constraints, triggers, functions and role grants.
5. Add two-session concurrency tests before migration code.
6. Run full migration replay and function/ACL tests.
7. Only then request approval for a Testing001 migration and separately for Edge Function deployment. Production readiness activation and Vercel/Render deployment remain separately gated.

PR #2 remains draft/open/unmerged. No live database, Storage, Auth, Edge Function, Vercel, or Render state was changed.
