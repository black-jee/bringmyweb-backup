# Production asset entitlement integration audit — 2026-12-01

Status: source audit only. No database changes, deployments, release-flag changes, or payment actions were performed.

## Finding

The current `supabase/functions/site-public-asset/index.ts` calls these database RPCs:

- `site_public_asset_delivery_is_enabled()`
- `site_project_has_preview_entitlement(p_project_id)`
- `reserve_site_public_asset_request_budget(...)`
- `reserve_site_public_asset_bytes(...)`

The clean Production baseline currently contains modules 001–009. Module 008 supplies the two budget RPCs. No baseline module defines either asset release gate or an entitlement predicate.

A search of the checked-in historical migration sources on this branch found `public.site_project_has_public_entitlement(uuid)`, but did **not** find a definition of `site_project_has_preview_entitlement(uuid)`. The latter is therefore an unresolved RPC contract, not a recoverable historical function body.

## Canonical historical entitlement behavior

The historical `site_project_has_public_entitlement(uuid)` implementation in `20261128190836_site_studio_public_entitlement_enforcement.sql`:

1. Rejects null project IDs.
2. Requires the project to exist and have status `published`.
3. Requires a published publication row whose owner matches the project and whose version belongs to the same project and owner.
4. When `public_enforcement_enabled` is false, preserves historical public access after those structural checks.
5. When enforcement is enabled:
   - `legacy_review` remains readable pending a grandfathering decision.
   - `trialing` requires a valid immutable 24-hour trial window that has not expired.
   - `active` requires payment evidence, a valid future billing period, no subscription ID, and both one-time order and payment references.
   - `grace` requires the same one-time payment evidence and a future grace deadline.
   - Other, malformed, unknown, or missing states fail closed.

This is the closest source-backed entitlement contract for the public asset proxy because the Edge Function independently requires a published project, published publication, and published-version asset membership. It is **not** safe to silently rename this function or equate it with a separate Preview entitlement without confirming product semantics.

## Private asset release-gate mismatch

Historical migration `20261128192904_site_studio_private_asset_release_gate.sql` defines `public.site_public_asset_delivery_is_enabled()`, but it joins the bucket ID `site-studio-assets` (legacy public bucket). The clean Production baseline deliberately creates `site-studio-assets-private` only.

Historical migration `20261128194915_site_studio_preview_publish_activation_switch.sql` checks the private bucket and verifies:
- `bucket.public = false`
- `file_size_limit = 3145728`
- allowed MIME types include JPEG, PNG, WebP and AVIF
- both private asset delivery and Preview publishing switches are enabled

That function is named `private.site_preview_publishing_release_ready()`; it is not the Edge Function's `site_project_has_preview_entitlement` RPC and does not replace the asset-delivery flag function.

## Safe implementation sequence

1. Keep the current Edge Function fail-closed. Do not create a permissive compatibility stub for the missing RPC.
2. Add a singleton private release-settings table in a new baseline module. All switches must default to false, with no browser write access.
3. Add a private-bucket-specific release readiness predicate that checks the exact bucket configuration above. Expose only a service-role-only wrapper matching the Edge Function RPC contract.
4. Decide whether the Edge Function should call the canonical public entitlement predicate or a separately specified Preview entitlement predicate. Do not infer this from the current function name.
5. If using the canonical public predicate, port its published project/version owner binding and billing-state rules to the clean baseline, accounting for the module 009 status constraints. Keep `legacy_review` behavior an explicit rollout decision.
6. Add PGlite contract tests for missing settings, disabled flags, absent/wrong bucket, wrong bucket MIME/size/public setting, every billing state, malformed evidence, mismatched owners, unpublished projects and asset membership.
7. Validate concurrency and actual Storage/Edge Function behavior on an isolated local Supabase stack before considering any live migration.

## Supabase platform note

The Supabase documentation's Database Functions guide reiterates that SECURITY DEFINER functions require a pinned search path and explicit schema qualification when using an empty search path, and that EXECUTE must be revoked from PUBLIC and other unintended roles. The clean baseline should retain its current pattern: internal predicates in `private`, narrow service-role wrapper grants, and no browser execution.

## Current disposition

- Production project remains unchanged.
- All release settings remain absent/off; no asset delivery can be released from this baseline.
- No payment attempt or deployment was performed.
- PR #2 remains draft/open/unmerged.


## Follow-up implementation — module 010

A separate fail-closed release-settings module has now been drafted as
`supabase/production-baseline/010_private_asset_release_settings.sql`.

- Creates a private singleton settings row with public enforcement, private asset delivery and Preview publishing all defaulting to false.
- Verifies the exact `site-studio-assets-private` bucket ID, `public=false`, 3 MiB size limit and required image MIME allowlist.
- Adds the exact service-role-only RPC contract already called by `site-public-asset/index.ts`: `public.site_public_asset_delivery_is_enabled()`.
- Adds an internal Preview publishing readiness predicate that requires both private-asset and Preview-publishing switches plus the verified bucket.
- Gives no table access or helper-function EXECUTE to browser roles or service_role; only the narrow public release-gate wrapper is executable by service_role.
- The release gate is not a project entitlement predicate. It does not create or alias `site_project_has_preview_entitlement(uuid)`.

