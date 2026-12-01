# Production account-state and deletion-barrier design

Status: forward-only baseline candidate; not an installed migration.

## Files

- `supabase/production-baseline/001_identity.sql`
- `supabase/production-baseline/002_account_state.sql`
- `tests/production/identity-profile-provisioning-pglite.test.ts`

## Account-state contract

The account is considered active only when all of these are true:

1. The Auth user exists.
2. `auth.users.banned_until` is absent or has expired.
3. `raw_app_meta_data.account_suspended` is not the string `true`.
4. No row exists in `private.account_deletion_jobs`.

The client cannot update `raw_app_meta_data` or the deletion job through this schema. Suspension must be performed by a trusted server/admin path, not a profile field.

## Write serialization contract

`private.is_active_account_for_write()` takes a per-user transaction advisory lock using:

```sql
pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0))
```

It takes the lock before checking active state. Every operation that mutates owner-scoped Site Studio data and every account-deletion preparation path must use the exact same lock expression and hash seed. This serializes an in-flight write against deletion preparation and prevents new writes while the durable deletion row exists.

The helper is volatile and transaction-scoped; do not mark it stable or replace the lock key without a coordinated migration and concurrency tests.

## Durable deletion manifest

`private.account_deletion_jobs` stores both payment-evidence paths and Site Studio asset paths. The table intentionally has **no foreign key to `auth.users`**. Its row must survive Auth deletion so a failed Storage cleanup can be retried after the Auth identity is gone. A cascading FK here would silently destroy the recovery manifest and is expressly prohibited.

The row is private, RLS-enabled and FORCE RLS-enabled, has no browser policies, and has no direct table privileges for anon, authenticated or service_role. Trusted SECURITY DEFINER RPCs and service-side routines are the only intended access path.

The baseline candidates do not yet include the destructive deletion RPCs. The historical `prepare_account_deletion` implementation is esports/organizer-specific and must not be copied into this Site Studio-only baseline. Before adding the clean deletion workflow, design and test a new ordered orchestration for:
1. Acquire owner advisory lock and create the durable deletion barrier.
2. Collect payment evidence and both legacy/private Site Studio asset manifests while rows still exist.
3. Commit the durable manifest and barrier.
4. Remove Storage objects and record a verifiable cleanup receipt.
5. Delete Auth identity only after successful object cleanup.
6. Confirm Auth absence under the same advisory lock.
7. Clear the durable deletion barrier only after both Auth absence and Storage cleanup receipt are verified.
8. Preserve a service-only recovery path when any post-Auth step fails.

## Privilege details

- Authenticated users need `USAGE` on `private` to invoke the two narrowly granted account-state helpers from RLS policies and SECURITY DEFINER application routines.
- This does not expose the `private` schema through PostgREST. It must remain absent from the API exposed-schema list.
- Only authenticated receives EXECUTE on the account-state helpers.
- No anon or service_role EXECUTE grant is made for these user-context helpers.
- No browser or service_role receives direct table access to the deletion manifest; trusted database-owner routines are expected to access it.

## Verification

The isolated PostgreSQL contract test now checks:

- Signup creates a member profile and ignores role/admin metadata.
- Authenticated users can read only their own profile.
- The profile trigger function is not directly executable by browser roles.
- Active accounts pass the read/write checks.
- Suspended and banned accounts fail active-account checks.
- A pending deletion manifest blocks both active and write checks.
- The deletion job survives deletion of the corresponding Auth row.
- Browser/service roles cannot directly read the deletion manifest.
- The deletion manifest is RLS-enabled and FORCE RLS-enabled.

This is still a candidate module. It must be integrated with the complete Site Studio baseline, actual Supabase role/default-ACL verification, Storage bucket policy tests and the final deletion orchestration before Production installation.
