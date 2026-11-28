# Company-001 production integration status — 13 November 2026

## Executive status

The final release target remains:

`verified integration → main → Vercel Production → Testing001 Supabase → Google sign-in`

No merge to `main`, Production deployment, Supabase migration, Edge Function deployment, Auth-user migration, or Storage mutation has been performed in this integration session.

## Branch reconciliation

- Production branch remains `main`.
- Security foundation: `security/site-studio-active-account-guards-20261113` at starting commit `bb4dac590c7cb630a03ddf690c531570fb6de853`.
- Template Factory branch: `work/template-factory-foundation-20261111`.
- Integration branch: `release/company-001-production-integration-20261113`.
- GitHub comparison showed the Template Factory branch was 47 commits ahead and 121 behind the security branch, but its unique file diff against the security branch was limited to nine documentation files. The key Site Studio source files checked (SiteStudioApp, registry, schema-driven editor) had identical blob hashes.
- The nine documentation differences were not copied blindly because several contained pre-Option-B operational statements. Six audit reports were selectively preserved as historical snapshots with explicit context banners.
- PR #289 (Template Factory docs → security branch) was reported by GitHub as unmergeable/dirty. Do not force-merge it.
- PR #287 is still a Draft security PR targeting `release/site-studio-schema-20261113`, not `main`.
- PR #288 was closed as superseded after both commits were selectively integrated: `prepare_site_asset_deletion` now checks the JWT role claim, and release invariants assert the function is revoked from public/anon/authenticated and granted only to `service_role`.

## Work completed on the integration branch

1. Added Google OAuth to the independent Site Studio sign-in screen:
   - `supabase.auth.signInWithOAuth({ provider: "google" })`
   - Redirect target: `window.location.origin + "/studio"`
   - Added visible “Continue with Google” control and responsive styling.
   - Added a Site Studio app-contract regression test.
2. Changed the deployment/database guard to reflect the user's approved Option B:
   - Testing001 (`vctyqqzedytovfsayqae`) is the canonical Production database.
   - Former Production (`zkzgkovwktljfuuuhivk`) is backup-only and is rejected as a deployment target.
   - Preview and local development are fail-closed until a separate isolated Supabase project is available. This prevents Preview from writing to the Production database.
   - Production Site Studio remains gated until the schema-readiness flag is deliberately enabled after migration verification.
3. Updated the deployment-environment tests for the new database boundary.
4. Preserved six audit reports from the Template Factory branch under `docs/PROJECT-CONTINUITY/`, clearly labeled as historical or Testing001-specific snapshots.

## Current Supabase facts

Testing001:
- Project ref: `vctyqqzedytovfsayqae`
- Region: Seoul (`ap-northeast-2`)
- Status: `ACTIVE_HEALTHY`
- PostgreSQL: 17.11.0.011
- Migration ledger: 53 migrations, ending at `20261111053754_register_solstice_roastery_template_release`.
- Required Site Studio foundation tables and internal functions are present.
- The seven security follow-up migrations below are present in the integration branch but absent from the Testing001 migration ledger:
  1. `20261113100000_site_studio_active_account_write_guards.sql`
  2. `20261113110000_site_studio_asset_account_deletion_cleanup.sql`
  3. `20261113120000_add_platform_finance_fk_indexes.sql`
  4. `20261113130000_guard_suspended_platform_owner_review_rpcs.sql`
  5. `20261113140000_block_active_account_writes_during_deletion.sql`
  6. `20261113150000_fix_site_studio_generated_slug_length.sql`
  7. `20261113160000_resume_account_deletion_after_auth_removal.sql`
- Read-only catalog checks confirmed the existing Site Studio tables, internal create/save/publish/unpublish functions, account-deletion job table, and administrative review RPCs exist. The two new asset-deletion functions are not yet present; they are introduced by the pending follow-up migrations.
- No migration was applied in this session. GitHub read-only catalog inspection confirmed the two new asset-deletion functions introduced by the pending follow-up migrations are not yet present.

Former Production:
- Project ref: `zkzgkovwktljfuuuhivk`
- Must remain untouched as backup. Do not use it for Preview or as an application target.

## Auth account cutover impact — read-only counts

A fresh count-only query confirmed:
- Testing001: 1 Auth user, 1 profile, 1 organiser.
- Former Production backup: 7 Auth users, 7 profiles, 5 organisers.

Therefore, the former Production accounts will not automatically exist in Testing001. Do not copy Auth identities or user records blindly. Before final cutover, decide whether existing account holders should be invited to recreate accounts or whether a carefully reviewed identity/data migration is required. Preserve the former Production project untouched.

## Current Vercel facts

