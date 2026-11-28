> **Historical audit snapshot (13 November 2026).** This report was prepared before the Option B database cutover and refers to the former Production project (`zkzgkovwktljfuuuhivk`) unless otherwise stated. That project is now retained as an untouched backup. Treat these findings as historical evidence about that backup, not as current Testing001 status; refresh the audit before acting on either database.

# Production takeover recheck — 13 November 2026, 01:19 IST

## Executive status

Production Supabase is healthy and existing relationship integrity checks pass, but Site Studio is not production-ready. The exact nine approved Site Studio migrations remain unapplied. No Production database, Auth, Storage, Edge Function, Vercel configuration, or deployment mutation was performed during this recheck.

## Verified repository and release inputs

- Private repository access through the connected GitHub integration is working.
- Confirmed branches: `main`, `work/template-factory-foundation-20261111`, `release/site-studio-schema-20261113`, and `security/public-anon-column-grants-20261113`.
- Release branch migration directory contains 46 SQL files: 37 baseline migrations plus exactly the nine approved Site Studio migration versions.
- All nine approved migration filenames were found:
  - `20261111014424_site_studio_independent_foundation.sql`
  - `20261111014506_site_studio_publication_access_hardening.sql`
  - `20261111014907_site_studio_revoke_implicit_anon_table_grants.sql`
  - `20261111015013_site_studio_rpc_write_boundary.sql`
  - `20261111021320_fix_site_publish_project_id_ambiguity.sql`
  - `20261111022156_site_studio_public_enquiry_submission.sql`
  - `20261111022807_site_studio_public_asset_storage.sql`
  - `20261111023128_fix_site_studio_asset_storage_policy_scope.sql`
  - `20261111053754_register_solstice_roastery_template_release.sql`
- Both excluded migration files are absent from the release branch:
  - `20261112100000_index_finance_and_storage_foreign_keys`
  - `20261112150000_require_active_owner_for_review_rpcs`
- The documented release checkpoint commit `b67bbd9e66ed7706e3008a8c4c35e9fd910b91f4` exists and is the commit that removes the unrelated excluded migration from the release set.
- The release branch is not a narrow migration-only diff relative to main; its ancestry is highly divergent. Do not merge/rebase/promote it wholesale. Use it only as the reviewed migration source for the version-preserving CLI rollout.

## Production Supabase — live read-only verification

- Project: `zkzgkovwktljfuuuhivk`; status `ACTIVE_HEALTHY`; PostgreSQL 17.11; region `ap-southeast-2`.
- Production migration ledger: 37 versions; latest `20261104150000`.
- Approved Site Studio migration versions present in Production: 0/9.
- Public/private `site_*` tables present in Production: 0.
- Testing001 ledger: 53 versions; all nine approved Site Studio versions are present there.
- Seven live relationship-integrity checks returned zero issues: registrations/events, registration organiser alignment, payment evidence/registration, payment evidence organiser alignment, events/organisers, organisers/profiles, profiles/auth users.
- Health advisor returned no findings.
- Existing records were not modified.

## Current Production security findings

- Anonymous has column-level SELECT privilege on every inspected column of `public.events` and `public.organizers`, including `events.review_note`, `organizers.owner_user_id`, plan/quota fields, and activation metadata.
- The anonymous event RLS policy currently checks only `status='published'`; it does not independently require the linked organiser to be approved.
- The separate anonymous projection hardening migration remains unapproved/unapplied.
- Four authenticated-executable SECURITY DEFINER RPC warnings remain. The existing audit documents empty search_path and anon denial; do not blindly revoke authenticated execution.
- `private.account_deletion_jobs` has RLS and no client policies; retain service-only posture.
- Leaked-password protection is disabled under current plan constraints.
- Three unindexed foreign keys and five unused-index notices remain; do not apply the excluded index migration or drop indexes without separate review.
- Production Site Studio suspension review found that the nine-migration design alone lacks active-account checks in owner RLS policies, four internal write functions, and two Storage write policies. A separate hardening proposal exists, is not yet behaviorally validated, and is not part of the nine approvals. Do not silently add it or ignore the risk.

## Nine-migration SQL inspection

All nine SQL files were retrieved from the release branch and inspected. No application-table DROP or TRUNCATE was found. Policy DROP statements replace named policies. The only DELETE statement is scoped cleanup of old records in the private Site Studio enquiry rate-limit table. The asset bucket migration intentionally configures `site-studio-assets` as public for published asset delivery; owner upload/delete authorization remains policy-controlled. Validate the separate active-account write boundary before exposing owner operations in Production.

## Vercel live state

- Project: `company-001`, ID `prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`.
- Current Production deployment: READY, `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq`, commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`, source branch `work/template-factory-foundation-20261111`; aliases include `company-001.vercel.app`.
- The deployment is not sourced from `main`. Do not assume READY means the live routes or database workflows work.
- Latest listed Preview: READY, `dpl_64Cz5xKTzMWqWBM3f9vQWWLyh2AV`, commit `baee56f61f717b53f374bcd883cb1421eebc6006`; build logs in the existing audit report 341 Site Studio tests passing and Vite build success.
- Environment inventory was read without decryption. Production `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are scoped to Production and their comments identify Production project `zkzgkovwktljfuuuhivk`. Preview values for the active work branch are scoped to Testing001. No environment values were printed.
- The current production source includes the Site Studio import/route and SPA rewrites. HTTP inspection through the available web fetch tool failed (cache miss/inaccessible route); this is not proof of application failure. Actual browser/mobile runtime verification remains outstanding.

## Tooling blocker

The connected GitHub and Supabase integrations are available for read-only inspection. The Supabase MCP migration action cannot preserve the nine original migration timestamps. No authenticated local Supabase CLI execution context is exposed here. The user's Termux installation state for GitHub CLI/Supabase CLI cannot be inspected remotely; ask for one local version/auth-status check. Never request passwords or tokens in chat.

## Next safe sequence

1. In Termux, check `gh` and `supabase` availability and GitHub auth status.
2. Obtain the exact release branch locally and verify the nine files plus absence of the two excluded files.
3. Authenticate Supabase CLI locally, link Production, and run `supabase db push --dry-run`. Stop unless the plan lists exactly the nine approved versions.
4. Before applying, resolve the separate Site Studio suspended-account authorization gap through isolated behavioral tests and explicit approval of any additional migration. Do not silently add it to the nine-migration batch.
5. Apply only the approved, reviewed migration set using the authenticated version-preserving CLI route; verify the ledger, schema, RLS, RPCs, Storage and existing data.
6. Review and separately validate anonymous column-grant hardening and Edge Function parity.
7. Only after database/security gates pass, prepare a reviewed Production commit on the intended release path, run release tests/build, deploy through Vercel, and verify homepage, /studio, login, dashboard, draft/save/publish/public page/enquiry/assets and authorization boundaries.
8. Update continuity docs with the exact resulting commit, migration ledger, deployment ID and test evidence.

## Change log

- Date: 2026-11-13 01:19 IST.
- Branch documented: `work/template-factory-foundation-20261111`.
- Code/database changes: none.
- Production impact: read-only inspection only.
- Deployment: none triggered.
