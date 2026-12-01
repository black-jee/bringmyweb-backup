# Production Site Studio immutable versions and unpublish lifecycle

Status: forward-only Production baseline candidate. Not a Supabase migration; not applied to Testing001 or Production.

## Immutable snapshot protection

Module `006_immutable_versions_and_unpublish.sql` installs a BEFORE UPDATE OR DELETE trigger on `public.site_versions`.

- Every UPDATE is rejected with SQLSTATE `55000`.
- A direct DELETE is rejected with SQLSTATE `55000`.
- Referential cascade deletion is permitted only while PostgreSQL is executing a nested trigger (`pg_trigger_depth() > 1`). This is intended for the final account/project cascade after the separate deletion workflow has completed.
- The trigger function is SECURITY INVOKER with an empty search path and is not executable by browser roles.
- Browser roles continue to have no direct DML grants on version rows.

The cascade exception is deliberately narrow but must be verified against the exact PostgreSQL 17/Supabase Auth deletion path in the disposable full replay before Production installation. Do not rely on it as proof that account deletion is already implemented.

## Unpublish lifecycle

The owner-only `public.unpublish_site_project(project_id)` RPC:

1. Requires an authenticated, active account and takes the shared account write/deletion advisory lock.
2. Locks the owner-owned project row.
3. Sets the current publication pointer to `is_published = false`.
4. Returns the project to `draft` status.
5. Retains the draft and all immutable version history.

It returns `true` only when an active publication pointer was changed. Missing or foreign-owned projects return a not-found error to avoid disclosing their existence.

Execution is revoked from PUBLIC, anon and service_role; only authenticated users can execute it.

## Test coverage

The isolated PostgreSQL-compatible PGlite contract now verifies:

- Published version UPDATE rejected by the immutability trigger.
- Direct version DELETE rejected by the trigger.
- Re-publishing creates version 2 rather than modifying version 1.
- Both version rows remain in history.
- Unpublishing removes the public rendering result while preserving the version history.
- Authenticated direct table DML remains denied by table grants before reaching the trigger.

Latest verified commit: `d3f7c0ea7f6da429fc9808926d20729f114cbd12`.

- Production baseline identity contracts: success (1 passed, 0 failed)
- Site asset security contracts: success
- Payment-evidence contracts: success

## Remaining Production blockers

- Verify nested-trigger cascade behavior in the complete PostgreSQL 17 disposable replay and actual Supabase Auth deletion path.
- Build the durable deletion orchestration, receipts, retries and recovery operator controls.
- Build private Storage bucket and object policies; verify actual migration creator/default ACL role.
- Build public enquiry submission with validation, abuse controls and retention.
- Complete billing/payment evidence and webhook state machine; keep checkout disabled.
- Run full catalog/security audit and app integration contracts.
- Obtain explicit approval before any Production DDL or Auth/Storage mutation.

Production remains untouched.
