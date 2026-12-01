# Production Site Studio core schema and release seed

Status: candidate schema package, not a Supabase migration and not applied to any hosted database.

## Candidate install order

1. `supabase/production-baseline/001_identity.sql`
2. `supabase/production-baseline/002_account_state.sql`
3. `supabase/production-baseline/003_site_studio_core.sql`
4. `supabase/production-baseline/004_active_package_releases.sql`

The first four files create the Auth-linked member identity, account suspension/deletion barrier, core Site Studio relational objects and the current active package release allowlist.

## Core tables

| Table | Purpose | Critical constraints |
|---|---|---|
| `site_package_releases` | Versioned template release allowlist | package ID/version/schema composite PK |
| `site_projects` | User-owned website projects | Auth owner FK; unique public slug; composite project/owner key |
| `site_drafts` | Mutable working document | one per project; positive revision; package release FK; composite project/owner FK |
| `site_versions` | Immutable publish snapshots | positive version number; unique project/version; composite project/owner and package FKs |
| `site_publications` | Current public version pointer | composite FK ensures version belongs to same project and owner |
| `site_enquiries` | Public visitor enquiries | bounded fields; at least email or phone; composite project/version/owner FKs |

The composite owner/version foreign keys are an intentional strengthening over the historical schema: they prevent a draft, publication pointer or enquiry from being attached to another account's project/version by supplying mismatched IDs.

Every table has RLS enabled and FORCE RLS. No browser or service-role table grants and no policies are created by this module. It fails closed until a separate reviewed policy/RPC module is installed. This is deliberate: do not expose raw owner or public data as a side effect of creating the tables.

## Active template release seed

The current frontend registry contains nine packages, but only two are marked active. The seed file inserts only:

- `tpl_dimw_universal_business_v1`, version `1.0.0`, schema `1`
- `tpl_leadflow_digital_agency_v1`, version `1.0.0`, schema `1`

The seven retired packages are not seeded. The seed uses `ON CONFLICT DO NOTHING` so replaying the seed cannot silently reactivate a release that an operator later deactivated.

## Required next work

- Build the owner/public RLS and explicit grant module.
- Build narrowly scoped RPCs and pin SECURITY DEFINER search paths.
- Add immutable-version protections and publication transaction/locking rules.
- Add forms/privacy/enquiry retention and abuse controls.
- Add private Storage bucket and policy setup with migration-owner role verification.
- Replay all four candidate modules on clean PostgreSQL 17 and extend tests to cover role boundaries, cross-owner access, publication consistency and API exposure.
- Verify default ACL creator roles before defining a safe default-privilege migration.

No Production DDL, Storage, Auth, secrets or deployment settings have been changed.
