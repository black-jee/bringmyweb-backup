# Site Versioning — Isolated Behavior Test Plan

**Status:** fixture design and pre-migration security review; no migration or database changes.
**Target:** disposable local Supabase database only, after the site-versioning migration and RPC contracts are finalized.
**Never run this suite against Testing001 or Production.**

## 1. Purpose

The existing `supabase/tests/site_versioning_contract.test.sql` checks schema objects and grants after migration. This plan defines the next layer: synthetic multi-actor behavior tests that exercise RLS, RPC authorization, version lineage, rollback, registration pinning and preservation of existing participant/payment-evidence relationships.

The test suite must run in a transaction and roll back all fixture data. It must never select or mutate real participant rows.

## 2. Fixture actor matrix

Use a dedicated UUID namespace (prefix `61000000-0000-4000-8000-0000000000`) for auth users and a separate namespace (`62000000-0000-4000-8000-0000000000`) for organizer IDs. Do not reuse fixture IDs from other pgTAP files because test ordering and shared local databases must not create collisions.

| Actor | Synthetic role | Intended coverage |
|---|---|---|
| User 001 | Approved Organizer A owner | Own draft save, publish, republish, rollback |
| User 002 | Approved Organizer B owner | Cross-tenant denial |
| User 003 | Delegated editor for A's event | Draft edit allowed; publish denied; no participant/evidence access |
| User 004 | Delegated viewer for A's event | Read allowed where specified; draft save/publish denied |
| User 005 | Platform owner | Platform governance path and audit attribution |
| User 006 | Owner of an unapproved organizer | Save/publish/registration denied as specified |
| User 007 | Suspended account | Existing JWT loses access after account suspension |
| User 008 | Active unrelated user | Anonymous/unauthenticated and cross-tenant negative controls |

Seed `auth.users`, `public.profiles`, `public.organizers`, `public.events`, `public.organizer_event_access`, and a synthetic immutable `public.site_package_releases` fixture using the established synthetic-fixture pattern in `supabase/tests/registration_privacy.test.sql`. Add synthetic `site_assets`/`site_asset_usage` rows and a private `site-assets` Storage fixture bucket; never reuse real payment-evidence objects. Use only `approved`, `pending`/the confirmed unapproved status, and `suspended` organizer states after verifying the actual organizer status constraint. Create one event per organizer; delegated editor/viewer access applies only to Organizer A's event.

Use a transaction-local JWT identity and `SET LOCAL ROLE authenticated` for client actor tests. Use `service_role` only for trusted fixture setup or the registration RPC permission test; never use service_role to claim that an RLS policy works.

## 3. Fixture data and protected-data baseline

Create synthetic data only:

- One legacy event with no `site_drafts` row.
- One studio draft event for Organizer A.
- One separate studio event for Organizer B.
- One existing-style synthetic registration for A and one for B.
- One synthetic payment-evidence metadata row and one synthetic Storage object for A's registration.
- A second registration/evidence pair for B, to prove tenant isolation.
- No actual participant information, real file paths, secrets, or production identifiers.

Capture fixture-scoped row counts and IDs before each operation. At the end, assert that:
- Both pre-existing synthetic registrations still exist with the same event/organizer IDs.
- Both payment-evidence metadata rows still point to their original registration IDs.
- Both Storage object names remain unchanged.
- No operation on A's site can read, mutate or delete B's registration/evidence.
- No site document, version, publication metadata or audit record contains participant answers, evidence object paths or payment data.

The entire test file must end with `ROLLBACK`.

## 4. Required behavior test groups

### A. Draft authorization and optimistic concurrency

