# Site Studio schema-readiness gate design — 29 Nov 2026

## Status

Design only. This document does not authorize or apply a database migration, policy change, Storage change, environment-variable change, payment operation, deployment, or merge.

Target inspected so far: Testing001 only (`vctyqqzedytovfsayqae`). Supabase Primary remains out of scope. Test Mode remains enabled. PR #2 remains draft/open/unmerged.

## Why a separate readiness gate is required

The current frontend gate (`VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY`) prevents the authenticated workspace from mounting when false. It is a build-time UI gate, not a database authorization boundary.

Testing001 currently has no dedicated schema-install readiness function. Existing functions named `site_preview_publishing_release_ready()` and `site_publication_release_ready()` verify release/entitlement/bucket conditions; they do not verify that the full Site Studio schema, RPC set, RLS policies, and Storage protections are installed.

Existing account safety is separate and must remain intact:
- `private.is_active_account_for_write()` takes the per-user advisory transaction lock, then checks suspension/deletion state.
- Owner write RPCs such as draft creation/save, privacy-config save, publish, and unpublish call that guard.
- That guard does not mean the schema is ready.
- Test Mode and publication enforcement settings are feature/release controls, not schema readiness.

## Proposed single source of truth

Introduce a private, singleton installation-state record and a narrowly scoped predicate, with the following conceptual contract:

- Private state fields: installation generation/version, state (`pending` or `ready`), expected migration-set fingerprint, verification timestamp, and an approval/change reference.
- Default state is `pending`; absence of the singleton row must fail closed.
- Only the database owner / approved deployment principal can transition the state to `ready`. No browser role may update the state.
- `private.site_studio_schema_ready()` is a stable, fail-closed predicate with an empty search_path. It reads only the private singleton state and returns true only for the approved generation/fingerprint.
- Do not use a public client-writable setting, a frontend environment variable, `public_enforcement_enabled`, Test Mode, or the publication release predicates as a substitute.
- The state should be marked ready only after ordered migration application, migration-ledger reconciliation, schema/policy/function/Storage verification, advisors, disposable replay, concurrency tests, and smoke tests all pass.

The exact table/function DDL and migration ordering are intentionally not authored yet. The duplicate migration timestamps and missing applied migration sources must be resolved before choosing a safe migration sequence.

## Enforcement points

### Authenticated owner RPCs

The database must reject new business writes when readiness is false. Add the predicate inside the actual mutation boundary, not only in the public wrapper or Edge handler:

- `private.create_site_draft_internal`
- `private.save_site_draft_internal`
- `private.save_site_privacy_config_internal`
- `private.publish_site_version_internal`
- `private.unpublish_site_internal`
- any support-ticket, entitlement, or other owner mutation RPC that writes Site Studio state.

Preserve the existing authentication, ownership, `is_active_account_for_write()`, revision, entitlement, and lock checks. The readiness predicate must not replace them.

### Direct authenticated table writes

The current browser has direct writes for:
- `site_projects.name` (rename UI; currently blocked because authenticated has no UPDATE privilege on the column/table despite an owner UPDATE policy);
- `site_form_submissions.status` (status-only inbox update; column-level privilege exists).

The schema-ready predicate must be part of both the USING and WITH CHECK clauses for direct UPDATE policies. Keep the column grants narrow. Do not grant broad UPDATE to fix rename; the preferred path is a dedicated owner-scoped rename RPC that checks account-active state and schema readiness, validates the name, takes the per-user lock through the established helper, and returns the changed row. Add a unique-slug/collision strategy only after tracing the current slug contract.

The admin `consultation_requests` inbox is a separate platform-owner control-plane path. Its authenticated role has only the status and confirmed-call-time column privileges, and its RLS policy checks the legacy-named `private.is_platform_owner_aal2()` helper. Applied migration `20261125192728_restore_password_only_owner_login` deliberately redefined that helper to be role-only; the chosen owner login model is password-only and does not require AAL2/MFA. Keep it distinct from customer-owned project writes and do not describe it as MFA-protected.

### Storage writes and deletes

- Direct browser uploads to `site-studio-assets` / `site-studio-assets-private` are INSERT operations through Storage RLS. Add schema readiness to the INSERT policy while preserving owner/project-folder and `is_active_account_for_write()` checks.
- Do not restore browser DELETE policies. Testing001 still has both authenticated delete policies, and authenticated has DELETE privilege on `storage.objects`; the pending source migration `20261129210000_site_studio_version_asset_delete_guard.sql` is therefore a real blocker.
- The upload path must remain no-upsert unless the policy/grants explicitly and safely support SELECT + INSERT + UPDATE. The current UI uses `upsert: false`.
- Account-deletion cleanup through its privileged persisted manifest is a recovery/cleanup path and must remain operable even when new Site Studio writes are pending.

