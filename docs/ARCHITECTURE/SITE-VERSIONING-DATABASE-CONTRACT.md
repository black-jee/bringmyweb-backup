# Site Versioning — Frozen Database Contract

**Status:** proposed schema/API contract for review; not SQL DDL or approval to apply a migration.
**Isolation:** executable tests must first run in a disposable local Supabase database. No Testing001 or Production operation is authorized.

## 1. Existing platform invariants

- public.events(id, organizer_id) already has a unique key on (id, organizer_id). Reuse it; do not add a duplicate.
- Preserve existing registrations.event_id and organizer_id, registration IDs, participant answers and payment-evidence links.
- Existing registration/payment-evidence/storage privacy policies remain the only participant/evidence access boundary. Template renderer, package runtime and editor receive no participant/evidence access.
- Existing publication triggers enforce the current owner/approved-organizer path. The new migration must update the trigger so a studio-marked event cannot transition to published without a valid site_publications row. Legacy events with no site_drafts marker retain the legacy path.
- Reuse private.can_access_event(uuid), private.can_edit_event(uuid), and private.is_active_account() without changing their meaning.
- IMPORTANT: private.is_platform_owner_aal2() does not currently prove AAL2 enforcement. supabase/tests/owner_mfa.test.sql explicitly asserts that it returns true for a platform-owner JWT with aal='aal1' and that the owner review RPC reaches event lookup under that session. Current tested behavior authorizes both AAL1 and AAL2. Do not add an AAL2-denial test or claim AAL2 enforcement without a separately approved change to the helper, its tests and dependent authorization paths.

## 2. public.site_drafts

One permanent studio marker and mutable draft per event.

| Column | Type | Null | Contract |
|---|---|---:|---|
| event_id | uuid | no | Primary key; one row per studio event |
| organizer_id | uuid | no | Must match owning event |
| package_id | text | no | Allowlisted package identifier |
| package_version | text | no | Immutable package release identifier |
| schema_version | integer | no | Positive supported document schema version |
| document | jsonb | no | JSON object only; bounded serialized size |
| revision | bigint | no | Positive optimistic-concurrency revision |
| created_at | timestamptz | no | Server-generated |
| updated_at | timestamptz | no | Server-generated |
| updated_by | uuid | no | Derived from auth.uid(), never caller-supplied |

Constraints: PK(event_id); FK(event_id, organizer_id) → public.events(id, organizer_id) ON DELETE RESTRICT; FK(package_id, package_version, schema_version) → public.site_package_releases(package_id, package_version, schema_version) ON DELETE RESTRICT; document object check; positive revision/schema checks; bounded package fields. The marker is permanent for the event lifecycle. No client DELETE or normal hard-delete route.

RLS: authenticated event-access users may SELECT only when active and private.can_access_event(event_id); anon has no SELECT. anon/authenticated have no INSERT/UPDATE/DELETE grants or write policies. All writes use public.save_site_draft.

## 3. public.site_package_releases

Trusted, immutable server-side allowlist for released package manifests. The authoring source remains a source-controlled manifest; the database row is the trust anchor used by save/publish validation.

| Column | Type | Null | Contract |
|---|---|---:|---|
| package_id | text | no | Stable package identifier |
| package_version | text | no | Immutable package release |
| schema_version | integer | no | Supported document schema version for this release |
| manifest_sha256 | text | no | Hash of canonical source-controlled manifest |
| manifest | jsonb | no | Declarative section/property/theme/asset/registration allowlists; no executable code |
| released_at | timestamptz | no | Server-generated release time |
| released_by | uuid | no | Trusted release actor |

Constraints: PK(package_id, package_version); UNIQUE(package_id, package_version, schema_version); CHECK schema_version > 0 and manifest is a JSON object. Rows are append-only; no anon/authenticated write access and no ordinary client read requirement. A trusted release migration or separately approved release routine inserts new releases. Never update a historical manifest. Site drafts and versions reference the exact package/version/schema tuple by composite FK with ON DELETE RESTRICT.

## 4. public.site_versions

Append-only immutable published snapshots.

| Column | Type | Null | Contract |
|---|---|---:|---|
| id | uuid | no | Database-generated primary key |
| event_id | uuid | no | Owning event |
| organizer_id | uuid | no | Must match owning event |
| version_number | bigint | no | Starts at 1; increments under event lock |
| package_id | text | no | Copied from validated draft |
| package_version | text | no | Copied from validated draft |
| schema_version | integer | no | Positive schema version |
| document | jsonb | no | Immutable public-safe snapshot |
| publication_reason | text | no | initial_publish, update or rollback |
| published_by | uuid | no | Authenticated owner/platform actor |
| published_at | timestamptz | no | Server-generated |