- Project: `company-001`
- Project ID: `prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`
- Production domain: `https://company-001.vercel.app`
- Current latest Production deployment is READY, but it was built from `work/template-factory-foundation-20261111` at `ed91afd0f3092fada7921f9ccf0a5081697ecc76`, not from the desired final `main` commit.
- Production `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured for Testing001.
- Preview variables also point to Testing001; the integration branch now blocks Preview access to that database until a separate Preview database exists.
- No Vercel Production deployment or environment mutation was performed in this integration session.

## Testing001 Edge Function parity — read-only comparison

- Testing001 currently has eight ACTIVE Edge Functions.
- Six have corresponding source entrypoints in this integration branch; all six deployed entrypoints are non-identical to the repository source:
  - `delete-account` v3
  - `register-esports` v7
  - `request-consultation` v7
  - `manage-user-accounts` v3
  - `view-payment-evidence` v3
  - `delete-payment-evidence` v3
- Two additional deployed functions, `demo-workspace` v3 and `submit-business-enquiry` v4, have no corresponding source directory in this integration branch.
- This is a source-parity gap, not proof that every deployed function is unsafe. Review each diff and decide whether it is still required before replacing any deployed function.
- No Edge Function was deployed or changed in this session. Function secrets and runtime behavior were not tested.

## Google OAuth verification status

- The Site Studio UI and OAuth initiation code are now present on this integration branch.
- The redirect target is `https://company-001.vercel.app/studio` in Production.
- Supabase Google provider enablement and the redirect allowlist could not be independently verified through the available Supabase project tools.
- The user previously stated provider/redirect configuration was completed; still verify that Google provider is enabled and that `https://company-001.vercel.app/studio` is allowed before declaring login operational.
- No live OAuth login was performed. Do not claim Google login is working until a real browser sign-in completes and returns to Site Studio.

## Production schema readiness switch

- Site Studio now reads `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY` and enables the Production route only when its value is exactly `true`.
- No Vercel environment variable with that name currently exists, so the gate remains safely false.
- Add it to the Vercel Production environment as `true` only after all seven pending migrations are applied and verified. Do not add it to Preview.

## Remaining release gates

1. Review the seven pending SQL migrations against Testing001's current catalog and migration history. Run isolated replay/tests if a no-cost isolated environment is available; do not use the old Production backup for tests.
2. Obtain explicit approval before applying the seven migrations to Testing001, because it is now the live Production database.
3. Reconcile and verify Testing001 Edge Function versions/source parity. Current deployed versions include `register-esports v7`, `request-consultation v7`, `delete-account v3`, `manage-user-accounts v3`, `delete-payment-evidence v3`, `view-payment-evidence v3`, `submit-business-enquiry v4`, and `demo-workspace v3`.
4. Review PR #288 and resolve the Draft status of PR #287; neither is merged.
5. Run `npm run test:release`, `npm run test:site-studio`, and the production build on the exact final integration commit. These checks have not been executed in this session.
6. Verify Vercel Production branch configuration, then merge the verified integration into `main`.
7. Deploy the exact verified `main` commit to Vercel Production.
8. Verify the live Production URL, Testing001 connection, Google OAuth redirect, and essential account/site workflows.
9. Keep Preview and local app access blocked until a separate isolated database is provisioned and configured.

## Safety constraints

- Never force-push `main` or overwrite the security branch.
- Never apply migrations or deploy Edge Functions to Testing001 without explicit release approval.
- Never point Preview or local development at Testing001 once it is the live Production database.
- Never mutate the former Production backup.
- Do not migrate old Auth users into Testing001 without a separately reviewed identity migration plan.
- Keep this file and `DOCUMENTATION.md` / `docs/PROJECT-CONTINUITY/START-HERE.md` synchronized after each release milestone.


## Integration PR status — latest check

