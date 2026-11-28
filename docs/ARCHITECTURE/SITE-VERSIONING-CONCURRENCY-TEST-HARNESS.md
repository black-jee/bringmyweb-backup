# Site Versioning — Two-Connection Concurrency Harness

**Status:** test-harness design; not an executable harness.
**Execution target:** disposable local Supabase only, with the full canonical migration chain plus the new site-versioning migration.
**Forbidden targets:** Testing001 and Production.

## 1. Why this is separate from pgTAP

Sequential pgTAP assertions cannot prove transaction races. Each race below requires two independent PostgreSQL connections, separate transactions and a controlled overlap. The regular schema/behavior pgTAP suite remains responsible for constraints, authorization, RLS and deterministic single-session outcomes. This harness verifies lock ordering, optimistic concurrency and atomicity under overlapping transactions.

The harness must use synthetic fixture actors/events/package manifests/assets only. It must never query or mutate real participant or payment-evidence records.

## 2. Harness interface

The eventual runner should:
- connect only to an explicitly supplied disposable local database URL;
- reject URLs whose host/database identity does not match the configured local Supabase target;
- require a deliberate local-only confirmation flag;
- open two independent PostgreSQL connections for each race;
- use transaction-local JWT claims and SET LOCAL ROLE authenticated for authenticated client RPC tests;
- use service_role only for the trusted registration/asset RPC paths;
- coordinate phases with explicit barriers (not arbitrary sleeps as the correctness mechanism);
- record each connection's SQLSTATE, stable application error code, returned IDs/revisions and commit/rollback result;
- clean up only fixture IDs created by that run;
- exit nonzero unless every expected winner/loser and preservation assertion matches.

Do not use Testing001 or Production credentials in this runner. Do not add secrets to repository files or CI variables.

## 3. Required races

### A. Two saves against the same draft revision

Initial state: draft revision N exists.

1. Connection A begins a transaction and calls save_site_draft(event, N, ...).
2. A keeps the transaction open after the RPC returns, retaining the event/draft lock.
3. Connection B begins and calls save_site_draft(event, N, ...) on a separate connection.
4. Release A to commit.
5. B must resume after the lock, observe revision N+1 and fail with the frozen stale-revision conflict.
6. Assert exactly one document/revision update committed; revision is N+1, and the stored document is A's payload.
7. Assert B made no partial changes.

Expected: A commits; B returns the documented conflict; no lost update.

### B. Concurrent publish attempts against one expected revision

Initial state: draft revision N is valid and event has no publication pointer, or has a known prior pointer.

1. Connection A begins and calls publish_site_version(event, N, initial_publish/update, null).
2. Keep A's transaction open after the RPC returns.
3. Connection B begins and calls the same publish RPC with expected revision N.
4. Commit A; allow B to resume.
5. B must fail with the frozen stale-revision/publication conflict (exact precedence must be documented before implementation).
6. Assert one new version number only, one current pointer, and one audit entry for the successful operation.
7. Assert failed B attempt leaves no version, pointer mutation or audit row.

Expected: exactly one publish wins; no duplicate version number or split pointer/audit state.

### C. Registration racing with republish

Initial state: event is published at version V1. Prepare a changed draft for V2.

Run both orderings:

**Ordering 1 — registration obtains event lock first**
1. Connection A starts the trusted registration transaction and obtains the event lock while validating expected V1.
2. Connection B attempts to publish V2 and blocks on the same event lock.
3. A inserts a registration pinned to V1 and commits.
4. B publishes V2 and commits.
5. Assert registration.site_version_id = V1 and current publication pointer = V2.

**Ordering 2 — republish obtains event lock first**
1. Connection A starts republish and obtains event lock.
2. Connection B attempts registration with expected V1 and blocks.
3. A commits V2.
4. B resumes, observes pointer V2, rejects expected V1 with the stable retryable version conflict and inserts nothing.
5. Edge Function retry behavior is tested separately: it rereads current version and only retries after revalidating submitted fields against V2's schema.

Expected: no registration is silently validated against one version and pinned to another.

### D. Concurrent asset quota reservations

Initial state: organizer usage is one reservation below the byte/count limit. Two uploads each fit individually but cannot both fit.

1. Two independent service-role Edge Function test sessions request reservations for the same organizer/event scope.
2. Both invoke the reservation RPC with actor UUIDs derived from separate synthetic JWTs.
3. Force overlap while the organizer usage lock is held.
4. Assert exactly one reservation succeeds and the other receives the stable quota-exceeded result.
5. Assert reserved bytes/count match only the successful reservation.
6. Release/expire the winner and assert counters return to the baseline exactly once.

Expected: quotas cannot be exceeded by simultaneous uploads; retries are idempotent and cannot double-release counters.

## 4. Lock and isolation assertions

The implementation must use the documented lock order consistently:
- Draft save: event → draft.
- Publish/republish/rollback: event → draft → version rows.
- Registration: event → current publication/version read; it must not lock draft.
- Asset reservation/finalization: organizer usage row/advisory lock before changing reservation counters; never acquire event after usage lock if another path acquires event then usage.

The final asset lock order must be written down before migration implementation. If a workflow needs both event and usage locks, define one global order and test it to prevent deadlocks.

Use PostgreSQL's actual transaction semantics. Do not treat a client-side mutex, single connection, sequential test or mocked RPC as proof of database serialization.

## 5. Failure injection and atomicity

Where feasible in local fixtures, inject failures after:
- immutable version insert but before pointer update;
- pointer update but before event publication status update;
- audit insert;
- registration insert before transaction commit;
- asset object upload before finalize;
- Storage object deletion before quota release.

Assert the transaction or compensation protocol leaves:
- prior publication pointer unchanged after failed publish;
- no orphan immutable version or audit row after failed publication;
- no registration after failed version validation;
- no quota release while a Storage object still exists;
- no deletion of assets referenced by drafts, retained versions or registrations.

## 6. Stable result contract to freeze before implementation

The database/API contract must specify exact SQLSTATE and stable application error code for:
- stale draft revision;
- stale publication revision;
- expected published-version mismatch during registration;
- asset quota exceeded;
- expired/missing asset reservation;
- asset already referenced / deletion blocked.

The harness must assert both SQLSTATE and application error code. Do not match human-readable error text alone.

## 7. Acceptance

The concurrency harness is accepted only when:
- each race is reproducible across separate connections;
- the expected winner/loser is deterministic under explicit barriers;
- no duplicate version, pointer, registration or quota accounting occurs;
- all unrelated synthetic registration/evidence fixtures remain unchanged;
- all test fixtures are cleaned up;
- the complete pgTAP suite and this harness pass against disposable local Supabase.

**No executable harness, migration, RPC, Edge Function, bucket or database operation is created by this design document.**