Constraints: PK(id); UNIQUE(event_id, version_number); UNIQUE(id, event_id, organizer_id); FK(event_id, organizer_id) → public.events(id, organizer_id) ON DELETE RESTRICT; FK(package_id, package_version, schema_version) → public.site_package_releases(package_id, package_version, schema_version) ON DELETE RESTRICT; positive version/schema, object document and reason allowlist checks.

RLS enabled. No API-role UPDATE/DELETE. No direct client writes. Only the private publishing routine inserts. Authenticated event-access users may read history. Anon cannot read this table directly; public rendering uses a narrow current-version read interface.

## 5. public.site_publications

Exactly one current published-version pointer per studio event.

| Column | Type | Null | Contract |
|---|---|---:|---|
| event_id | uuid | no | Primary key; one pointer per studio event |
| organizer_id | uuid | no | Must match owning event |
| version_id | uuid | no | Version for the same event and organizer |
| published_at | timestamptz | no | Server-generated pointer-switch time |
| published_by | uuid | no | Actor responsible for latest pointer switch |

Constraints: PK(event_id); FK(event_id, organizer_id) → public.events(id, organizer_id) ON DELETE RESTRICT; FK(version_id, event_id, organizer_id) → public.site_versions(id, event_id, organizer_id) ON DELETE RESTRICT.

RLS enabled. No direct INSERT/UPDATE/DELETE grants or policies for anon/authenticated. Authenticated event-access users may read pointer metadata. Public read is through a narrow view/function joining publication, version and event, filtered to event status published and public-safe fields only. Archived/closed/unpublished events return no public snapshot. Legacy events have no marker and no publication row.

## 6. Site asset metadata additions

The independent asset contract is in `docs/ARCHITECTURE/SITE-ASSET-STORAGE-CONTRACT.md`. The migration must create:
- `public.site_assets`: UUID identity, event/organizer composite ownership, server-generated object key, MIME, size, SHA-256, reserved/ready/deleted lifecycle, actor/timestamps; unique object key and (id,event_id,organizer_id); restrictive composite FK to events.
- `public.site_asset_usage`: organizer-keyed transactionally maintained used/reserved bytes, protected by row/advisory locking.
- Separate plan limits `site_asset_quota_bytes`, `site_asset_max_object_bytes`, `site_asset_max_count`. Do not reuse screenshot quota fields.
- Separate private Storage bucket `site-assets`; payment-evidence remains private and unchanged. No direct anon Storage SELECT/INSERT policy is added. Public image delivery is through a dedicated Edge Function that verifies the asset ID is referenced by the current published version before streaming.
- Reservation/finalization/deletion are service-role Edge Function + SECURITY DEFINER RPC workflows. No client direct DML on asset metadata.
- RPC signatures: `public.reserve_site_asset_upload(uuid,uuid,text,bigint)`, `public.finalize_site_asset_upload(uuid,uuid,bigint,text)`, `public.release_site_asset_reservation(uuid,uuid)`, and `public.delete_site_asset(uuid,uuid)`. Each receives an actor UUID supplied only by the JWT-verifying Edge Function and revalidates that actor against account/event/organizer authorization. The scheduled expiry job uses a separate service-role-only system routine. All are SECURITY DEFINER, empty search_path, service_role-only EXECUTE, and must perform explicit event/organizer/actor checks. Public delivery is `site-asset-delivery` Edge Function, not a table read grant.

The proposed free limits (25 MiB/organizer, 2 MiB/object, 20 assets) require owner confirmation before migration. Delegated-editor upload permission and retention/garbage-collection policy are also open decisions.

## 7. public.registrations addition

Add nullable site_version_id uuid. NULL remains valid for legacy registrations. Add composite FK (site_version_id, event_id, organizer_id) → public.site_versions(id, event_id, organizer_id) ON DELETE RESTRICT. Do not backfill legacy rows. Add an index only if query plans justify it. Never rewrite registration IDs, event/organizer identity, participant answers or evidence links. Versions referenced by registrations are retained.