- Draft PR #290: https://github.com/bhavishyacodz/Company-001/pull/290
- Head: the latest commit on `release/company-001-production-integration-20261113` (see PR #290 for the live SHA).
- The integration branch now includes `main` as an ancestor; GitHub compare reports 2,106 commits ahead and 0 behind. The PR is mergeable but remains Draft.
- GitHub Actions reported immediate failures for the Build Company-001 and Local privacy integration workflows on the latest PR commit (both completed within seconds). No useful step/log detail was available through the current integration. Do not treat these as successful checks; no local test/build suite was run in this session.
- PR #289 was closed as superseded; its six useful audit reports were selectively preserved on the integration branch.
- No production merge or deployment has occurred.


### Additional account-deletion guard integration

- Carried over PR #288's JWT-role-claim correction to `20261113110000_site_studio_asset_account_deletion_cleanup.sql`.
- Added release-invariant checks for the service-role-only ACL on `public.prepare_site_asset_deletion(uuid)`.
- This migration remains unapplied to Testing001. Its behavior and ACL must be verified in an isolated replay or controlled release test before Production application.


## Latest handoff update — Vercel Preview validation (13 November 2026, later session)

This addendum supersedes earlier statements above that the integration commit had not been built or tested. Earlier database inventory remains a historical snapshot; the user's current decision is that the existing Testing001 schema/data is sufficient for the intended release. Do not treat the seven additional branch migrations as mandatory for this deployment and do not apply them unless the user separately asks.

- User explicitly confirmed: “Nothing is missing whatever we have in testing 001 that is enough.” Proceed on the basis that Testing001 is the chosen, sufficient Production database. Do not apply the seven pending migrations as a release prerequisite.
- User explicitly prohibited GitHub Actions because the account's Actions limit is exhausted. **Do not trigger, rerun, or add GitHub Actions workflows.** Do not use CircleCI.
- Created a Vercel Preview deployment directly from the integration branch using the existing Git connection:
  - Deployment ID: `dpl_pYrkT28u1TSgcwbLLudHzGxWwbeZ`
  - Preview URL: https://company-001-iw5dwlh67-bhavishyacodzs-projects.vercel.app
  - Branch: `release/company-001-production-integration-20261113`
  - Exact commit: `f84fa6555f79e1dd76f8355454b8182b4a81dde5`
  - Final Vercel state: `READY`
- Vercel's build ran the repository's `prebuild` script: `npm run test:release && npm run test:site-studio`.
- Site Studio test output: **345 tests, 345 passed, 0 failed, 0 skipped, 0 cancelled**.
- Release invariant checks printed PASS for the executed checks, including routing, account boundaries, payment-evidence privacy, account deletion, suspension, and Site Studio isolation.
- Vite production build succeeded: 1,692 modules transformed; build completed and deployment reached READY. Vite emitted a non-blocking warning that the main JavaScript chunk is approximately 602 kB minified.
- This is a successful **Preview** build only. It is not a Production deployment and it does not prove live Google OAuth or all database-backed workflows.
- PR #290 remains open and Draft. Do not merge it until the next chat inspects the current diff/branch and performs a careful Testing001 compatibility review. Do not run Actions to validate it.
- The existing Production deployment remains the older main deployment at `71361a57d2f37774b26765eb64400266200e13a6` / `dpl_9qpXFoJfYLLHLtUYt4r44NFSRiZZ` (READY). The new integration Preview must not be mistaken for the live site.
- No Supabase schema/data/Auth/Storage mutation, Edge Function deployment, Google OAuth sign-in, PR merge, or Vercel Production deployment was performed in this session.

### Next actions

1. Inspect current PR #290 head and diff. Keep the branch and commit pinned; don't assume the SHA above remains latest if future commits exist.
2. Use Vercel Preview only (not Actions) for build verification. Do not trigger GitHub Actions or CircleCI.
3. Confirm Testing001's existing schema supports the app's current core Site Studio flows through read-only inspection and a carefully controlled authenticated smoke test. Do not apply the seven follow-up migrations just to satisfy a previous checklist.
4. Review Edge Function parity and OAuth provider/redirect configuration. Avoid redeploying functions or changing Auth settings without a specific reviewed need.
5. Verify whether the current production schema-readiness flag can safely be enabled against the existing Testing001 schema. Do not enable it merely to make the route appear available.
6. Once compatibility and smoke tests are satisfactory, update PR #290 out of Draft, merge to `main`, then deploy that exact `main` commit to Vercel Production. Verify the live domain and Testing001 connection after deployment.
7. Keep the former Production Supabase project `zkzgkovwktljfuuuhivk` untouched as backup.


## Production cutover — 13 November 2026 (authoritative latest status)

- PR #290 was merged into `main`. Merge commit: `ab0a1dafc8130e7f57766ce7a0e4de895707c27a`.
- Vercel Production deployment `dpl_DA2sKjSYacPEdT1pWWUKixjp23Er` reached **READY** from that exact `main` commit and owns the verified production alias `https://company-001.vercel.app`.
- Live homepage and `/studio` both returned HTTP 200 after the deployment.
- Vercel Production `VITE_SUPABASE_URL` and `SUPABASE_URL` point to Testing001 (`vctyqqzedytovfsayqae`). The Production `VITE_SUPABASE_PUBLISHABLE_KEY` matches Testing001's publishable key.
- `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true` is configured for the Production environment only.
- Three explicitly approved migrations were applied to Testing001 only: `20261113103611 site_studio_active_account_write_guards`, `20261113103616 site_studio_asset_account_deletion_cleanup`, and `20261113103621 block_active_account_writes_during_deletion`. Existing Site Studio base schema/data were preserved. The former Production Supabase project `zkzgkovwktljfuuuhivk` remains untouched.
- A direct Vercel Preview build of the release head reached READY; the prebuild ran `test:release` and `test:site-studio`, and release invariant checks passed. No GitHub Actions or CircleCI deployment was manually run; the obsolete deployment workflows were removed in the merged PR.
- **Not yet verified:** an actual Google OAuth sign-in and callback. The Google sign-in UI is in the deployed app, but provider configuration could not be read with the available Supabase connection and no interactive sign-in was performed.
- **Not deployed:** updated Supabase Edge Functions. Do not deploy the new account-deletion function until its remaining retry-resume schema dependency is separately reviewed and approved. Four additional branch migrations remain unapplied: finance FK indexes, suspended platform-owner review guards, generated-slug length correction, and post-Auth deletion resume. Do not apply them without separate approval.
- This deployment confirms the web app is live and the SPA routes serve successfully; it does not claim every authenticated workflow or Google OAuth is end-to-end verified.
