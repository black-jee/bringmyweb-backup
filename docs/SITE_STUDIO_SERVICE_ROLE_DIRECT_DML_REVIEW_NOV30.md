# Site Studio service-role direct-DML review — 30 Nov 2026

## Scope

Read-only review of Testing001 grants and the current PR branch's Supabase Edge Function source. No privileges or database objects were changed.

Target: Testing001 project `vctyqqzedytovfsayqae`.

## Live direct-DML grants

A read-only query of `information_schema.role_table_grants` and `role_column_grants` found that `service_role` has table-level INSERT, UPDATE, DELETE, and TRUNCATE on:

- `public.site_drafts`
- `public.site_enquiries`
- `public.site_package_releases`
- `public.site_projects`
- `public.site_publications`
- `public.site_versions`

It also has broad column-level INSERT/UPDATE grants on those tables. This is materially broader than the browser-facing owner model. RLS does not constrain service_role, so these privileges are a separate trusted-writer boundary.

The authenticated role's only direct Site Studio UPDATE column grant observed in the same query is `site_form_submissions.status`. Authenticated still has no direct UPDATE on `site_projects`.

## Edge source call-site scan

Reviewed the current branch's 35 JavaScript/TypeScript files under `supabase/functions/` and `supabase/functions/_shared/` for direct PostgREST access to the six Site Studio tables.

Observed direct Site Studio table reads:

- `site-public-asset/index.ts`: SELECT from `site_projects`, `site_publications`, and `site_versions` to resolve a published asset.
- `billing-subscription-preflight/index.ts`: SELECT from `site_projects` to verify ownership.

No direct mutating `.from("site_*")` call was observed in the inspected Edge Function sources. Account deletion removes objects from the two Site Studio Storage buckets through its persisted cleanup manifest; that is a Storage cleanup path, not direct table DML.

This is a source-call-site observation, not proof that no other trusted writer exists. It does not cover every SQL SECURITY DEFINER function, dashboard/manual SQL path, cron job, external automation, or future service.

## Proposed direction (not yet a migration)

- Retain service_role SELECT where required for public asset resolution and billing preflight.
- Trace every SECURITY DEFINER service-role RPC and any scheduled/admin writer for each table before revoking direct DML.
- Check triggers, FK cascades, account deletion, template/package release registration, payment finalization, enquiry ingestion, and draft/version creation.
- If all legitimate writes are confirmed to pass through guarded RPCs or owner/deletion cleanup paths, prepare one explicit least-privilege forward migration revoking service_role INSERT/UPDATE/DELETE/TRUNCATE on the appropriate business tables while preserving SELECT.
- Do not blanket-revoke privileges from `site_package_releases` or `site_enquiries` until their administrative/public ingestion paths are fully traced.
- Add catalog assertions and PGlite/PostgreSQL tests proving required RPC paths still work and direct service_role DML is denied.

## Status

- Read-only evidence only; no Testing001 privilege changes.
- No Production database inspection or change.
- No migration installation, deployment, merge, or CI run.
- PR #2 remains draft/open/unmerged.
