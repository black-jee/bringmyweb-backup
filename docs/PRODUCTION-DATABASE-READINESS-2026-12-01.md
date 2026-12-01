# Production database readiness — 1 Dec 2026

## Scope and evidence

Target: `bringmyweb-production`  
Project ref: `gttcbcmwibafbvkebhhh`  
Region: `ap-south-1` (Mumbai, India)  
PostgreSQL: 17.12.0.002  
Status at inspection: `ACTIVE_HEALTHY`  
Repository branch: `fix/razorpay-testing001-preview-cors`  
Inspected commit: `7ff6a9dded4b85658342a0bcc7ee54b0504a8707`

This is a read-only readiness snapshot. Project metadata, migration history, table inventory, and extension inventory were read through the connected Testing001 Supabase account. No SQL was executed against Production and no Production setting, migration, Auth configuration, Storage object, secret, or Edge Function was changed. The Primary Supabase connector was not used.

## Verified Production baseline

| Check | Result |
|---|---|
| Supabase project | Exists and is `ACTIVE_HEALTHY` |
| Region | Mumbai (`ap-south-1`) |
| PostgreSQL | 17.12 |
| Supabase migration ledger | Relation not present; no migrations installed |
| Application tables in `public` / `private` | 0 observed |
| Storage buckets | 0 |
| Auth users | 0 |
| Application data | None observed |

The platform-managed Auth, Storage, Vault, and other Supabase system schemas are present. Their existence does not mean the BringMyWeb application schema has been installed.

## Production is not launch-ready

The project is provisioned, but it is an empty database foundation. It does not yet contain the application's tables, private schema, policies, functions, triggers, application Storage buckets, or application migration history.

Do not set `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`. The current fail-closed setting should remain false until the database-level readiness contract and full verification are implemented.

## Migration integrity blockers

The repository contains 125 migration files at the inspected branch. They must not be blindly replayed into this empty Production project.

Known blockers from source and Testing001 reconciliation:

1. Testing001 has 131 migration-ledger entries, while the repository contains 125 migration files; the two histories are not interchangeable.
2. Only 55 entries were exact version-and-name matches in the prior reconciliation. Name-only matches are not proof of identical SQL.
3. Ten Testing001 ledger-only migration identities and four repo-only identities were identified in the prior audit.
4. Two historically applied migration bodies remain unrecovered; reconstruction notes are proposals, not exact recovered SQL.
5. Earlier migration sets contain duplicate version prefixes and order-dependent redefinitions of publishing, payment, and asset-readiness functions.
6. Some historical foundation migrations are esports/organizer-oriented and introduce objects that are not automatically appropriate as the first layer of a clean Site Studio Production database.
7. The active-account owner authorization correction and payment-evidence manual deletion lifecycle are repo-only at the time of the audit; they require dependency and replay validation before inclusion.

The detailed blocker register is maintained in `docs/SITE_STUDIO_MIGRATION_RELEASE_BLOCKERS.md`, `docs/SITE_STUDIO_HISTORICAL_MIGRATION_RECONSTRUCTION_PACKAGES_NOV30.md`, and the related migration reconciliation reports.

## Required Production build sequence

### Phase A — define the intended Production product surface

- Inventory all application modules, public RPCs, Edge Functions, scheduled workers, and Storage buckets required by the deployed frontend.
- Separate required production features from Testing001-only fixtures, demo data, Test Mode settings, and esports legacy functionality.
- Produce a dependency graph for tables, types, functions, triggers, policies, views, Storage policies, and Edge Functions.
- Define the one-time trusted first-owner bootstrap path. Public signup must never grant owner privileges.
- Preserve the current password-only owner decision only if that remains the explicit product policy; do not describe the legacy helper as enforcing MFA/AAL2.

### Phase B — construct a clean, provenance-aware baseline

- Do not edit old migration history to make it appear exact.
- Recover original applied SQL only from trusted source archives and verify byte-for-byte identity where possible.
- For unrecovered or incompatible historical state, write new forward-only baseline migrations with clear provenance; do not label reconstructions as recovered history.
- Resolve duplicate migration versions and dependency order before any replay.
- Keep Test Mode/demo fixtures out of Production.
- Ensure every exposed table has RLS and least-privilege grants; review views for `security_invoker`, SECURITY DEFINER functions, default ACLs, and function execution grants.
- Create a private installation-state record and database-side readiness predicate that defaults to pending and can only be marked ready by a trusted deployment principal.

### Phase C — validate before Production application

- Replay the exact candidate migration set against a disposable PostgreSQL 17 database.
- Run the full database contract and application regression suites.
- Run Supabase advisors and review every finding.
- Verify owner authorization, active-account enforcement, Auth profile provisioning, account deletion, payment evidence retention, idempotency, and lock ordering.
- Verify Storage buckets and policies from a clean state, including private asset delivery and the legacy-asset transition plan.
- Confirm no production secrets or Test Mode credentials are present in source, logs, or browser bundles.
- Produce a signed-off migration manifest with exact file hashes and ordered versions.

### Phase D — Production installation and release

- Back up the empty Production project before schema installation.
- Apply only the reviewed, replay-tested migration sequence.
- Verify migration ledger, object definitions, RLS, grants/default ACLs, Storage policies/buckets, and Edge Function parity.
- Configure Auth providers, redirect allowlists, email delivery, abuse protections, and owner bootstrap.
- Keep public publishing, paid checkout, and customer signup disabled until their respective smoke tests pass.
- Mark the database readiness state ready only after all checks pass.
- Keep the frontend Production schema-ready flag false until the database readiness check is independently verified.
- Run post-install read-only verification and retain evidence.

## Explicitly not done

- No Production migration or SQL write.
- No Production Auth or provider configuration.
- No Storage bucket creation, object copy, or visibility change.
- No Edge Function deployment.
- No secrets or environment-variable changes.
- No data copied from Testing001.
- No real payment or billing operation.
- No Production activation or frontend release.

## Immediate next engineering tasks

1. Finish a full source inventory of migration dependencies and the actual Production frontend/API surface.
2. Produce a clean baseline migration plan with explicit inclusion/exclusion decisions.
3. Draft the database privilege/default-ACL hardening migration and catalog tests.
4. Design and test the Auth profile trigger and trusted first-owner bootstrap.
5. Build and verify the database-side schema-readiness gate.
6. Prepare the isolated Production connection path. The current connected account list exposes Primary and Testing001, but no dedicated Production connector identity has been confirmed; do not use Primary as a substitute.

Production remains provisioned, empty, isolated, and intentionally not launch-ready.
