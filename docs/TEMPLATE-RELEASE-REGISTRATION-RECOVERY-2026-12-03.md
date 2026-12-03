# Template release-registration recovery — 2026-12-03

## Scope

This is a source-history recovery note for the two templates currently marked active in the frontend registry. It does not install, reconstruct, or authorize SQL.

## DIMW Universal Business

The repository's `docs/DIMW-UNIVERSAL-BUSINESS-TEMPLATE.md` implementation checkpoint records:

- Package: `tpl_dimw_universal_business_v1`
- Package version: `1.0.0`
- Document schema version: `1`
- Reported Testing001 registration migration: `20261123082410_register_dimw_universal_business_template_release`
- Reported Testing001 result: an active row for the exact package/version/schema tuple.

The checkpoint also records that the migration was applied and verified in Testing001. This is historical documentation, not a current live database read.

Recovery attempt on 2026-12-03:
- Inspected the `main`, `docs/site-studio-production-release-package`, `docs/site-studio-release-package-review`, `feat/public-template-gallery`, and `fix/launch-critical-safety-20261130` refs.
- Inspected the recursive Git trees of both documentation branches.
- Queried GitHub's path-specific commit history for the exact migration path and searched commit messages for the migration name.
- Inspected the commit lists for PRs #5, #6, and #7; none contains the missing registration migration.
- The migration SQL file is absent from those inspected trees; path-specific commit history and commit-message search returned no matching record. Fetching the exact path from the inspected refs returned not found.

**Conclusion:** the migration identifier and documented Testing001 outcome are recovered, but the original SQL body is not. Do not recreate SQL from the documented outcome or assume the Production database contains the row.

## LeadFlow Digital Agency

The repository's `docs/LEADFLOW-DIGITAL-AGENCY-TEMPLATE.md` checkpoint records:

- Package: `tpl_leadflow_digital_agency_v1`
- Package version: `1.0.0`
- Status: registered in the work branch.

The checkpoint does not identify a registration migration filename, commit, or SQL body. The inspected recursive trees contain no matching LeadFlow release-registration migration. The note says the full automated suite and Vite build were not executed for this package.

**Conclusion:** a historical statement says LeadFlow was registered in a work branch, but there is no recoverable migration artifact or independently verifiable database evidence in the inspected source. Treat its release as unverified.

## Safe next step

Keep both template creation actions disabled until the exact release rows are independently read from the intended database and reconciled with the package ID, version, and schema version. If the migration source is needed, recover it from a trusted backup/archive or the original work branch commit/object. Do not invent a migration, replay Testing001 SQL into Production, or enable a release flag based only on this note.

## Live database verification attempt

A read-only Supabase project metadata check was attempted against the dedicated Production project (`gttcbcmwibafbvkebhhh`) and Testing001 (`vctyqqzedytovfsayqae`) using the connected Supabase account. The connector returned a permission error before project details or database queries could be read. No SQL was executed and no database access was changed.

**Conclusion:** live `site_package_releases` rows could not be independently verified in this session. This is an access limitation, not evidence that either row is absent.

## Additional repository-wide branch inventory — 2026-12-03

A fresh GitHub API listing returned these 15 current branches: `docs/site-studio-production-release-package`, `docs/site-studio-release-package-review`, `feat/bringmyweb-public-homepage`, `feat/public-template-gallery`, `fix/launch-critical-safety-20261130`, `fix/pglite-test-dollar-quoting`, `fix/razorpay-testing001-preview-cors`, `fix/razorpaytesting001-preview-cors`, `fix/vercel-pglite-dollar-quoting-20261130`, `fix/ws-websocket-memory-exhaustion`, `main`, `review/site-studio-integrated-release-candidate`, `staging/ci20-security-fixes`, `staging/ci21-db-test-fixes`, and `staging/validation-fixes-20261130`.

The exact DIMW migration path was also fetched directly from `main` and `feat/public-template-gallery`; both returned GitHub 404/not found. GitHub commit search for `DIMW` and `leadflow` returned no matching commits. The current branch inventory contains no obvious surviving original template-work branch. This does not prove that unreachable Git objects, deleted branches, external archives, or database rows do not exist.

## State and next recovery route

After this documentation update, PR #7 head is `c0f45b262cc2a0372a020791dd750d1df573d008`; the PR is open, draft, unmerged, and reported non-mergeable. No tests, builds, Actions, deployment, database operation, or release-flag change was run as part of this follow-up.

The remaining useful recovery sources are an owner-provided original work-branch name/commit, a trusted repository backup/archive containing the migration files, or authorized read access to the relevant Supabase projects. Until one is available, keep both create actions fail-closed.

No SQL, database, Auth, Storage, Edge Function, environment variable, release flag, deployment, test run, or customer data was changed as part of this recovery.
