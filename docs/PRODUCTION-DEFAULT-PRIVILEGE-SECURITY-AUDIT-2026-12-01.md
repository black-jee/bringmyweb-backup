# Production and Testing001 default-privilege security audit

Status: read-only catalog evidence collected 2026-12-01. This report is a review artifact, not an instruction to run SQL directly. No privilege changes were applied.

## Targets inspected

- Production: `bringmyweb-production`, project `gttcbcmwibafbvkebhhh`, PostgreSQL 17.12.
- Testing: `Testing001`, project `vctyqqzedytovfsayqae`, PostgreSQL 17.11.
- Both projects were inspected read-only through the Testing001 Supabase connector identity. The Primary connector was not used.

## Production findings

Production currently has no application tables, functions, triggers, policies, or Storage buckets. However, its default ACL catalog already contains broad future-object grants:

| Object creator | Schema | New object type | Default grants to anon/authenticated/service_role |
|---|---|---|---|
| postgres | public | tables | ALL table privileges, including TRUNCATE and TRIGGER |
| postgres | public | functions | EXECUTE |
| supabase_admin | public | tables | ALL table privileges, including TRUNCATE and TRIGGER |
| supabase_admin | public | functions | EXECUTE |
| postgres | storage | tables | ALL table privileges, including TRUNCATE and TRIGGER |
| postgres | storage | functions | EXECUTE |

The Production catalog query returned these exact default ACL entries. This is a forward-looking risk even though the application schema is empty: future objects created by those roles can inherit grants before an application migration explicitly narrows them.

## Testing001 findings

A separate read-only check found authenticated effective TRUNCATE and TRIGGER privileges on:

- `public.organizer_event_access`
- `public.platform_finance_entries`
- `public.platform_storage_settings`

The Testing001 public-schema default ACLs for both `postgres` and `supabase_admin` also grant broad table privileges (including TRUNCATE and TRIGGER) and function EXECUTE to anon, authenticated and service_role.

These are separate projects and the Testing001 live findings must not be confused with Production's currently empty app schema. The default-ACL pattern, however, is present in both.

## Security implications

- RLS does not constrain table-level TRUNCATE or the ability to create triggers.
- RLS does not remove function EXECUTE inherited from default privileges.
- Revoking direct table grants after object creation is not a substitute for safe default ACLs: a later table or function can briefly or permanently inherit the broad defaults.
- Schema USAGE and object EXECUTE are separate privileges; review both for the `private` schema and its functions.
- Storage schema defaults are platform-managed and need a narrower, role-aware plan than application `public` schema defaults. Do not blindly revoke system schema grants.

## Recommended Production baseline controls

1. In the first application security migration, define safe default privileges for each actual migration object-creator role. Do not assume every migration runs as `postgres`; verify the deployed migration runner identity first.
2. For application `public` tables, remove inherited grants to anon/authenticated/service_role by default, then grant only the exact table/column operations required by the API and RLS policies.
3. For application `public` functions, revoke default EXECUTE from PUBLIC/anon/authenticated/service_role and explicitly grant each exposed RPC to the intended role. Functions called only by triggers or trusted backend paths should not be exposed to browser roles.
4. Create a dedicated `private` schema with no anon/PUBLIC usage; grant only the required usage to authenticated or service_role, and grant function EXECUTE individually.
5. Keep Supabase platform schemas (`auth`, `storage`, `realtime`, `extensions`, `graphql`, `vault`, `cron`) under a separately reviewed policy. Never blanket-change platform-owned default ACLs.
6. Add catalog regression tests for existing privileges and future-object defaults. Tests must fail if anon/authenticated gain TRUNCATE, TRIGGER, REFERENCES or unintended function EXECUTE on application objects.
7. Add explicit positive tests for intended public RPCs, public published-site read paths and authenticated owner RPCs so hardening does not accidentally break product workflows.

## Do not apply a blanket revoke blindly

The `supabase_admin` ACL entries can interact with platform migrations and dashboard-created objects. Before changing defaults, identify the migration execution role and distinguish application-owned schemas from Supabase-managed schemas. The clean Production baseline should own its application schemas and privileges from their first migration.

## Next implementation

Build a role matrix and executable catalog assertions into the disposable PostgreSQL 17 baseline test package. Then review the exact `ALTER DEFAULT PRIVILEGES` statements against the confirmed migration role and run the full application smoke suite. Do not apply any ACL changes to Production until the exact migration and its test evidence are reviewed.
