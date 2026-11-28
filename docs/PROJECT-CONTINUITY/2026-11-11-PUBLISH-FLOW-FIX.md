# Company-001 — Site Studio publish-flow fix

**Date:** 11 November 2026  
**Scope:** Vercel Preview branch `work/site-studio-isolation-20261111` and isolated Testing001 project `vctyqqzedytovfsayqae` only.

## Root cause

The Site Studio publication routine `private.publish_site_version_internal(uuid,bigint)` returns a table containing an output field named `project_id`. Its original publication upsert used:

```sql
ON CONFLICT (project_id)
```

Inside PL/pgSQL, that unqualified identifier collided with the function's `project_id` output variable and PostgreSQL raised SQLSTATE `42702` (ambiguous column reference).

## Correction

The upsert now targets the declared primary-key constraint:

```sql
ON CONFLICT ON CONSTRAINT site_publications_pkey
```

The corrected routine keeps its existing ownership check (`auth.uid()`), empty `search_path`, authenticated-only private routine grants, immutable version creation, and publication pointer update.

- Testing001 migration: `20261111021320_fix_site_publish_project_id_ambiguity`
- Matching migration file committed on the work branch: `supabase/migrations/20261111021320_fix_site_publish_project_id_ambiguity.sql`
- Contract test added to `supabase/tests/site_versioning_contract.test.sql` to reject the ambiguous upsert form and require the named constraint.

## Verification performed

Against Testing001:

1. Confirmed the migration is recorded in the database migration history.
2. Inspected the live function definition: it uses `ON CONFLICT ON CONSTRAINT site_publications_pkey`; the old `ON CONFLICT (project_id)` form is absent.
3. Confirmed `authenticated` can execute the public publish RPC and `anon` cannot.
4. Ran a transaction-scoped authenticated smoke test: create a temporary Site Studio draft, save it (revision advanced to 2), publish it (immutable version and slug returned), then rolled back the transaction.
5. Ran a second transaction-scoped test through the anonymous database role: create/save/publish a temporary draft, call `get_published_site` as `anon`, confirm the public document and publication timestamp are visible, then rolled back the transaction.
6. Checked PostgreSQL logs after the fix timestamp; no further `project_id` ambiguity errors were returned in the checked window.

These smoke tests were rolled back and did not leave test sites, versions, or publication records behind.

## Remaining completion gates

This fixes the reported Publish error at the database layer; it does **not** certify the whole Company-001 product as complete.

- Run the canonical local Supabase migration + pgTAP suite with the new 37-test contract.
- Build and deploy the updated branch to Vercel Preview, then verify the exact deployment.
- Verify the authenticated Android journey using the user's real Testing001 session: sign in, create site, edit, save, reload, preview, publish, copy/open public URL, unpublish.
- Public enquiry form and owner-only inbox are now implemented: the published renderer submits through `submit_site_enquiry`, and the owner workspace reads only the selected project's enquiries under owner RLS. The RPC validates fields, resolves the currently published version from the slug, writes through a private SECURITY DEFINER routine with an empty search_path, and enforces a 20-submission-per-site-per-minute database limit. Anonymous users cannot read or directly insert enquiry rows.
- Gallery image upload is now implemented: JPG/PNG/WebP/AVIF, max 5 MB, opaque asset IDs, public read bucket, owner-scoped upload/delete Storage policies, and image rendering in the live site/editor preview. Storage policies were verified after correcting the outer `storage.objects.name` qualification. Actual binary upload from an authenticated browser session remains to be verified.
- Verify mobile layout, browser runtime errors, auth/session refresh and helpful error handling.

## Environment safety

No Production Supabase project, Production Worker, production Vercel target, production alias/domain, or production data was changed. The preview remains isolated to Testing001. No legacy event, organizer, registration, or payment-evidence table was used by these Site Studio smoke tests.

## Public enquiry implementation — 11 November 2026

Added Testing001 migration `20261111022000_site_studio_public_enquiry_submission` and its matching work-branch migration file. The published page now renders the enquiry form in live mode and submits to `public.submit_site_enquiry`; the editor's embedded preview remains non-submitting. The server validates name, message, email/phone contact, confirms the slug is currently published, records the immutable published version ID and owner ID, and rate-limits to 20 submissions per site per minute. Browser roles have no direct write or read access to enquiry rows; owners read only their own records through RLS.

