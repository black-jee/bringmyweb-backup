# Production Site Studio owner authorization and publication RPCs

Status: forward-only Production baseline candidate. Not a Supabase migration; not applied to Testing001 or Production.

## Install order

1. `001_identity.sql`
2. `002_account_state.sql`
3. `003_site_studio_core.sql`
4. `004_active_package_releases.sql`
5. `005_owner_access_and_publication_rpcs.sql`
6. `006_immutable_versions_and_unpublish.sql`
7. `007_private_site_asset_storage.sql`

## Direct table access

- Anonymous users can SELECT only active rows from `site_package_releases`.
- Authenticated users can SELECT their own projects, drafts, versions, publication pointers and enquiries while the account is active.
- RLS is enabled and FORCE RLS is enabled on every core table.
- No browser role receives INSERT, UPDATE, DELETE, TRUNCATE or TRIGGER on the core Site Studio tables.
- No anonymous table access exists for project, draft, version, publication or enquiry rows.
- Public page rendering is through one read-only RPC, not direct access to publication/version tables.

## Browser write API

| RPC | Role | Contract |
|---|---|---|
| `create_site_project(name, slug, package_id, package_version, schema_version, document)` | authenticated | Creates project and first draft atomically; validates active account, package release, slug, name and JSON document size |
| `save_site_draft(project_id, expected_revision, document)` | authenticated | Uses optimistic revision; stale writes fail with SQLSTATE 40001 |
| `publish_site_draft(project_id)` | authenticated | Locks project, snapshots draft into a new version, advances publication pointer atomically |
| `get_published_site_by_slug(slug)` | anon, authenticated | Returns only the current published snapshot; never returns owner ID or draft rows |

All four functions use SECURITY DEFINER with an empty search path and schema-qualified objects. Default PUBLIC execution is revoked; only the documented roles receive EXECUTE. Owner write RPCs call the per-account advisory-lock/active-account helper before changing state.

## Version and publication invariants

- Every project has at most one draft.
- A draft's project and owner must match the referenced project composite key.
- A publication's version, project and owner must match through composite foreign keys.
- Publishing creates a new version; it does not mutate an existing version.
- The project row is locked while selecting the next version number.
- The publication pointer is advanced in the same transaction as version creation.
- The public RPC joins project, publication and version using project/owner/version identity and requires both publication and project status to be published.

Direct UPDATE/DELETE privileges on versions are not granted. Module 006 adds a trigger that rejects snapshot UPDATE and direct DELETE, while permitting nested referential cascade deletion for the eventual account-deletion path. The nested-trigger cascade exception still requires PostgreSQL 17/Supabase Auth verification. No admin repair path is exposed to browser roles.

## Enquiries intentionally not open

Owners can read their own enquiries. Anonymous enquiry submission is not enabled in this module. A public form endpoint must be added only with server-side validation, rate limits, abuse controls, retention rules and a spam strategy. Do not add anon INSERT on `site_enquiries`.

## Test evidence

The isolated PGlite contract workflow covers:

- Active release visibility and owner row filtering.
- Project creation through the authenticated RPC.
- Draft save and optimistic-concurrency rejection of stale revisions.
- Atomic publication and public retrieval of the published snapshot.
- Rejection of direct browser table DML.
- Anonymous denial of direct project-table reads.
- Cross-owner project visibility isolation.

Latest verified workflow on commit `6f000d520b7fa7ee2ceb2f593529cf1321cc99c9`:
- Production baseline identity contracts: success (1 passed, 0 failed)
- Site asset security contracts: success
- Payment-evidence contracts: success

## Remaining blockers before Production installation

1. Verify immutable-version cascade behavior and design a narrowly controlled operator repair mechanism.
2. Build public enquiry submission with abuse and privacy controls.
3. Verify private Storage module in a real local Supabase Storage stack and test migration creator roles/default ACLs.
4. Build billing, one-time publishing payment and webhook evidence modules; keep checkout disabled.
5. Implement deletion orchestration and recovery receipts against the durable deletion barrier.
6. Run a complete clean PostgreSQL 17 replay, catalog audit, Supabase Auth/Storage compatibility checks and end-to-end app contract tests.
7. Obtain explicit approval before any Production DDL or Auth/Storage mutation.

The Production database remains untouched.