### Provider/payment helpers and Edge handlers

- Edge readiness checks are useful for clear user-facing errors and to avoid unnecessary provider calls, but they are not the security boundary.
- Service-role RPCs must enforce readiness internally for new checkout/order creation and new provider-order initiation.
- The current provider claim/fail/unknown/attach helpers mutate payment rows but do not acquire the canonical per-user then project advisory locks or recheck account-deletion state. They must be redesigned/replaced only after the missing applied migration bodies are recovered and all caller semantics are tested.
- Keep the canonical lock hierarchy already established in the finalizer: identify immutable order owner/project without row locking; acquire per-user deletion lock; recheck active account/deletion job; acquire project-scoped lock; then lock/revalidate the order row. Do not lock the order first and then acquire user/project locks.
- Existing-order webhook/reconciliation paths need an explicit recovery policy. Do not blindly block settlement/reconciliation for already-created provider orders when readiness is pending; instead distinguish new order initiation from idempotent recovery of an existing order. This policy must be proven with tests and must preserve paid state, provider reference immutability, webhook idempotency, and account-deletion serialization.
- Public asset budget reservations are service-role mutations. Decide whether they are disabled with public delivery when schema readiness is pending or treated as narrowly scoped delivery accounting. Do not disable cleanup/pruning or entitlement expiry indiscriminately.

### Public submissions

Public enquiry, review, and form submissions are database writes exposed through anon/authenticated RPCs. Their mutation internals must have an explicit readiness decision too. Read-only published-site rendering and public review listing can remain read-only, subject to their existing publication/entitlement gates.

## Confirmed live-state details informing this design

Read-only Testing001 checks established:

- No dedicated schema-install readiness function exists. The two existing release-readiness functions only test publication/bucket configuration.
- `private.is_active_account_for_write()` takes the per-user advisory transaction lock and then calls `private.is_active_account()`, which rejects suspended users and users with an account-deletion job.
- Current provider helper bodies are service-role-only SECURITY DEFINER functions with empty search_path, but they do not use that canonical per-user/project lock protocol.
- Authenticated has no UPDATE privilege on `site_projects.name`; the workspace's direct rename UPDATE is blocked.
- Authenticated has only column-level UPDATE on `site_form_submissions.status`; its current live RLS policy lacks `is_active_account_for_write()`.
- Authenticated has SELECT/INSERT/UPDATE/DELETE on `storage.objects`; both Site Studio DELETE policies and both upload policies still exist in Testing001.
- The 29 Nov source migrations removing the Storage delete policies and adding the form-submission deletion barrier are not in the live migration ledger.
- `save_site_privacy_config`, draft create/save, publish and unpublish public wrappers delegate to private SECURITY DEFINER internals. Those internals preserve account-deletion locking but have no separate schema-ready check.

Detailed fingerprints, ACLs, and policy output are recorded in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`.

## Verification gates before any live approval request

1. Recover exact source bodies for applied migration versions `20261127050231` and `20261128064423`; do not substitute validation proposals as applied migration history.
2. Resolve duplicate timestamp groups and the full dependency graph without editing already-applied migration history.
3. Complete the all-106-migration source scan and full Site Studio UI/Edge mutation inventory.
4. Implement candidate changes on a disposable database only; test fresh ordered install and upgrade from the exact supported baseline.
5. Add contract tests proving readiness=false denies every new mutation at RPC, RLS, Storage INSERT, and Edge entrypoints; reads remain available; account-deletion cleanup and approved recovery/maintenance paths still work.
6. Add two-session concurrency tests for account deletion versus draft save, rename, inbox status, asset upload, provider attach/fail/unknown, payment finalization, webhook replay, and expiry.
7. Verify no authenticated Storage DELETE policies remain, rename works only through the intended narrow owner boundary, status updates remain column-limited, and all privileged functions retain strict ACL/search_path.
8. Run Supabase advisors, full tests, disposable replay, and read-only Testing001 post-install verification. Only then prepare a separate explicit approval request for Testing001 SQL installation.
9. Keep `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=false` until database readiness is verified. A later deployment (Vercel or Render) still requires separate user approval; do not use Render automatically.