1. Owner A creates/saves a draft at expected revision 0; resulting revision is 1.
2. Editor 003 saves the same event's draft only if the final policy grants editor write capability.
3. Viewer 004 cannot save.
4. Owner B cannot read or save A's draft.
5. A stale expected revision is rejected and leaves document/revision unchanged.
6. Two sessions attempting the same expected revision cannot both commit. Use a dedicated concurrency harness (two database connections), not a sequential pgTAP assertion pretending to test a race.
7. Invalid document type, unsupported package/schema version, excessive serialized size, invalid registration schema and invalid asset reference are rejected.
8. A direct table DML attempt is denied and cannot bypass the save RPC's validation or authorization.
9. Asset reservation/finalization, quota contention, cross-event/organizer attachment, MIME spoofing, reservation expiry, deletion retries and immutable-version retention are tested. Public delivery serves only assets referenced by the current published version; draft-only and historical-only assets are not publicly served.

### B. Publish, republish, rollback and audit

1. Owner A publishes draft revision 1; immutable version 1 and the publication pointer commit together.
2. Editor 003 and viewer 004 cannot publish or change the publication pointer.
3. Owner B cannot publish A's draft.
4. Republish creates version 2 even when the event remains published.
5. Rollback to version 1 creates version 3 containing the selected historical public document; versions 1 and 2 remain unchanged.
6. Every publish/republish/rollback writes exactly the documented version audit event in the same transaction.
7. Injected audit failure or pointer-write failure leaves the prior pointer and version count unchanged.
8. A studio event with a marker but no valid publication pointer fails closed; a legacy event without a marker remains on the explicit legacy path.
9. A direct event status transition cannot publish a marked studio event without a matching publication row.

### C. Public and authenticated read boundaries

1. `anon` can read only the current version of a published studio event through `public.get_current_site_version(uuid)` and only fields intentionally designated public; direct SELECT on pointer/version tables is denied.
2. `anon` cannot read drafts or historical versions.
3. `anon` cannot read current version when the event is archived, closed, suspended, or otherwise not eligible for public display.
4. Authenticated event viewers can read permitted draft/history according to the final access policy.
5. A studio marker with a missing or inconsistent pointer never falls back to the legacy renderer/data path.
6. A legacy event without a marker remains valid and does not need a site publication row.

### D. Registration version pinning

1. A trusted registration insert with the current expected version stores that exact `site_version_id`.
2. A stale expected version returns the documented retryable conflict and inserts no registration.
3. The RPC rejects a version belonging to another event or organizer.
4. The RPC rejects a non-published/closed event, unapproved organizer, suspended owner account and malformed/oversized field values.
5. After a later publish or rollback, earlier registrations still reference their original immutable version.
6. Legacy registrations retain NULL `site_version_id`; no guessed backfill.
7. Registration insert and version resolution are bound to one event lock/current pointer check. The true race test requires two independent database connections.
8. Payment evidence upload/metadata compensation remains outside the version transaction and may affect only the registration/object created by that request.

### E. Data preservation

Record synthetic IDs and counts for events, registrations, payment_evidence, Storage objects and audit rows before each test group. Assert all unrelated records and FK relationships remain unchanged. Do not use delete-cascade fixtures. The intended version/event/registration FKs are restrictive.

## 5. Pre-implementation security blockers discovered during fixture review

These must be resolved before the behavior suite is written against assumed outcomes.

### Platform-owner assurance behavior — preserve existing tested semantics

The existing `supabase/tests/owner_mfa.test.sql` explicitly asserts that `private.is_platform_owner_aal2()` returns true for a platform-owner JWT carrying `aal1`, and also returns true for `aal2`. It is therefore not evidence that this helper enforces AAL2. The frozen database contract preserves the current behavior for this migration: both AAL1 and AAL2 owner JWTs satisfy the existing helper. Do not add an AAL2-denial assertion or silently change this authorization rule. If the product/security owner wants AAL2 to be mandatory, handle that as a separate approved security change with a helper update, full dependent-policy review and dedicated tests.

### Resolved design — RPC-only draft writes