The Production PGlite contract test now loads module 010 and checks default-off behavior, browser ACL denial, service-role wrapper access, successful readiness only after the settings are explicitly toggled in the isolated test database, and fail-closed behavior when the bucket is made public.

**Not yet executed:** the updated PGlite test has been committed but no CI/manual workflow has been dispatched for it. The module has not been replayed against a real disposable PostgreSQL 17/Supabase stack or applied to Testing001/Production.

## Remaining entitlement contract decision

The historical public entitlement predicate is distinct from Preview publishing readiness. It depends on `site_billing_accounts` and the public-enforcement setting; Preview publishing readiness only verifies the release switches and private bucket. The current Edge Function's name `site_project_has_preview_entitlement` is therefore still unresolved. Do not implement it as a trivial alias to either predicate. First specify whether asset delivery is intended for public published sites, authenticated owner Preview, or both, and then define the correct owner/project/billing semantics.

Production remains unchanged, and all release settings remain absent/off in the live database.


## Follow-up implementation — modules 011 and Edge Function alignment

The endpoint's actual behavior is now classified correctly: `site-public-asset` is a public published-site asset proxy. It is not an authenticated owner Preview endpoint. The historical Preview name was therefore misleading for this route.

Added `supabase/production-baseline/011_public_site_asset_entitlement.sql`:

- Implements the source-backed public entitlement behavior against the clean baseline's `site_billing_accounts` and singleton release settings.
- Requires a published project and a publication/version pair bound to the same project and owner.
- Preserves the historical behavior while the billing-enforcement switch is off, but still requires structurally valid publication.
- When enforcement is enabled, supports only valid unexpired 24-hour trial, paid one-time order/payment evidence with a future billing period, valid grace evidence/deadline, and the explicit `legacy_review` exception.
- Missing billing rows and authorization-required, paused, cancelled, completed or unknown states fail closed.
- Grants function execution only to `service_role`; it is not a browser-facing RLS helper and does not grant owner Preview access.

Updated `supabase/functions/site-public-asset/index.ts`:

- Replaces the nonexistent `site_project_has_preview_entitlement` RPC with `site_project_has_public_entitlement`.
- Removes fallback to the legacy public bucket `site-studio-assets`. Clean Production serves only `site-studio-assets-private`.
- Keeps entitlement evaluation before budget reservations and Storage reads.

Extended the Production PGlite test to load module 011 and exercise the service-role-only ACL plus trial expiry, active payment evidence, missing payment evidence, grace and paused-state behavior.

The PR sync triggered three focused GitHub Actions workflows on commit `262d96c9019ec35cd7c1aebcf003beb08d06ca8c`: Production baseline identity contracts, Site asset security contracts, and Payment-evidence contracts. Their initial state was in progress; no success is claimed until final conclusions are fetched.

## Remaining checks

- Inspect the three workflow results and logs; fix any failures.
- Run the complete baseline replay on disposable PostgreSQL 17, not a live project.
- Add an integration test proving the Edge Function calls the new RPC and never accesses the legacy bucket.
- Verify actual Supabase Storage metadata/permissions and the service-role-only Edge Function path on an isolated local Supabase stack.
- Decide and test legacy-customer grandfathering before enabling `public_enforcement_enabled`.
- Keep all live Production settings and schema untouched until the complete replay and release review pass.


## Validation outcome after the first failing run — 1 Dec 2026

The first run of the expanded Production PGlite contract failed because the new `paused` billing-state test supplied a SQL `$1` placeholder without binding the project UUID. This was a test-fixture defect, not a database-function failure. The missing parameter was added in commit `95bcc4491d165f37d042447fc4a00d195a020d9d`.

The three focused workflows then completed successfully on that exact PR head:

- [Production baseline identity contracts #65](https://github.com/black-jee/bringmyweb-backup/actions/runs/46679773492) — success. The expanded PGlite test loads modules 001–011 and exercises the entitlement state cases.
- [Site asset security contracts #82](https://github.com/black-jee/bringmyweb-backup/actions/runs/46679772973) — success.
- [Payment-evidence contracts #93](https://github.com/black-jee/bringmyweb-backup/actions/runs/46679773010) — success.

The earlier Production baseline failures on commits `262d96c` and `9ec1e82` are retained as historical failed runs; they are superseded for this source state by the successful run above. This is focused PGlite and source/security workflow evidence only. It does not replace a disposable PostgreSQL 17/Supabase replay, actual Storage API integration test, two-session concurrency tests, or live catalog review.

The Edge Function source now calls `site_project_has_public_entitlement` and has no legacy public-bucket fallback. Production remains unchanged, and all release switches remain off. No Edge Function deployment, database migration, payment, hosting deployment or merge occurred.


## Edge Function contract regression added — 1 Dec 2026

Added `tests/site-studio/public-asset-edge-contract.test.js` and wired it into the existing focused Site asset security workflow. The new checks enforce:
- the public entitlement RPC name (and reject the obsolete Preview RPC);
- private-bucket-only access (and reject the legacy public-bucket fallback);
- release/entitlement checks before request-budget reservation and Storage access;
- published-document asset membership and object-size checks before download.

The expanded focused workflow completed successfully on commit `677ec1a2f88a56e1adab66920e65d260c3f83868`:
- [Site asset security contracts #84](https://github.com/black-jee/bringmyweb-backup/actions/runs/46680019811) — success.
- [Production baseline identity contracts #67](https://github.com/black-jee/bringmyweb-backup/actions/runs/46680020821) — success.
- [Payment-evidence contracts #95](https://github.com/black-jee/bringmyweb-backup/actions/runs/46680020699) — success.

All three runs reference the same code commit. The following documentation-only update does not alter tested code. These remain focused checks; they do not establish real Supabase Storage API behavior, PostgreSQL 17 replay, concurrency safety or Production readiness.


## PostgreSQL 17 replay and entitlement validation — 1 Dec 2026

Added a disposable PostgreSQL 17.12 replay harness and successfully replayed modules 001–011 in dependency order. The harness uses minimal test-only Auth/Storage catalog stubs; it does not connect to Supabase Production or Testing001.

The PostgreSQL assertions verified:
- Auth insert creates a profile with `member` role even when user-editable metadata says `owner`.
- The private asset bucket is private, capped at 3 MiB, and restricted to JPEG/PNG/WebP/AVIF.
- The legacy public bucket is not created by the clean baseline.
- All release switches default off and the Edge Function release gate reports false by default.
- A structurally valid published project passes while public billing enforcement is off.
- Missing billing rows fail when enforcement is enabled.
- Valid unexpired 24-hour trial, paid one-time order/payment evidence and valid grace states pass.
- Expired trial, missing payment evidence and paused billing fail.
- Public entitlement and asset-release RPCs are executable only by `service_role`.
- Release settings have no direct role grants; billing is owner-read-only; all candidate baseline application tables have RLS enabled and forced.

The first replay's SQL modules and assertions all succeeded; the shell's final output comparison failed because `psql` included a `SET` command status line. The harness was corrected with quiet/tuples-only output. The successful rerun is recorded in [Production baseline identity contracts #71](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681074176) on PR source commit `fab30adae3013d9bec674c2648ccd7631e54fef9`.

The same source commit also passed:
- [Site asset security contracts #90](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681074180)
- [Payment-evidence contracts #100](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681073648)

This raises confidence in PostgreSQL 17 compatibility and the tested catalog/ACL/entitlement logic. It does not establish real Supabase Storage API behavior, production default ACLs, Data API exposure, Edge Function runtime/deployment, concurrent budget reservations or deletion/write lock behavior. Do not treat this as a Production readiness sign-off.

Production and Testing001 remain unchanged by this work. All switches in the candidate baseline remain default-off; no Edge Function deployment, payment, migration application or release activation occurred.


### Atomic budget concurrency checks

Extended the PostgreSQL 17 replay script with real parallel psql sessions against the budget RPCs. In the successful run, 12 concurrent request reservations with a limit of 5 produced exactly 5 grants, and 8 concurrent 1 MiB byte reservations against a 3 MiB ceiling produced exactly 3 grants.

Evidence: [Production baseline identity contracts #74](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681651484), source commit `be8fa21ef2de390961ce8b6a879595af72ee8164`. The same source commit passed [Site asset security contracts #93](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681651457) and [Payment-evidence contracts #105](https://github.com/black-jee/bringmyweb-backup/actions/runs/46681651623).

This is database-level concurrent reservation evidence only. The next concurrency work is account deletion/write lock serialization and the full public asset request path, including Storage metadata, byte download and failure handling.


### Shared account write/deletion lock contract

The PostgreSQL 17 harness also verifies lock-key consistency: an authenticated transaction calls `private.is_active_account_for_write()` and holds the transaction open; a second session attempts the documented `pg_advisory_xact_lock(hashtextextended(user_id::text, 0))` key and is blocked until the owner-write transaction commits. This validates the helper's lock compatibility, but it does not substitute for an implemented and tested deletion workflow.

Successful source commit `2a7fd9403d5206da9477ec2aaedeb5116a4b5f1a` passed [Production baseline identity contracts](https://github.com/black-jee/bringmyweb-backup/actions/runs/46682026226), [Site asset security contracts](https://github.com/black-jee/bringmyweb-backup/actions/runs/46682026244) and [Payment-evidence contracts](https://github.com/black-jee/bringmyweb-backup/actions/runs/46682026232).
