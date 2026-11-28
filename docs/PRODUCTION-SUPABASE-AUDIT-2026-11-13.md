# Production Supabase Audit — 13 November 2026

## Scope and safety

This checkpoint records a read-only audit of the Production Supabase project and the subsequent repository-only account-deletion hardening.

- Production database project: Company-001 Production.
- Production migration ledger at audit time: 36 applied migrations; latest `20261104150000`.
- No Production SQL writes, migrations, Auth mutations, Storage mutations, Edge Function deployments, or Vercel Production deployments were performed during this work.
- Testing001 was not accessed or used.
- Keep all Production migrations and deployments blocked until the user explicitly approves the exact release scope.

## Production database snapshot

Read-only counts at audit time:

| Resource | Count |
|---|---:|
| Auth users | 7 |
| Profiles | 7 |
| Organiser workspaces | 5 |
| Events | 4 |
| Organiser applications | 6 |
| Registrations | 0 |
| Payment evidence records | 0 |
| Consultation requests | 0 |
| Organiser-event access grants | 0 |
| Platform finance entries | 0 |
| Registration rate-limit rows | 2 |
| Platform storage settings rows | 1 |
| Storage objects | 0 |

Additional integrity checks:

- Database size approximately 13 MB.
- All 19 existing public foreign-key constraints are validated.
- Every Auth user has a matching profile; no orphan profiles were found.
- All 12 existing public application tables have RLS enabled.
- No public views or materialized views were found.
- No anonymous-executable public RPCs were found at audit time.
- The existing `payment-evidence` bucket is private, with a 3 MiB per-bucket limit and JPEG/PNG/WebP allowlist.
- No Production application tables or Auth users were changed.

## Security and performance findings

1. Supabase security advisor reports leaked-password protection disabled. This needs an Auth dashboard configuration change and verification before release.
2. Three foreign keys lack covering indexes:
   - `platform_finance_entries.organizer_id`
   - `platform_finance_entries.recorded_by`
   - `platform_storage_settings.updated_by`
3. Five indexes are reported unused. Do not drop them solely due to low traffic.
4. Supabase reported no health advisories at audit time.
5. Four callable SECURITY DEFINER routines were reviewed. Their bodies contain role/ownership checks; do not revoke their grants blindly.
6. The helper name `private.is_platform_owner_aal2()` is historical. Migration `20261101090000_owner_password_only_login.sql` intentionally changed it to check only the trusted owner role, not JWT AAL2/MFA. This is a deliberate password-only King Login decision, not database drift. Do not restore MFA enforcement without user approval.
7. The account-management and account-deletion Edge Functions depend on `ALLOWED_ORIGINS` configuration. Verify that the Production Vercel origin is present; secret values were not inspected.
8. The account-management Edge Function checks the trusted owner profile role. It does not enforce AAL2; this matches the documented password-only owner decision. Consider requiring recent password reauthentication for destructive owner actions as a separate hardening improvement.

## Existing account-deletion workflow

The existing retry-safe deletion workflow:
- Creates a private deletion job.
- Collects private payment-evidence object paths.
- Deletes related relational records transactionally.
- Removes payment-evidence Storage objects in batches.
- Clears the deletion job only after Storage cleanup.
- Deletes the Auth identity last.
- Preserves retry state when Storage or Auth deletion fails.

The original workflow did not account for the new public `site-studio-assets` bucket introduced by the pending Site Studio migrations. Without a fix, deleting an account after Site Studio is deployed could leave public assets behind after Auth deletion cascades away the project rows.

## Repository-only fix prepared

The draft PR now includes an additive migration and Edge Function helper changes:

- Migration: `20261113110000_site_studio_asset_account_deletion_cleanup.sql`.
- Adds `site_asset_paths text[] NOT NULL DEFAULT '{}'` to `private.account_deletion_jobs`.
- Adds service-role-only `public.prepare_site_asset_deletion(uuid)`, with an empty `search_path`, which collects only `site-studio-assets` objects whose first path segment belongs to a project owned by the target account.
- The shared account-deletion helper now removes both `payment-evidence` and `site-studio-assets` objects in batches of 100 before clearing the job and deleting Auth.
- Deno tests now cover both buckets, retry/failure handling, malformed manifests, and batch limits.
- The Site Studio pgTAP security test includes catalog assertions for the new function and its service-role-only grant.
- The release invariant script now requires the new cleanup routine and tests.

These changes exist only on the draft branch. They have not been applied to Production or deployed to the Production Edge Function.

## Site Studio migration status

At the earlier dry-run checkpoint, Production had 36 applied migrations and ten pending Site Studio migrations. The account-deletion cleanup migration made eleven pending migrations at the user's last dry-run. The subsequent FK-index and suspended-owner review migrations raised the branch to thirteen; the new account-deletion write-lock migration raises the current expected count to fourteen. A fresh remote dry-run is mandatory:

- Nine Site Studio foundation migrations.
- One active-account write-guard migration.
- One Site Studio asset account-deletion cleanup migration.
- One additive performance migration adding indexes for `platform_finance_entries.organizer_id`, `platform_finance_entries.recorded_by`, and `platform_storage_settings.updated_by`.
- One suspended-platform-owner review RPC guard migration.
- One account-deletion write-lock migration that makes users with a pending deletion job inactive.

The remote dry-run must be repeated after the latest branch head is pulled. No pending migration has been applied.

Static review also noted:
- The Site Studio asset bucket is intentionally public-read, with owner-scoped upload/delete policies and a 5 MiB bucket limit.
- Repository `supabase/config.toml` has a 3 MiB global Storage limit; verify the actual Production project-level limit before promising 5 MiB uploads.
- Site Studio slug generation can produce a slug longer than the enquiry RPC's 80-character input cap for very long project names; correct or constrain this before release.
- Public enquiry rate limiting is 20 submissions per project per minute.
- The public enquiry migration grants anon usage on `private` to support its invoker wrapper. The repository API schema list excludes `private`; retain that boundary and review before changing exposed schemas.

## Branch and PR checkpoint

- Branch: `security/site-studio-active-account-guards-20261113`.
- A prior recorded HEAD was `29e8188763e1ff48507230d4fcb296621a031588`; later security fixes and test/documentation updates have advanced the branch.
- Draft PR: [#287 — Harden Site Studio account boundaries and asset deletion](https://github.com/bhavishyacodz/Company-001/pull/287).
- PR remains Draft, open, unmerged, and based on `release/site-studio-schema-20261113`.
- User last confirmed pulling through `f8043d61`; subsequent account-deletion lock and release-contract commits still need to be pulled locally.
- Earlier local checkpoint: release checks passed, 341 Site Studio tests passed, and `npm run build` succeeded. Those checks predate the latest account-deletion changes.
- New Deno tests and pgTAP suite have not been run. Docker and Deno are unavailable in the current Android/Termux environment.
- Last READY Preview deployment is for the earlier commit `6ca9909d03ccf60e26fa80567d0ff18ad1c4e782`, not the latest branch head.

## Next actions

1. Pull the latest branch and run `supabase db push --dry-run --remote`; verify exactly fourteen expected pending migrations and no unexpected changes.
2. Run `npm run test:release` and `npm run test:site-studio` against the latest checkout.
3. Run the Deno account-deletion tests and pgTAP suite in an isolated local environment when available. Do not substitute Production or Testing001.
4. Add real authenticated-session tests for active/suspended users across Site Studio create/save/publish/unpublish, RLS reads/writes, and Storage upload/delete.
5. Verify Auth leaked-password protection, Production `ALLOWED_ORIGINS` secrets, global Storage limits, and a current backup/restore point.
6. Review the exact SQL and deployment order.
7. Obtain explicit approval for the exact Production migration and Edge Function deployment scope.

**No Production migration, Edge Function deployment, or Vercel Production deployment is approved by this checkpoint.**


## Follow-up verification after the 11-migration dry-run

The user pulled branch commit `9f835cf90159169abacd071013e25e0b66d4247f` and ran `supabase db push --dry-run --remote` against Production. The CLI listed exactly the expected eleven migrations, from `20261111014424` through `20261113110000`, and explicitly stated that no migrations would be pushed. The Production ledger remains at 36 applied migrations; no schema change occurred.

### Plan and backup limitation

The Supabase organization is on the **Free** plan. Supabase's current backup documentation states that automated daily database backups are provided on Pro, Team, and Enterprise plans; Free projects should create and retain their own off-site backups. Therefore, there is no confirmed managed daily restore point for this Production project.

A full encrypted logical Production backup was subsequently created, checksum-verified against the off-site Dropbox copy, and its archive/decrypted stream passed `pg_restore --exit-on-error --file=/dev/null` validation. An isolated restore test is still outstanding; do not treat archive validation as a proven restore. Supabase database dumps do not include Storage object bytes; those require a separate object backup. At the earlier audit, Production had zero Storage objects, but this must be rechecked immediately before release.

References:
- Supabase Database Backups: https://supabase.com/docs/guides/platform/backups
- Supabase CLI db dump: https://supabase.com/docs/reference/cli/supabase-db-dump

### Current deployed Edge Function versions

Read-only Production function inspection confirmed:
- `delete-account`: ACTIVE, version 6, JWT verification enabled.
- `manage-user-accounts`: ACTIVE, version 6, JWT verification enabled.
- Both deployed bundles still contain the old shared deletion helper that removes `payment-evidence` only.
- The repository branch contains the new two-bucket helper, but neither Production Edge Function has been redeployed.

This is not a live data leak while Site Studio tables/bucket are absent. It is a strict launch dependency: deploy updated `delete-account` and `manage-user-accounts` bundles containing the new helper before enabling Site Studio account asset uploads. The new helper calls `prepare_site_asset_deletion(uuid)`; until the matching migration exists, it fails closed after preparing the existing deletion job and does not proceed to Auth deletion. A safe coordinated rollout is to deploy the fail-closed function bundles first, then apply the database migrations, then verify the RPC and both deletion flows before opening Site Studio to users. The actual production deployment remains unapproved.

### Current Supabase advisors

Fresh read-only advisor results:
- Security: one INFO finding for `private.account_deletion_jobs` having RLS enabled without policies. Client roles have no table privileges; access is intentionally mediated through service-role-only SECURITY DEFINER routines. Keep this as a documented intentional boundary; do not add broad client policies.
- Security: four WARN findings for authenticated execution of SECURITY DEFINER functions. These are intentional RPCs with internal authorization checks; do not revoke access without reviewing the app call sites and function bodies.
- Security: leaked-password protection remains disabled. This requires an Auth Dashboard setting change and post-change verification.
- Performance: three unindexed foreign keys remain: `platform_finance_entries.organizer_id`, `platform_finance_entries.recorded_by`, and `platform_storage_settings.updated_by`.
- Performance: five unused-index INFO findings exist. Given low table activity and no customer traffic, do not drop these indexes based only on advisor usage counters.
- Health: no health advisories were returned.
- Project remains `ACTIVE_HEALTHY`, PostgreSQL 17.11.0.003, Free plan.

### Migration SQL static review

The migration files were fetched from the exact release branch and statically inspected; the current branch has fourteen pending migrations after the additional review-RPC and deletion-lock migrations. No `DROP TABLE`, `DROP SCHEMA`, or `TRUNCATE` statements were found. The `DROP POLICY IF EXISTS` statements replace existing Site Studio policies as part of hardening; they are not table/data deletion. The public enquiry routine intentionally deletes only private rate-limit rows older than one day at runtime. The new account-deletion migration adds a NOT NULL text-array column with an empty default and a service-role-only function; it does not delete existing data.

### Remaining pre-release gates

1. Produce and verify an off-site logical database backup. Free plan does not supply daily managed backups; current local environment lacks Docker for the documented Supabase CLI dump.
2. Enable leaked-password protection in Auth settings.
3. Add and verify the three missing foreign-key indexes through a reviewed additive migration.
4. Deploy updated `delete-account` and `manage-user-accounts` functions with two-bucket cleanup as part of the approved release sequence.
5. Reconfirm `ALLOWED_ORIGINS`, actual global Storage upload limit, and bucket configuration.
6. Run the full test suite and the updated Deno/pgTAP tests in an isolated environment.
7. Re-run the exact remote dry-run immediately before any approved migration.
8. Obtain explicit approval for the exact migration and Edge Function deployment sequence.

No Production writes or deployments were performed during this follow-up.


### Follow-up: additive Production foreign-key index migration

After confirming the three advisor findings against Production's live catalog, an additional repository-only migration was added:

- `20261113120000_add_platform_finance_fk_indexes.sql`.
- Adds `platform_finance_entries_organizer_id_idx`.
- Adds `platform_finance_entries_recorded_by_idx`.
- Adds `platform_storage_settings_updated_by_idx`.
- Each index is created with `IF NOT EXISTS` inside a transaction.
- The affected tables are currently tiny; no data is modified.
- A release invariant now checks all three index definitions.

The branch now contains **fourteen** pending migrations newer than Production's latest applied version. The user's last confirmed dry-run predates the later additions; the next dry-run must show fourteen expected entries. No Production migration has been applied.


### Follow-up: owner-review grants and account-deletion race hardening

The latest branch-only review confirmed that the original migrations explicitly grant the two review RPCs to `authenticated` and revoke `public`/`anon`. The existing effective `service_role` EXECUTE privilege is also preserved by the current Supabase function ACL/default-privilege behavior. The November 13 replacement migration keeps that effective access intact without adding a new explicit `service_role` grant; pgTAP asserts that the effective privilege remains available.

A second review found a race in the Site Studio asset cleanup flow: an account could remain active while Storage paths were being collected and removed, allowing a concurrent upload before Auth deletion. The branch now adds `20261113140000_block_active_account_writes_during_deletion.sql`, which makes `private.is_active_account()` return false while a row exists in `private.account_deletion_jobs`. The shared Edge Function helper now retains that job until Auth deletion is confirmed, then clears it. Deno and pgTAP tests were updated, and release-contract checks now target the actual current migration filenames.

These changes are repository-only and remain untested in a live database/runtime. They have not been applied to Production or Testing001. The current fourteen-migration set requires a fresh dry-run and isolated migration replay before any release approval.
