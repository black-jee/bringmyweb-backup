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

No SQL, database, Auth, Storage, Edge Function, environment variable, release flag, deployment, test run, or customer data was changed as part of this recovery.