The canonical registrations table currently has: id uuid; event_id uuid; organizer_id uuid; confirmation_reference text; participant_name text; participant_email text; game_id text; team_name text; payment_status text; registration_status text; created_at timestamptz; and custom_fields jsonb (added by the later custom-fields migration, object-only). Existing constraints bound participant_name to 2–120 characters; payment_status to not_required/pending/under_review/approved/rejected; registration_status to received/confirmed/cancelled. The Edge Function currently writes the exact participant/event/organizer/game/team/custom_fields/status fields. Preserve the existing defaults for ID, confirmation_reference and created_at.

## 8. Exact RPC contracts

### 8.0 public.load_site_draft

Signature: `public.load_site_draft(uuid)` with argument `p_event_id uuid`.

Returns `TABLE(event_id uuid, revision bigint, package_id text, package_version text, schema_version integer, document jsonb)`. This is a narrow authenticated read routine, SECURITY DEFINER, `SET search_path = ''`, fully qualified object references, and EXECUTE granted only to `authenticated` (revoke PUBLIC and anon). It performs no writes.

Derive actor only from `auth.uid()`. Require `private.is_active_account()` and `private.can_access_event(p_event_id)` before reading the draft. If actor is unauthenticated, inactive, or event is missing/inaccessible, raise `42501` with exact message `site_operation_not_authorized`; missing and inaccessible events must be indistinguishable. After authorization, return zero rows only when the event is positively established as accessible and no draft marker exists; otherwise return exactly one row with the six declared fields. Do not return registrations, payment evidence, private organizer fields or unrelated event data. No caller-supplied actor/organizer ID is accepted.

The adapter maps zero rows to `null` only on a successful RPC response; any RPC error is propagated unchanged. This RPC is a proposed additive contract and is not implemented or approved for migration. Before migration approval, verify the helper signatures against canonical migration source and test active/inactive, authorized-empty, unauthorized, missing and single-row behavior in a disposable local database.

### 8.1 public.save_site_draft

Signature: public.save_site_draft(uuid, bigint, text, text, integer, jsonb)

Arguments, in order: p_event_id uuid; p_expected_revision bigint (0 only for first save); p_package_id text; p_package_version text; p_schema_version integer; p_document jsonb.

Returns bigint new revision.

Security: SECURITY DEFINER, SET search_path = ''; EXECUTE authenticated only; revoke PUBLIC and anon. Use fully qualified objects. Derive actor from auth.uid(). Verify active account and private.can_edit_event(event_id); lock event before draft; reject closed/archived editing; validate package, schema, component, registration-field, asset and serialized-size rules; compare expected revision; update revision atomically. Stale revision returns a stable conflict and changes nothing. updated_by derives from auth.uid(). No direct client draft DML.

### 8.2 public.publish_site_version

Signature: public.publish_site_version(uuid, bigint, text, uuid)

Arguments: p_event_id uuid; p_expected_revision bigint; p_reason text (initial_publish, update or rollback); p_source_version_id uuid (NULL except rollback, which must reference the same event/organizer).

Returns TABLE(version_id uuid, version_number bigint, published_at timestamptz).

Security: SECURITY INVOKER wrapper, authenticated EXECUTE only; revoke PUBLIC/anon. It calls private.publish_site_version_internal(...), a private SECURITY DEFINER routine with empty search_path, fully qualified objects, no client EXECUTE and explicit grants only as needed by the wrapper. Internal routine derives actor from auth.uid(), checks active account, owner identity or existing platform-owner helper, approved organizer, expected draft revision and document validity. Delegated editors cannot publish. Lock event → draft → version rows; insert immutable snapshot, upsert site_publications, update only approved publication fields/status and write version audit in one transaction. Any failure rolls back all operations. Rollback inserts a new snapshot copied from historical content; it never mutates old versions.

Preserve the current tested platform-owner behavior: owner_mfa.test.sql authorizes AAL1 and AAL2. Do not silently introduce an AAL2 gate in this feature.

### 8.3 public.create_registration_for_published_site

Exact proposed signature: public.create_registration_for_published_site(uuid, uuid, uuid, text, text, text, text, jsonb)

Arguments: p_event_id uuid; p_organizer_id uuid; p_expected_version_id uuid; p_participant_name text; p_participant_email text; p_game_id text; p_team_name text; p_custom_fields jsonb.

Returns TABLE(registration_id uuid, confirmation_reference text, site_version_id uuid).

