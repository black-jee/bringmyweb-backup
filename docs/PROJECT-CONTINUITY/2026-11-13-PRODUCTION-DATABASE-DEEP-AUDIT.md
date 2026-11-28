> **Historical audit snapshot (13 November 2026).** This report was prepared before the Option B database cutover and refers to the former Production project (`zkzgkovwktljfuuuhivk`) unless otherwise stated. That project is now retained as an untouched backup. Treat these findings as historical evidence about that backup, not as current Testing001 status; refresh the audit before acting on either database.

# Production Database Deep Audit — 13 November 2026

Project: `zkzgkovwktljfuuuhivk` (Production)
Branch context: `work/template-factory-foundation-20261111`
Scope: read-only PostgreSQL catalog, RLS, grants, data-integrity, trigger and RPC inspection.

## Executive result

No Production SQL, migration, data, Auth, Storage, or Edge Function mutation was performed during this audit. Existing records were preserved. The database remains reported ACTIVE_HEALTHY.

## Verified positive controls

- All 12 inspected `public` application tables and the private account-deletion queue have RLS enabled (13/13).
- Seven relationship-integrity checks returned zero orphan or mismatched records across registrations/events, payment evidence/registrations, events/organizers, organizers/profiles, and profiles/Auth users.
- No unvalidated constraints were found in the inspected schemas.
- Payment evidence bucket remains private; its current metadata reports a 3 MB upload limit and JPEG/PNG/WebP allowlist.
- The four advisor-flagged SECURITY DEFINER RPCs have an empty function search_path and deny `anon` execution. Their current grants allow `authenticated` execution. Do not blindly revoke this permission.

## SECURITY DEFINER RPC review

1. `provision_organizer_template_draft`: requires an authenticated UID, active account, non-owner organiser profile, fixed supported template key, bounded request ID and JSON object, allowlisted fields, valid title/currency/branding; rejects suspended or non-approved existing workspaces; uses deterministic request slug and writes audit metadata.
2. `review_event_publication`: requires `private.is_platform_owner_aal2()`, accepts only approved/rejected, locks a pending-review event, updates publication state and writes an audit record.
3. `review_organizer_application`: requires platform-owner check, accepts only approved/rejected, locks a pending application, validates public slug before workspace creation and writes an audit record.
4. `review_registration_payment`: requires sign-in, excludes platform owner, checks organiser ownership and approved status, rejects not-required or invalid transitions, requires evidence for approval, updates registration/evidence in one transaction and writes an audit record.

Catalog verification: `search_path=""`; `anon EXECUTE=false`; `authenticated EXECUTE=true` for all four. Application runtime negative/positive authorization tests remain outstanding.

## Organiser activation behavior — migration history traced

The live `public.auto_activate_organizer_application()` trigger function was compared with repository migrations:
- `20261027131918_restore_manual_organizer_approval` removed automatic activation and restored pending submissions.
- Later `20261028045634_instant_organizer_workspace` explicitly reintroduced automatic activation and the corresponding insert policy.
- The live trigger currently matches the later instant-workspace behavior: new applications are marked approved and an approved workspace is created automatically. This is not an accidental drift from the latest migration; it is the later recorded product behavior.
- Existing organiser/application rows were not modified by this audit.

Do not silently revert this business rule. If the product should return to manual owner approval, that requires an explicit product decision and a reviewed coordinated migration (trigger + insert policy + workspace creation path + UI expectations).

## Findings requiring separate reviewed remediation

### Anonymous column-level exposure

The current RLS policies correctly restrict anonymous rows to published events and approved organisers. However, table-level SELECT grants mean RLS does not restrict which columns can be selected from those permitted rows. Candidate sensitive columns include:
- `events.review_note`
- `organizers.owner_user_id`
- organiser plan/quota and activation metadata

The public event route was inspected and selects an explicit public event projection plus organiser `slug,display_name,status`. This supports a least-privilege column grant design, but all other public query paths and PostgREST relationship behavior must be enumerated and tested before applying a revoke/grant migration. No grants were changed.

### Foreign-key indexes

Three missing covering indexes remain:
- `platform_finance_entries.organizer_id`
- `platform_finance_entries.recorded_by`
- `platform_storage_settings.updated_by`

The index migration `20261112100000_index_finance_and_storage_foreign_keys` remains explicitly excluded from the nine-migration approval. Do not add it to the Site Studio dry-run. Prepare/validate it as a separate later release. Five unused-index notices are observational only; do not drop indexes on that basis.

### Auth leaked-password protection

Supabase security advisor reports leaked-password protection disabled. The connected Production organisation is on the Free plan; current Supabase feature documentation places leaked-password protection behind a paid plan. Do not claim it is enabled or attempt unsupported configuration changes. Recheck plan/feature availability if billing changes.

### SECURITY DEFINER advisor notices

The four warnings are not proof of an authorization bypass. Keep authenticated EXECUTE until real application-flow and negative-authorization tests prove a safer replacement. Empty search_path and denied anon execution are already verified.

## Migration boundary

Production still has 37 recorded migrations. The nine approved Site Studio versions are pending. The two explicitly excluded migrations remain excluded:
- `20261112100000_index_finance_and_storage_foreign_keys`
- `20261112150000_require_active_owner_for_review_rpcs`