The earlier direct-DML grant conflict is resolved in the architecture and schema contract: anon/authenticated receive no direct INSERT/UPDATE/DELETE privileges or write policies on `site_drafts`. The authenticated `public.save_site_draft(...)` entrypoint is SECURITY DEFINER with `search_path = ''`, fully qualified references, explicit actor/active-account/event-edit checks and complete server-side validation. The contract suite now asserts no direct client DML grants and the save RPC's definer/empty-search-path properties.

The behavior suite must still prove that owner/editor access works through the RPC, viewer/foreign owner access fails, direct table DML fails, and stale revision/package/schema/document validation cannot be bypassed. This is a design contract, not evidence that the RPC exists yet.

### Blocker 3 — Public policy tests must verify predicates, not policy names alone

The schema contract now requires anon to have no direct SELECT policy on site_publications/site_versions and requires a narrow `public.get_current_site_version(uuid)` SECURITY DEFINER read RPC. The behavior suite must invoke that RPC as anon and authenticated actors and verify it returns only the current published snapshot, including denial for archived events and no access to historical versions/drafts.

## 6. Test execution strategy

1. Complete and approve the column-level table contract for `site_drafts`, `site_versions`, and `site_publications`.
2. Freeze the exact `create_registration_for_published_site` argument and return contract together with the Edge Function.
3. Resolve the three security blockers above.
4. Author the synthetic pgTAP behavior suite using the actor matrix and fixture data in this document.
5. Implement the separate two-connection harness specified in `SITE-VERSIONING-CONCURRENCY-TEST-HARNESS.md`; cover stale saves, publish serialization, registration/republish orderings and quota contention.
6. Freeze the global event → organizer usage → asset metadata lock order for every workflow that touches both event and asset quota state.
7. Run the canonical migrations, pgTAP suites and concurrency harness only in a disposable local Supabase database.
8. Compare fixture-scoped protected-data baselines before/after; all tests must pass before any Testing001 rollout is proposed.

**Current state:** this document is a test plan, not executable test evidence. No site-versioning migration, RPC, Edge Function, Testing001 database change or Production change has been made.


## Database contract checkpoint

The exact proposed table/column/FK/RLS and RPC contract is now recorded in `docs/ARCHITECTURE/SITE-VERSIONING-DATABASE-CONTRACT.md`. Behavior tests must use that contract, including the proposed version-pinned registration RPC. The contract is not DDL and remains subject to final reconciliation with the canonical registration schema and the exact public-read interface. No migration or database operation has been performed.


## Package/document contract checkpoint

The declarative document and immutable package release rules are now specified in `docs/ARCHITECTURE/SITE-DOCUMENT-AND-PACKAGE-CONTRACT.md`. The database contract includes the trusted immutable `site_package_releases` catalogue and restrictive package/version/schema FKs from drafts and published versions. The schema suite is now `plan(45)` with 45 statically counted assertions; it has not been executed. The behavior fixture must seed only a synthetic released manifest and must test rejection of unregistered package releases and unsafe document content.


## Site asset fixture and public delivery cases

The disposable local fixture creates a private `site-assets` bucket with synthetic objects only. All paths and digests are synthetic. It must never copy or inspect real payment-evidence objects. Verify quota reservation under two concurrent uploads, reservation release after failed uploads, owner/event scoping, and immutable-version retention. The public delivery Edge Function is tested with a published current version, an unpublished draft, an archived event, an asset from another event, and an asset present only in historical versions. Only the current published version's referenced ready asset may be served.


## Two-connection harness checkpoint

The dedicated race specification is now in `docs/ARCHITECTURE/SITE-VERSIONING-CONCURRENCY-TEST-HARNESS.md`. It covers two simultaneous saves at one revision, competing publish attempts, both orderings of registration versus republish, and concurrent organizer asset-quota reservations. It requires separate PostgreSQL connections and explicit synchronization, not sequential pgTAP assertions or timing-only sleeps. The harness is a design document only; it has not been implemented or run.