Security: SECURITY INVOKER; EXECUTE only by service_role; revoke PUBLIC, anon and authenticated. The RPC checks the organizer owner through public.is_account_active_for_user(uuid), which is explicitly service_role-only; it must not call private.is_active_account() as though the service-role JWT were the organizer. The canonical event status allowlist is draft/pending_review/published/closed/archived; organizer status is pending/approved/suspended. Edge Function retains request-size limits, honeypot, IP rate limiting, slug lookup, active-account check, registration-close check, field validation and private evidence workflow. For studio events it resolves current snapshot, validates against its schema, then calls this RPC. In one transaction the RPC locks event first; verifies published/open event, event/organizer pair, approved organizer and active owner account; checks site_publications.version_id equals expected version; validates bounded participant/custom-field values against the immutable version schema; derives payment_status as not_required when entry_fee_minor is zero and under_review when positive (matching the current endpoint); sets registration_status to received; inserts registration with stable event/organizer IDs and exact site_version_id; and returns ID/reference/version. Pointer mismatch raises a stable retryable conflict and inserts nothing. Edge Function rereads and revalidates before retry.

Payment screenshot upload/evidence metadata remain after registration creation using existing private bucket and narrowly scoped compensation. Evidence paths and participant answers are never stored in version documents or version audit metadata. Legacy registrations continue through legacy endpoint path with NULL site_version_id.

## 9. Public read contract

Freeze the public interface as:

- Signature: public.get_current_site_version(uuid), argument p_event_id uuid.
- Returns TABLE(event_id uuid, version_id uuid, version_number bigint, package_id text, package_version text, schema_version integer, document jsonb, published_at timestamptz).
- SECURITY DEFINER, STABLE, SET search_path = ''; fully qualify every object. Revoke default PUBLIC execution, then grant EXECUTE to anon and authenticated.
- The function joins site_publications → site_versions on version/event/organizer and joins events. It returns a row only when the requested event is status published and the publication pointer and version composite identity match. It returns only the current snapshot; no draft or historical-version lookup parameter exists.
- The document must be validated at save/publish to contain public-safe presentation/form-schema data only. It must never contain participant answers, payment status/evidence, account data, audit metadata, secrets or private storage object paths.
- Archived/closed/unpublished events and missing/inconsistent pointers return no row. Public renderer must fail closed for a studio marker without a valid current pointer; never use the legacy renderer as fallback.

The studio renderer uses this contract only. If a permanent site_drafts marker exists but publication pointer is missing/inconsistent, fail closed; never fall back to legacy renderer. Legacy routing is allowed only when no marker exists.

## 10. Lock ordering and atomicity

- Save: event → draft.
- Publish/republish/rollback: event → draft → version rows.
- Registration: event → current publication/version read; never lock draft.
- No code path may lock draft then event.
- Version number allocation and pointer update occur under event row lock.
- Audit, version insert, pointer update and event publication transition are one transaction.
- Registration insert and pointer equality check are one transaction.
- True race tests require two independent database connections; sequential pgTAP assertions do not prove concurrency.



## 11. Stable conflict and trigger contract

Use SQLSTATE 40001 (serialization_failure) with stable messages:
- save RPC stale expected revision: site_draft_revision_conflict;
- publish RPC stale expected revision: site_draft_revision_conflict;
- registration expected version no longer current: site_publication_version_conflict.

The studio-aware update to private.enforce_event_publication_owner() must preserve the current legacy authorization/audit behavior. On a transition to published, if a site_drafts marker exists, require a matching site_publications row whose version belongs to the same event/organizer and whose published_by equals auth.uid() and published_at equals transaction_timestamp() for the current transaction. The publish RPC writes the pointer first and then updates events.status in the same transaction, so this condition proves that the transition is part of the current publication transaction rather than a direct client status update reusing an old pointer. A legacy event with no marker follows the existing trigger path unchanged. Republish/rollback while already published still writes version audit atomically in the RPC. Validate the exact trigger condition against PostgreSQL transaction timestamp semantics in the local fixture before migration approval.

## 12. Migration acceptance invariants

1. All new FKs use restrictive deletion; no cascade into registrations or evidence.
2. Existing events remain legacy unless explicitly provisioned/migrated with permanent site_drafts marker.
3. Existing registrations remain unchanged with NULL site_version_id.
4. Renderer, packages and editor do not import Supabase client or access protected participant/payment services.
5. No direct client DML on site_drafts, site_versions or site_publications.
6. No public access to drafts or historical versions.
7. No publish/registration race binds answers to a different version than the one validated.
8. No Testing001 or Production migration/deployment before local tests, migration review, coordinated Edge Function review and explicit approval.

## 13. Remaining gates before executable behavior tests