The owner workspace now has a per-site **Enquiries** inbox. A transaction-scoped smoke test submitted as `anon`, then read the record as the owning authenticated user, and rolled back. Security checks confirmed: anonymous submit RPC allowed, direct anonymous table insert/read denied, rate-limit table inaccessible to browser roles, public wrapper SECURITY INVOKER, private worker SECURITY DEFINER with empty search_path.

Still pending: actual mobile/browser UI interaction, local pgTAP execution, real image uploads, and full Android owner-session verification.

## Gallery asset upload implementation — 11 November 2026

Testing001 now has the `site-studio-assets` public-read bucket with a 5 MB size cap and MIME allow-list (JPEG, PNG, WebP, AVIF). Authenticated uploads and deletes are scoped to the owning Site Studio project through Storage RLS. Object paths use the public project UUID plus an opaque `ast_...` identifier; the document stores only the opaque ID, and the public/editor renderers resolve the URL through the configured Supabase Storage client.

The first Storage policy draft accidentally resolved the unqualified `name` column to `site_projects.name`. This was detected by inspecting `pg_policies`, corrected to `split_part(objects.name, '/', 1)`, and re-read from the live database. The migration filenames in GitHub were then aligned with the actual Testing001 migration history versions:
- `20261111022156_site_studio_public_enquiry_submission`
- `20261111022807_site_studio_public_asset_storage`
- `20261111023128_fix_site_studio_asset_storage_policy_scope`

Vercel Preview build for commit `ac661f275f4b937c16a2def3be3c228006cb77e7` reached READY; 70/70 Site Studio Node tests passed. Root, `/studio`, and `/site/sample-business` returned HTTP 200. The bundle includes the Testing001 project reference, public enquiry RPC, owner inbox, and asset bucket integration.

The 42-assertion pgTAP contract was executed against Testing001; pgTAP returned `ok 42`. Still pending: upload a real image through an authenticated browser session, and complete Android sign-in/create/edit/save/reload/publish/unpublish QA.

## Workspace completion additions — 11 November 2026

The dashboard now separates **My Sites** from **Browse Templates**. The template library shows the released Serene Studio package, offers a read-only template preview, and creates a private draft only after the user selects **Use this template**. Published site cards now expose the owner-authorized **Unpublish** action; after unpublishing, the project returns to draft status and the public route no longer returns the site.

Additional rollback-only Testing001 checks passed:
- Create → save → reload returned the committed revision and matching document.
- Create → publish → unpublish returned true, restored project status to `draft`, and hid the public route.

The UI changes are covered by Site Studio contract tests and deployed to Vercel Preview from commit `54432838a0dd90c49e3e44450d562d9fe0ea3861`; deployment `dpl_AQFhxXk6rjo6V3HDodkx73n269rM` is READY and the build passed 72/72 tests. Root, `/studio`, and `/site/sample-business` all returned HTTP 200; the deployed bundle contains the Testing001 reference, template browser, unpublish RPC, public enquiry RPC, and asset bucket integration. The user-facing end-to-end flow still requires an authenticated Android session to verify.

## Follow-up migration and Preview verification — 11 November 2026

A final source audit caught a malformed parenthesized `split_part(objects.name, '/', 1)` expression in the original asset-storage migration. The migration file was corrected so a fresh Testing001 setup can parse the owner-scoped INSERT/DELETE policies; the already-applied live policies were independently inspected in Testing001 and both now compare the first object-path segment against the owning `site_projects.id`.

Latest Vercel Preview deployment:
- Commit: `5a5d075e1f1ccd948b9b311015d36100a36ad81d`
- Deployment: `dpl_Cr8bN8UUTr78kTdCaCb5i9N3ownK`
- URL: `https://company-001-dkz54m0q1-bhavishyacodzs-projects.vercel.app`
- State: READY
- Build: 72 tests passed, 0 failed
- HTTP: `/`, `/studio`, and `/site/verification-sample` each returned 200
- Bundle inspection: Testing001 project reference, template browser, unpublish RPC, public enquiry RPC, and Site Studio asset bucket are present.

No Production Worker, Production Supabase, or Production Vercel deployment was changed. The preview remains separate from Production. A real authenticated browser session and actual binary upload remain unverified because no interactive browser session is available in this run; static route checks and source-contract tests are not a substitute for that final user-flow verification.
