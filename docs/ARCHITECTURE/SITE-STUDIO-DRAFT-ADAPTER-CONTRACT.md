# Site Studio Draft Adapter Contract

**Status:** client boundary and Supabase RPC transport adapter implemented; server RPCs remain proposed and unimplemented.
**Isolation:** no legacy template code, Production database, Testing001 database, or deployed service is part of this contract.

## 1. Responsibilities

The site-studio client owns package-aware document validation and detached snapshots. A host-supplied adapter owns transport only. The server remains authoritative for authentication, active-account checks, event edit authorization, package-release allowlisting, document validation, serialized-size limits, atomic revision comparison and durable writes.

The adapter must not expose direct client INSERT/UPDATE/DELETE access to `site_drafts`. Draft writes use the reviewed `public.save_site_draft(uuid, bigint, text, text, integer, jsonb)` RPC contract.

## 2. Identity mapping

| Client boundary | Database contract |
|---|---|
| `draftId` | `event_id` (UUID); never a client-generated independent draft identity |
| `revision` | Expected current revision; use 0 only for the first save when no marker exists |
| `packageId` | Manifest `packageId` |
| `packageVersion` | Manifest `packageVersion` |
| `schemaVersion` | Manifest `documentSchemaVersion` |
| `document` | Canonical declarative document JSON |

The service obtains package identity from the selected manifest and includes it in every save adapter call. A load response must include the exact package identity. A package mismatch is a hard error; do not silently migrate, substitute another package or fall back to legacy templates.

## 3. Adapter methods

`loadDraft(draftId)` returns null or:

```js
{
  draftId,
  revision,       // positive integer
  packageId,
  packageVersion,
  schemaVersion,
  document
}
```

`saveDraft({ draftId, revision, packageId, packageVersion, schemaVersion, document })` returns:

```js
{
  draftId,
  revision,       // exactly expected revision + 1
  packageId,
  packageVersion,
  schemaVersion,
  document        // optional server-normalized canonical document
}
```

The adapter maps save fields to the six RPC arguments in the exact order defined by the database contract. It must return the newly committed revision, not echo the expected revision. The RPC must compare and increment revision atomically under the event/draft lock. No client-side retry is allowed.

## 4. Conflict and error behavior

A stale save must preserve SQLSTATE `40001` and exact message `site_draft_revision_conflict`. The adapter must propagate this outcome without retrying or overwriting. The client may use `isDraftRevisionConflict(error)` to present a reload-and-resolve message.

Authorization failures, inactive-account outcomes, package-release mismatches, validation errors, size limits, network failures and unknown server errors must also propagate; they must never be converted into success or an empty draft.

## 5. Validation and trust boundary

- The client calls `prepareDraftDocument` before adapter save and after adapter load/save responses.
- This validation improves feedback and rejects malformed JSON-like values; it is not a security boundary.
- The server independently validates against the immutable trusted package release in `site_package_releases`.
- The server derives actor identity from the authenticated session; no actor/user ID is accepted from the client payload.
- The service returns a detached document snapshot and never mutates the editor's current state.
- A returned server-normalized document must pass the same package validation before being exposed to the editor.

## 6. Explicit non-goals

The Supabase transport adapter is implemented in `src/site-studio/drafts/supabase-draft-adapter.js` with mocked RPC contract tests. It is not runtime-ready until the proposed load RPC and the frozen save RPC are implemented and security-reviewed. This contract does not implement a database migration, RPC, RLS policy, authentication flow, editor Save/Load controls, autosave, publish behavior, or deployment. Those require separate implementation and review. No Production or Testing001 action is authorized by this document.


## 7. Security review addendum — required before adapter implementation

The following points are mandatory acceptance criteria. They close gaps in the interface specification; they do not authorize database work.

### 7.1 Load authorization and missing-record semantics

The write RPC is named, but this contract does not yet define a server-side load operation. A concrete adapter must use only the narrowly authorized read path approved by the database contract: either the specified authenticated RLS SELECT policy or a dedicated authenticated load RPC. If a load RPC is selected, define and review it before implementation. A browser query must never bypass RLS or broaden table grants. The load path must have these properties:

- Derive the actor exclusively from the verified session; never accept a caller-supplied user/owner ID.
- Verify the account is active and the actor has the approved read permission for the requested event (`private.can_access_event(event_id)` under the frozen database contract). The save path separately requires current edit permission (`private.can_edit_event(event_id)`). Do not silently strengthen or weaken these established permission meanings.
- Verify event existence and ownership/role using the platform's authoritative event authorization rules.
- Return at most the one draft belonging to that event.
- Distinguish an authorized event with no draft from an unauthorized or inaccessible event. Only the former may produce the adapter's `null` result. Do not translate permission failures, missing/inaccessible events, expired sessions, or server errors into `null`.
- Do not expose participant registrations, payment evidence, private organizer fields, or unrelated event data in the response.

If a dedicated load RPC is used, its exact name, arguments, result envelope, and SQLSTATE/error mapping remain **unapproved design items** and must be specified before coding. If the RLS SELECT path is used instead, specify how the adapter distinguishes an authorized event with no draft from an inaccessible event without exposing event or draft data.

### 7.2 Write authorization and atomicity

The save RPC must independently:

1. Derive the actor from `auth.uid()` (or the platform's verified server identity) and reject unauthenticated requests.
2. Reject suspended/inactive accounts before any write.
3. Verify the actor can edit the exact `event_id` at the time of the write; do not rely on a prior client-side check.
4. Lock the authoritative event row before reading or changing the draft revision, and use a consistent lock order for all code paths.
5. Enforce first-save semantics (`expected revision = 0`) and existing-draft compare-and-swap semantics in one transaction. Concurrent first saves must not create duplicate draft rows; concurrent updates must not both succeed against the same revision.
6. Verify package ID, package version, and schema version against an immutable, trusted, server-side package release record. Never trust client metadata as proof that a package is approved.
7. Validate document shape and serialized byte size on the server before persistence.
8. Write only the draft record. It must not mutate the event publication state, registrations, payments, payment evidence, or legacy template records.
9. Return the committed revision and canonical persisted document only after the transaction succeeds.

The implementation must not use a read-then-write sequence without a transaction and row-level serialization. A stale revision must abort the entire transaction with the exact conflict contract already specified.

### 7.3 Error mapping — aligned to the frozen database contract

Use the stable SQLSTATE/message pairs already defined in `SITE-VERSIONING-DATABASE-CONTRACT.md`:

| Condition | SQLSTATE | Exact message | Adapter behavior |
|---|---|---|---|
| Stale expected draft revision | `40001` | `site_draft_revision_conflict` | Preserve as revision conflict; never retry automatically |
| Actor cannot access/edit the event, including unauthenticated or inactive session where the server deliberately fails closed | `42501` | `site_operation_not_authorized` | Reject; do not convert to null |
| Invalid document, package/schema mismatch, or server validation failure | `22023` | `site_document_invalid` | Reject; return safe field-level validation only if explicitly provided |
| Unknown SQL/network/server failure | Original error or transport failure | No synthetic success code | Reject and preserve diagnostic metadata without private payloads |

Do not invent separate SQLSTATE/message pairs for unauthenticated, inactive, missing event, unsupported release, or oversized document unless the database contract is formally amended first. The current contract intentionally groups authorization failure under `42501/site_operation_not_authorized` and document/package validation under `22023/site_document_invalid`. An inaccessible or missing event must fail closed and must not be distinguishable to an unauthorized caller.

For load, `null` is reserved for a positively established, authorized event that has no `site_drafts` marker. The current database contract allows active users with `private.can_access_event(event_id)` to SELECT draft rows, but a zero-row draft query alone cannot prove that the event exists and is accessible. Before implementing the adapter, specify the approved event-access existence check using the platform's existing authorized read path. If that cannot be established without broadening grants or disclosing event existence, the load contract must be revised to use a narrow authenticated RPC. No browser-side interpretation of an empty query result may silently turn a forbidden/missing event into a new-draft state.

### 7.4 Transport and browser boundary

- The browser adapter may send only the event UUID, expected revision, package identity, and document required by the RPC.
- Never send actor IDs, organizer IDs, role flags, authorization booleans, or trusted package approval claims.
- Use the authenticated Supabase client/session transport; do not place service-role keys or privileged credentials in Vite variables or browser bundles.
- Do not add direct table write grants or broad draft-table read policies as a shortcut.
- Apply request-size limits before expensive parsing where the transport permits, and enforce the authoritative serialized-size limit inside the server transaction.
- Do not log document bodies, authentication tokens, payment evidence, or other private payloads.

### 7.5 Required tests and review gates

A concrete implementation is not ready until automated tests demonstrate:

- unauthenticated, inactive, non-owner, and unauthorized-role requests are rejected on both load and save;
- authorized no-draft returns `null`, while forbidden/missing event and backend failures do not;
- concurrent first saves yield exactly one valid initial draft;
- concurrent saves using the same expected revision yield exactly one success and one revision conflict;
- stale saves never change the stored document or revision;
- unapproved package releases, package/schema mismatches, malformed documents, and oversized payloads are rejected server-side;
- returned records contain no registrations, payment evidence, or unrelated organizer data;
- failures do not partially mutate event, publication, registration, payment, or legacy data.

Tests must use an isolated disposable test environment or mocked transaction boundary. They must not target Production or the shared Testing001 project.

### 7.6 Current review disposition

**Status: NOT READY for concrete adapter coding.** The client boundary is useful, but the load authorization contract and stable server error taxonomy are not yet specified, and the atomicity requirements need a separately reviewed server implementation design. Next permitted work is design/specification and source-level tests only. Database migrations, RPC creation, RLS/grant changes, editor integration, and deployment remain separate approval gates.


## 8. Proposed authenticated load RPC — exact client contract

**Status: proposed source/API contract only; not implemented in SQL and not approved for migration.** The current RLS draft-table SELECT query cannot distinguish an authorized event with no draft from an inaccessible/missing event. The adapter therefore must not use a bare `site_drafts` SELECT as its load operation.

Propose `public.load_site_draft(uuid)` with argument `p_event_id uuid`, returning `TABLE(event_id uuid, revision bigint, package_id text, package_version text, schema_version integer, document jsonb)`. It is an authenticated-only, `SECURITY DEFINER` read routine with `SET search_path = ''`, fully-qualified object references, and explicit `EXECUTE` grants to `authenticated` only (revoke from `PUBLIC` and `anon`). It performs no writes.

Required server behavior:
1. Derive actor only from `auth.uid()`; reject null actor with `42501/site_operation_not_authorized`.
2. Reject inactive accounts using the existing active-account helper appropriate to authenticated SQL execution.
3. Establish event existence and approved read permission using the existing `private.can_access_event(p_event_id)` authorization boundary. Missing and inaccessible events return the same `42501/site_operation_not_authorized` outcome.
4. Only after authorization, query the one `site_drafts` row for that event. Return exactly one row when present, or zero rows when the event is positively established as accessible but has no draft.
5. Return only the six declared fields; never join or expose registrations, payment evidence, private organizer fields or unrelated events.

Client mapping:
- RPC error: throw the original error unchanged. In particular, never map `42501` or transport errors to `null`.
- `data` is an array of zero or one row. Zero rows means authorized event with no draft and maps to `null`; one row maps `event_id` to `draftId` and snake_case fields to the service envelope. More than one row or malformed fields is a protocol error and must reject.
- Save continues to use `public.save_site_draft(uuid, bigint, text, text, integer, jsonb)` and preserve its error unchanged. Its scalar committed revision is wrapped with the input event/package identity and submitted canonical document; the service independently validates the returned document.
- No automatic retry.

This proposal closes the client contract ambiguity but does not prove the helper signatures, SQL implementation, grants, or behavior. Before any migration, reconcile the helper signature against canonical migration source and author disposable-local SQL/pgTAP tests for authorized-empty, unauthorized, missing, inactive, and single-row cases. No shared Testing001 or Production database operation is authorized.