- Confirm exact existing registration column types and account-active helper signature against canonical migration source; the RPC reuses fields written by register-esports but must be reconciled with the complete migration chain.
- Freeze public read view/function name and exact output columns.
- Freeze stable SQLSTATE/message values for stale draft and publication-version conflicts.
- Review event-trigger update so studio events require a publication pointer without changing legacy behavior.
- Decide separately whether platform-owner assurance should require AAL2; current tests say it does not.
- Then author synthetic pgTAP behavior tests and two-connection concurrency harness.

**This document is a contract specification, not executable DDL or test evidence. No migration, RPC, Edge Function, schema change or database operation is created by this specification.**


### Package-release registry addition

The document/package contract now specifies `public.site_package_releases` as the trusted immutable allowlist. `site_drafts` and `site_versions` must carry restrictive composite FKs to `(package_id, package_version, schema_version)`. The registry is seeded only by a trusted release migration or separately approved release routine; no client may create or mutate package trust metadata. See `docs/ARCHITECTURE/SITE-DOCUMENT-AND-PACKAGE-CONTRACT.md`.


### Canonical platform-schema reconciliation (read-only source review)

The canonical main-branch foundation migration confirms `registrations` fields and types used by the RPC: id/event_id/organizer_id UUID, confirmation_reference/participant_name/participant_email/game_id/team_name text, payment_status and registration_status text, created_at timestamptz; custom_fields jsonb is added by the later registration custom-fields migration. The event/organizer composite FK is deferrable initially immediate. The suspension migration confirms `public.is_account_active_for_user(uuid)` is SECURITY DEFINER with empty search_path `pg_catalog, auth` and EXECUTE granted only to service_role. The RPC must use that helper for organizer-owner account status because its caller is service_role; `private.is_active_account()` is auth.uid()-based and is not interchangeable.

The owner assurance history is also confirmed from source: `20261031100000_require_aal2_for_platform_owner.sql` initially required JWT AAL2, but `20261101090000_owner_password_only_login.sql` deliberately replaced the helper to check only the trusted platform-owner profile role. The later migration comment explicitly says the legacy helper name is retained and no longer requires AAL2. The new site-versioning feature preserves that current behavior and does not add a new AAL2 gate.


## 14. Stable SQLSTATE and application error codes

The RPC implementation and Edge Functions must preserve these machine-readable outcomes. The SQLSTATE and message are both part of the contract; clients must not parse human-readable prose.

| Condition | SQLSTATE | Exact message/application code | Retry |
|---|---|---|---|
| Draft expected revision is stale | `40001` | `site_draft_revision_conflict` | Reload latest draft; user resolves conflict |
| Publish expected revision is stale | `40001` | `site_publish_revision_conflict` | Reload latest draft; do not auto-publish |
| Registration expected version differs from current pointer | `40001` | `site_publication_version_conflict` | Edge Function rereads current version and revalidates submitted fields before any retry |
| Organizer site-asset quota would be exceeded | `54000` | `site_asset_quota_exceeded` | No automatic retry until quota changes |
| Asset reservation is missing, expired or already finalized/released | `55000` | `site_asset_reservation_unavailable` | Start a new reservation if request remains authorized |
| Asset is referenced by a draft or retained version and deletion is requested | `55000` | `site_asset_in_use` | No retry until references are removed and retention permits collection |
| Actor is not authorized for the event/organizer | `42501` | `site_operation_not_authorized` | No retry without an authorization change |
| Document/package/schema/asset validation fails | `22023` | `site_document_invalid` | Correct the submitted document; no blind retry |

Implementations may include safe, non-sensitive DETAIL fields for diagnostics, but must not put participant data, private object keys, secrets or document contents in errors. Edge Functions translate these exact outcomes into stable API responses without exposing internal SQL or Storage details.

## 15. Asset lock order requirement

Any transaction that touches both event ownership and organizer-wide asset quota state must acquire locks in this global order:

1. Event row (when the operation is event-scoped).
2. Organizer's site_asset_usage row.
3. Individual site_assets metadata row(s), ordered by UUID when more than one is touched.

No path may acquire the organizer usage row and then attempt to lock an event. Cleanup must select expired reservations in deterministic event/asset order and follow the same order before updating counters. External Storage object operations are not part of the SQL transaction: first record a retryable lifecycle state under the locks, perform the Storage operation server-side, then finalize counters/state in a second guarded transaction. Failed Storage removal must retain quota accounting and a retryable deletion-pending state.

The two-connection harness in `SITE-VERSIONING-CONCURRENCY-TEST-HARNESS.md` must include overlapping operations that prove this order does not deadlock and that usage counters cannot be over-reserved or released twice.
