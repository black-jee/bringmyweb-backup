# Site Studio owner-scoped project rename repair — 30 Nov 2026

## Scope

This change repairs the Site Studio workspace rename action without granting authenticated users direct UPDATE access to `public.site_projects`.

## Verified pre-change behavior

- `src/site-studio/SiteStudioWorkspace.jsx` implemented rename with a direct PostgREST `.from("site_projects").update({ name })` request.
- Testing001's `authenticated` role had SELECT but no UPDATE privilege on `public.site_projects`.
- The table enforces a non-empty name with a maximum length of 80 characters.
- The project owner is recorded in `owner_user_id`.
- The shared `private.is_active_account_for_write()` helper is used as the account-deletion/write barrier by other owner-scoped write paths.
- A read-only query confirmed no `public.rename_site_project(uuid,text)` function exists in Testing001 before installation.

## Source repair added to PR #2

Migration: `supabase/migrations/20261130010000_site_studio_owner_scoped_project_rename.sql`

- Adds `public.rename_site_project(uuid,text)` as a SECURITY DEFINER RPC with an empty search_path.
- Requires an authenticated caller.
- Uses `private.is_active_account_for_write()` before changing project metadata.
- Updates only the row whose `id` and `owner_user_id` match the caller.
- Enforces the existing 1–80 character name rule.
- Does not modify the public slug, project status, drafts, versions, publications, or billing rows.
- Revokes function execution from PUBLIC, anon, and authenticated before granting it only to authenticated.
- Includes SQL privilege assertions to keep direct table UPDATE revoked.

Frontend: `SiteStudioWorkspace.jsx` now calls the RPC and consumes its returned project id/name.

Test: `tests/site-studio/project-rename-rpc-contract.test.js` checks the migration and frontend contract.

## Verification state

- Source files and migration were committed to `fix/razorpay-testing001-preview-cors`.
- Static test file has been added but has **not** been executed in this environment.
- Migration has **not** been applied to Testing001 or Production.
- No live project names or user data were changed.
- No deployment, merge, or PR state transition was performed.
- PR #2 remains draft/open/unmerged.

## Remaining verification before installation

1. Run `npm run test:site-studio` and the release prebuild suite in an isolated checkout.
2. Replay the migration against a disposable PostgreSQL database with Supabase-compatible auth roles and helper functions.
3. Verify anonymous execution is denied, authenticated non-owner execution is denied, inactive/deletion-pending owner execution is denied, valid owner rename succeeds, and invalid names fail.
4. Confirm direct authenticated UPDATE on `site_projects` remains denied.
5. Reconcile the unresolved historical migration bodies and migration-order conflicts before assembling any Testing001 installation batch.
6. Obtain explicit approval for the reviewed Testing001 database installation.

This is a source-level repair only. It does not establish overall Site Studio production readiness.