Do not apply any migration using MCP `apply_migration`, manually edit the migration ledger, reset the database, or repair history. The exact nine-version, authenticated Supabase CLI dry-run/apply path remains a separate release blocker.

## Next safe work

1. Enumerate all anonymous public event/organiser query paths and produce a complete column allowlist.
2. Build a separate, reviewed migration for column-level anonymous grants; test anonymous public page and authenticated dashboard access on an isolated database before Production.
3. Keep the current automatic organiser activation behavior until product owner explicitly changes it.
4. Prepare the three-index migration separately from the nine Site Studio migrations.
5. Run real positive/negative RPC, suspension, cross-organiser and Storage API tests with test identities.
6. Establish a supported version-preserving Supabase CLI execution route for the nine approved Site Studio migrations.

## Evidence limitations

Catalog and SQL inspection proves declared policies/grants and relational consistency, not behavioral isolation for every HTTP request. Edge Function ACTIVE status is not an HTTP smoke test. No browser login, organizer dashboard, public upload, enquiry or end-to-end workflow was executed in this audit.


## Follow-up: exact anonymous column grants and views

A catalog query of `information_schema.column_privileges` confirms that role `anon` currently has SELECT on every column of both publicly readable tables:
- `public.events`: includes `review_note`, as well as `organizer_id`, publication metadata and all public-rendering fields.
- `public.organizers`: includes `owner_user_id`, plan/quota fields, and public profile fields.

This confirms the exposure is not hypothetical: RLS restricts the rows, but does not prevent selection of these columns for rows visible under the anonymous policies. No anonymous SELECT grant was found for other application tables in the earlier table privilege inventory. No public-schema views were found, so there is no current public view bypass to remediate.

The public event route in `src/main.jsx` was inspected. Its current projection is limited to event fields used to render the published event page, plus the embedded organiser fields `slug,display_name,status`; it filters on event slug/status and organiser slug/status. The eventual least-privilege grant must also account for join/filter columns (notably event `organizer_id` and organiser relation key) and must be verified through the actual PostgREST endpoint before Production. Because every public query path has not yet been exhaustively enumerated, no grant change was made.


## Follow-up: ownership and suspension helper review

Read-only definitions for the private authorization helpers were inspected:
- `private.is_active_account()` requires the current UID to exist in `auth.users`, not be currently banned, and not have `raw_app_meta_data.account_suspended='true'`.
- `private.is_organizer_owner()` requires an active account and a matching organiser owner UID.
- `private.can_access_event()` requires an active account, an approved organiser, and either direct ownership or an explicit organiser-event access row.
- `private.can_edit_event()` applies the same approved/active boundary and requires direct ownership or an explicit delegated `editor` access level.
- `private.is_platform_owner()` reads the trusted `profiles.platform_role='owner'` record for `auth.uid()`.
- `private.is_platform_owner_aal2()` currently delegates only to `private.is_platform_owner()`; it does not inspect JWT AAL or require MFA. The function name is therefore legacy/misleading. Prior project documentation records this as intentional under the password-only owner-login design. Do not claim this helper enforces MFA/AAL2. If MFA becomes a requirement, implement and behavior-test a separately reviewed policy change.

All inspected helper definitions are SECURITY DEFINER with `search_path=""`. This is a source/catalog review, not a substitute for positive and negative API tests using owner, organiser, delegate, suspended and unrelated identities.


## Follow-up: exact nine-migration execution path

The dedicated release branch `release/site-studio-schema-20261113` was inspected directly. It contains the nine approved Site Studio migration files and does not contain either excluded migration. Production's migration history currently contains the pre-Site-Studio baseline of exactly 37 versions (latest applied version: `20261104150000`).

The repository `package.json` does not include the Supabase CLI as a project dependency. The Supabase project config exists, but no local authenticated CLI execution context is exposed through the connected tools. Vercel's project environment inventory contains the expected Production Supabase URL/publishable key and backend runtime credentials, but no `SUPABASE_ACCESS_TOKEN`; the Vercel environment values were not decrypted or displayed. The Supabase CLI documentation confirms `supabase db push --dry-run` is the supported way to preview pending timestamped migrations, and the CLI requires an authenticated CLI session plus a linked project (or explicit database URL).

The available Supabase MCP `apply_migration` action accepts a migration name and SQL, but does not accept the original migration timestamp. It therefore cannot safely apply the nine timestamped files while preserving the repository migration IDs. No substitute path was used. Do not use `migration repair`, direct ledger edits, or reset commands. A supported authenticated CLI session is still required to run the exact dry-run and apply the nine migrations in order.


## Exact migration reconciliation — 13 November 2026

A fresh version-set comparison was performed across the GitHub release branch and both Supabase projects. Production has exactly 37 recorded versions, latest `20261104150000`. Testing001 has 53 recorded versions. All nine approved Site Studio migration versions are present in Testing001 and absent from Production. The release branch contains 46 migration files total and includes exactly those nine Site Studio versions; neither explicitly excluded migration is present. The separate security branch contains two additional proposals (`20261113120000` and `20261113130000`) and still excludes both disallowed migration files. No Production migration was applied.
