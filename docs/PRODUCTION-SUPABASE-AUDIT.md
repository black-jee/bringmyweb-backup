# Production Supabase Audit

- **Project:** `zkzgkovwktljfuuuhivk`
- **Dashboard:** https://supabase.com/dashboard/project/zkzgkovwktljfuuuhivk
- **Date:** 2026-11-12
- **Status:** Audit in progress. Database and Edge Function deployments remain untouched.

## Verified baseline

- Project status: `ACTIVE_HEALTHY`; PostgreSQL 17.11; region `ap-southeast-2`.
- 37 migration files in GitHub `main`; 37 migration records in Production. All versions are present. One recorded migration name has a timestamp-format discrepancy; investigate metadata, do not rewrite history.
- 12 public application tables and one private `private.account_deletion_jobs` table. RLS is enabled on all inspected tables.
- Six active Edge Functions: `register-esports` v10, `request-consultation` v8, `view-payment-evidence` v7, `delete-account` v5, `manage-user-accounts` v5, `delete-payment-evidence` v1.
- The private `payment-evidence` bucket exists. Seven Auth users were present in the initial inventory. No Supabase development branches are attached to this project.

## Vercel Production configuration

The Vercel project `company-001` has verified domain `company-001.vercel.app`. The active Site Studio work branch uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; its Preview variables are explicitly Testing001-only.

Production did not have those Vite variables. They have now been created for the Vercel **Production target only**, using the repository's existing production client configuration after validating the Supabase project reference:
- `VITE_SUPABASE_URL` -> `https://zkzgkovwktljfuuuhivk.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` -> this project's public publishable key

No Preview variable was changed. No Vercel deployment or promotion was triggered. Secret values were not printed in the audit.

## Security findings

### Leaked-password protection
Supabase Auth leaked-password protection is disabled. Enable it in the Supabase Auth password/security settings after reviewing sign-in implications. The available project tools do not expose a supported mutation for this setting.

### SECURITY DEFINER RPCs
The advisor flags four authenticated-callable functions:
- `provision_organizer_template_draft`
- `review_event_publication`
- `review_organizer_application`
- `review_registration_payment`

Their current ACLs grant execution to `authenticated` and `service_role`, not `anon` or `PUBLIC`. Definitions contain active-organizer/profile checks, platform-owner AAL2 checks, or organizer ownership checks. These are intentional application RPCs; do not blindly revoke authenticated execution. Keep the authorization tests and treat the advisor warning as a review item, not proof of a bypass.

### Private deletion queue
`private.account_deletion_jobs` has RLS enabled and no policies. This is consistent with a private service-role-only queue. Verify service-role-only access in the deletion workflow; do not add broad user policies to silence the advisor.

## Performance findings

Three foreign keys lack covering indexes:
- `platform_finance_entries.organizer_id`
- `platform_finance_entries.recorded_by`
- `platform_storage_settings.updated_by`

Add ordinary B-tree indexes in a reviewed migration after isolated validation. This has not been applied to Production. Five indexes are reported unused; do not remove them based on a short observation window.

## Edge Function drift and Vercel CORS

Six functions are deployed, but only five function folders are tracked in GitHub. `delete-payment-evidence` is deployed (v1) and missing from the repository; restore its source before further function changes.

Tracked functions still contain Cloudflare Pages/Workers origin assumptions. The production origin `https://company-001.vercel.app` must be explicitly allowed before Vercel production traffic is switched. Do not allow arbitrary `*.vercel.app` origins. Keep Testing001 Preview origin configuration separate.

Function secrets were not readable through the available project tools. Confirm the exact `ALLOWED_ORIGINS` value in Supabase Dashboard for functions that use it. Never replace it with a wildcard.

`register-esports` currently defaults `ALLOWED_ORIGINS` to `*` when unset. Change this to fail-closed explicit origins before deploying that function again.

## Work performed

1. Read-only inspection of project metadata, migration history, RLS inventory, function inventory/source, RPC definitions/ACLs, advisors, storage bucket metadata, and log-source availability.
2. Added Vercel Production-only Vite Supabase variables for project `zkzgkovwktljfuuuhivk`.
3. No SQL migration, data mutation, RLS change, Auth setting change, Storage policy change, Edge Function deployment, Vercel deployment, or Production promotion was performed.

## Verification checkpoint — 12 November 2026

- Vercel Preview deployment `dpl_9hdskTXnEH9vSWWrwygWgogvpUDT` is `READY` for commit `e21b9efb20d4239a963bdede6660776b6ca7e161`; preview URL: https://company-001-19tlixbb6-bhavishyacodzs-projects.vercel.app
- Vercel build ran `npm run test:release && npm run test:site-studio`; Site Studio suite reports 336 passed, 0 failed. The release command includes `check-supabase-edge-contract.mjs`; successful completion of the build confirms the release command exited successfully.
- Three environment-driven Edge Functions (`register-esports`, `delete-account`, `manage-user-accounts`) now strip wildcard entries from `ALLOWED_ORIGINS` and always append the exact `https://company-001.vercel.app` origin. All six function sources explicitly support that exact production origin; no arbitrary `*.vercel.app` origin is permitted.
- Follow-up static source assertions verified the wildcard filtering, exact-origin append, and absence of wildcard acceptance in those three functions.
- The three FK index migration targets were rechecked against Production's actual foreign-key definitions and column types. Each currently lacks a covering index. The migration remains unapplied pending isolated validation.
- Build advisory remains: main JavaScript chunk 600.22 kB minified (151.07 kB gzip), above Vite's 500 kB warning threshold.
- The six Edge Functions have **not** yet been deployed to Supabase Production. The browser/mobile workflows have **not** yet been manually tested. Do not treat the Preview build as proof of production runtime correctness.

---

## Production Edge Function deployment — 12 November 2026

All six reviewed Edge Functions have now been deployed to Production. A pre-deployment comparison of the deployed source and repository branch confirmed that the changes were limited to CORS/origin handling; no business logic was changed. Each deployed entrypoint was then fetched again and compared byte-for-byte with the repository source. All six match, and each function's previous JWT verification setting was preserved.

| Function | Production version | JWT verification |
|---|---:|---|
| `register-esports` | 11 | Disabled (public registration endpoint; body performs its own validation) |
| `request-consultation` | 9 | Disabled (public enquiry endpoint; body performs its own validation) |
| `view-payment-evidence` | 8 | Enabled |
| `delete-account` | 6 | Enabled |
| `manage-user-accounts` | 6 | Enabled |
| `delete-payment-evidence` | 2 | Enabled |

The exact Vercel Production origin `https://company-001.vercel.app` is present in all six deployed sources. The three environment-driven functions discard wildcard entries from `ALLOWED_ORIGINS` and append the exact Vercel origin even if an older environment allowlist is configured. No arbitrary Vercel preview subdomains are accepted. Legacy Pages/Workers origins remain temporarily in source to avoid breaking the still-unmigrated live app before Vercel Production is fully verified.

This deployment did **not** change database schema/data, RLS, Auth configuration, Storage policies, or secrets. No function endpoint smoke request has yet been made; validate preflight and authenticated workflows before declaring runtime QA complete.

---

## Next sequence

1. Restore `delete-payment-evidence` source to GitHub and add a static function-contract test.
2. Add the exact Vercel production origin to tracked Edge Function CORS/origin checks; retain only required legacy origins.
3. Remove the wildcard fallback from `register-esports`.
4. Confirm Supabase Edge Function secrets/origins, then deploy functions only after tests pass.
5. Add the three missing FK indexes in a reviewed migration and validate in isolation before Production.
6. Enable leaked-password protection in Auth settings.
7. Verify Vercel Production mapping and build from an approved release commit; wait for auth and critical workflow QA before production deployment.
8. Smoke-test login, organizer workspace, registration, payment evidence, account management, and deletion with controlled test accounts/data.

## Guardrails

- Never reset or recreate Production.
- Never copy Testing001 values into Production.
- Never promote Preview without release verification.
- Never weaken RLS or remove authorization checks to clear advisor warnings.
- Never deploy Edge Functions with wildcard CORS.
- Preserve all existing users, organizers, events, registrations, payment evidence, and audit logs.


## Live re-verification — 12 November 2026 (18:19 IST)

- Re-fetched all six Production Edge Functions. All are `ACTIVE` at the expected versions: `register-esports` v11, `request-consultation` v9, `view-payment-evidence` v8, `delete-account` v6, `manage-user-accounts` v6, and `delete-payment-evidence` v2. Their `verify_jwt` settings remain unchanged (false for the two public form endpoints; true for the four authenticated endpoints).
- Reviewed the deployed origin checks again. All six accept the exact `https://company-001.vercel.app` origin. The three environment-driven functions filter `*` from `ALLOWED_ORIGINS`; the other three use explicit hostname/origin checks. No arbitrary Vercel preview domain is accepted. This is source verification only; no HTTP OPTIONS or authenticated endpoint request has been made.
- Re-ran the Production advisors. Findings remain: four authenticated-callable SECURITY DEFINER RPCs, leaked-password protection disabled, the private deletion queue without policies, and three missing FK indexes. Read-only ACL verification confirms the four RPCs grant EXECUTE to `authenticated` and `service_role`, but not `anon`/PUBLIC; their internal authorization checks must remain intact. The private `account_deletion_jobs` table has grants only to `postgres` and no policies, consistent with its private queue role.
- Queried the three FK targets directly; none currently has a covering index. The work-branch migration `20261112100000_index_finance_and_storage_foreign_keys.sql` contains only three additive B-tree `CREATE INDEX IF NOT EXISTS` statements for the advisor findings. It is committed but has **not** been applied. Production remains unchanged because there is no isolated validation environment approved for this operation; Testing001 is not to be used or modified.
- Branch head remains `0a120ddad24b540e7c1dec2a596c056903d342d4` at the time of inspection. No application code, database schema/data, Auth, RLS, Storage, Vercel deployment, or Production promotion was changed during this verification.

## Current next sequence

1. Complete safe HTTP-level OPTIONS/preflight checks and controlled authenticated workflow smoke tests. Do not create test registrations, delete accounts, or alter payment evidence in Production; use an explicitly isolated test setup only.
2. Enable leaked-password protection through the Supabase Auth dashboard after reviewing current sign-in impact. The connected project tools do not expose a supported setting mutation.
3. Arrange an isolated validation target for the three-index migration. Do not apply it to Production until the SQL has been validated against an isolated schema/database and a maintenance-safe execution plan is agreed.
4. Re-review the four SECURITY DEFINER RPC authorization paths and preserve the current authenticated grants unless a replacement authorization design and regression tests are proven.
5. Finish browser/Android QA of login, organizer workspace, public registration/enquiry, payment evidence, account management, and deletion before considering Vercel Production cutover.

## Guardrails

- Vercel is the only approved deployment platform; do not use Cloudflare.
- Never reset or recreate Production, alter production data, weaken RLS, or remove authorization checks to clear advisor warnings.
- Never copy Testing001 values into Production or use Testing001 as an unapproved migration sandbox.
- Never deploy arbitrary Vercel preview origins or wildcard CORS.
- Keep Vercel Production undeployed/unpromoted until release and workflow QA are complete.


### Passive Edge Function log review — 12 November 2026

- The unified Production function log stream contains historical `request-consultation` v8 entries with OPTIONS responses returning HTTP 204 and POST responses returning HTTP 400/403 for validation/origin-rejection paths. These entries predate the current v9 deployment and do not verify the new version.
- A targeted log query for the post-deployment window beginning 2026-11-12 12:30 UTC returned no function-edge entries. This means there is no observed post-deployment traffic to validate, not that the endpoints passed or failed.
- No synthetic request was sent from this session. Current-version HTTP preflight, origin allow/deny behavior, and authenticated workflow checks remain unverified.


## Live re-verification — 12 November 2026 (18:26 IST)

### Production Supabase — verified read-only
- Re-fetched all six deployed functions. All remain ACTIVE at versions: register-esports v11 (JWT false), request-consultation v9 (false), view-payment-evidence v8 (true), delete-account v6 (true), manage-user-accounts v6 (true), delete-payment-evidence v2 (true).
- Compared each deployed `index.ts` entrypoint against its current work-branch source. All six are byte-for-byte identical. Exact `https://company-001.vercel.app` origin support remains present; no arbitrary Vercel Preview origin is accepted. Legacy `company-001.pages.dev` subdomains remain explicitly accepted by the consultation and payment-evidence deletion functions for transition compatibility.
- Re-ran Production security and performance advisors. Findings remain: four authenticated-callable SECURITY DEFINER RPCs, leaked-password protection disabled, private deletion queue with RLS/no policies, and three unindexed foreign keys.
- Reviewed all four RPCs and their helper functions. All four use SECURITY DEFINER and empty fixed search_path; ACLs grant authenticated/service_role, not anon/PUBLIC. Provisioning requires a signed-in active organizer profile, rejects platform-owner provisioning, validates template/event payload fields, and writes an audit record. Publication and application review require the platform-owner role; registration payment review requires the active approved organizer who owns the registration, blocks owner accounts, validates evidence/status transitions, and writes an audit record.
- Important nuance: `private.is_platform_owner_aal2()` currently checks only the trusted platform-owner role. Migration `20261101090000_owner_password_only_login.sql` intentionally removed the AAL2 requirement and documents the legacy helper name. Do not describe these RPCs as MFA/AAL2-gated; changing this requires a separate security/product decision and regression plan.
- Verified `private.account_deletion_jobs`: RLS enabled, no policies, direct table grants only to postgres. Its access path is through SECURITY DEFINER deletion RPCs whose EXECUTE ACL is service_role-only and whose bodies require `auth.role() = 'service_role'`. This is consistent with a private service-managed queue; no policy/grant change is warranted.
- The three-index migration still contains only additive single-column B-tree indexes. Production FK definitions match the three indexed columns, no equivalent covering indexes exist, and the target tables are currently 32 kB and 24 kB (catalog row estimates 0). The migration is absent from Production migration history and remains unapplied. Standard CREATE INDEX can block writes while it builds; keep it pending until an isolated validation target and controlled execution window are approved.
- Passive function-log query from 2026-11-12 12:00 UTC onward returned no function-edge entries. Historical request-consultation v8 entries include OPTIONS 204 and POST 400/403, but they predate v9. No current-version HTTP request was made; runtime CORS/auth behavior remains unverified because the available connected tools expose no safe HTTP invocation action.

### Auth
- Leaked-password protection remains disabled. Supabase documentation states the feature uses HaveIBeenPwned Pwned Passwords and is available on Pro and above. The connected tools do not expose a supported Auth setting mutation. Dashboard location: Authentication → Settings → Password Security → Leaked Password Protection. Enabling it rejects compromised passwords in password-validation flows; it does not reset existing account passwords. Verify plan availability and review sign-up/password-reset UX before enabling.

### Vercel — important deployment discrepancy
- Vercel reports a READY Production deployment: `dpl_9qpXFoJfYLLHLtUYt4r44NFSRiZZ`, target `production`, source branch `main`, commit `71361a57d2f37774b26765eb64400266200e13a6`, created 2026-11-12 10:07 IST. Its aliases include `company-001.vercel.app` and `company-001-git-main-bhavishyacodzs-projects.vercel.app`. This contradicts earlier notes saying no Production deployment occurred. No rollback, promotion, or configuration change was made during this audit.
- Production deployment build events show `npm run build`, `vite build`, and successful Vite output, but no prebuild/test commands. The deployed commit's `package.json` has no `prebuild` and no `test:site-studio`; its `test:release` script also predates the expanded Site Studio/theme/CORS release checks. Therefore do not claim the current Site Studio test suite was run for this Production deployment.
- The latest verified Preview remains READY: `dpl_9hdskTXnEH9vSWWrwygWgogvpUDT`, URL https://company-001-19tlixbb6-bhavishyacodz-projects.vercel.app, branch `work/template-factory-foundation-20261111`, commit `e21b9efb20d4239a963bdede6660776b6ca7e161`. Its build ran `prebuild` with release checks and Site Studio tests (336 passed, 0 failed), then Vite build. It is not the Production deployment.
- Vercel environment metadata confirms `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are Production-only for Production Supabase; Preview equivalents remain scoped to the work branch and Testing001. Values were not decrypted or printed.
- The work-branch `package.json` at the verified Preview commit contains the expanded prebuild checks. Production's deployed commit has a different, older package manifest without those checks.
- Browser/Android QA remains incomplete. A direct external page fetch could not be completed in this audit, so domain assignment is confirmed from Vercel deployment aliases, not an independent browser session.

### Changes made during this verification
- No Production database, Auth, RLS, Storage, Edge Function, or Vercel configuration/deployment was changed.
- No Testing001 access or mutation was performed.
- Documentation update only. Next priorities: reconcile the already-existing Production deployment with the intended release policy; obtain safe HTTP-level function tests; finish RPC/security sign-off; enable leaked-password protection after confirming plan/UX; validate indexes on an approved isolated database; then complete browser/Android QA.


## Post-audit source correction — 12 November 2026

- Static review found that Production `register-esports` v11 sets CORS response headers but does not explicitly reject a supplied unapproved Origin before handling a POST. The current work-branch copy now contains an early allowlist guard; originless requests retain their previous behavior.
- Work-branch commits: `2f0212dcc58aef1553f7223d4811bd97a8026ac8` (source correction) and `f2f6b136079ef0274e7b1569afa909526a09a0a5` (release-contract regression assertion).
- A static source-order check confirmed the guard precedes OPTIONS/body processing, and the release-contract assertion is present. The Node release suite has not been executed for these commits.
- Production still runs v11 without this new guard. Therefore only five of six deployed function entrypoints currently match the work-branch source; the sixth is an intentional pending security correction. No Production function redeployment was performed.
- Vercel has no Preview deployment for commit `f2f6b136079ef0274e7b1569afa909526a09a0a5` yet. Keep the source change pending Preview verification and do not treat it as deployed or runtime-tested.


## Production SPA route verification and guard — 12 November 2026

- Read-only HTTP fetch against `https://company-001.vercel.app/` returned HTTP 200 and the expected Company-001 Vite HTML shell.
- Read-only HTTP fetch against `https://company-001.vercel.app/studio` returned HTTP 404 (`NOT_FOUND`). The deployment-specific URL for Production returned the same 200 root / 404 Studio behavior.
- The latest verified Preview deployment `dpl_9hdskTXnEH9vSWWrwygWgogvpUDT` returned HTTP 200 for both `/` and `/studio`.
- Root cause is supported by repository evidence: the Production `main` commit `71361a57d2f37774b26765eb64400266200e13a6` has no `vercel.json`; GitHub Contents lookup for that path at `main` returns 404. The work branch and Preview commit contain `vercel.json` with explicit SPA rewrites for `/studio`, `/studio/`, `/studio/:path*`, and `/site/:path*` to `/index.html`. This explains the observed direct-route 404.
- Added `scripts/check-vercel-routing.mjs` to assert all four rewrites, and wired it into `npm run test:release`. Commits: `aa35a1f2ff9f39871730bfeceae334d0ce03c0ce` (test) and `128c04ec95a424d0e7e3d39f0e7d566e34e22e5a` (release integration).
- This new check has not yet been executed in a Vercel build. No Preview deployment exists for commit `128c04ec95a424d0e7e3d39f0e7d566e34e22e5a` as of this verification. The last READY Preview remains `dpl_9hdskTXnEH9vSWWrwygWgogvpUDT` at `e21b9efb20d4239a963bdede6660776b6ca7e161`.
- No Production routing, Vercel settings, aliases, deployment, rollback, or branch merge was changed. Do not copy the work-branch `vercel.json` into `main` or merge it until the production release is explicitly approved after full readiness checks; merging to `main` may trigger an automatic Production deployment.


### Additional route root-cause clarification

The Production route issue is not only a missing rewrite. A direct source comparison confirms that Production `main` at `71361a57d2f37774b26765eb64400266200e13a6` also does not contain or import `src/site-studio/SiteStudioApp.jsx`, and its `src/main.jsx` has no `/studio` route handling. The main branch `src/site-studio` directory contains only the older `professional-editor` directory. By contrast, the active work branch imports `SiteStudioApp.jsx`, includes the route handling, registry and package renderer, and has the four Vercel SPA rewrites. Therefore adding only `vercel.json` to main would remove the platform-level 404 but would still not deliver the new Site Studio application. Production needs the compatible application source plus Vercel rewrites in one reviewed release; do not attempt a config-only hotfix.


## Payment-evidence deletion origin validation hardening — 12 November 2026

- Source review found `delete-payment-evidence` accepted any URL whose hostname ended in `.company-001.pages.dev`, without requiring HTTPS or checking that the supplied origin was canonical. Its authenticated session validation and organizer ownership checks were already present; no authorization bypass was established.
- Work-branch source now parses the origin and requires HTTPS, exact canonical `parsed.origin === origin`, and no embedded username/password before allowing the explicit legacy Pages subdomain rule. Originless server-to-server calls and the known exact Vercel/Pages origins remain supported.
- The shared Edge Function release-contract test now includes `deleteEvidence` in the HTTPS and canonical-origin assertions.
- Commits: `d080d91331437ccda6f5839cd2b5302098dbc89a` (source) and `e4690f43e153cc9270c4588931d23767b32adef5` (regression assertion).
- Static source and assertion presence checks were performed; the Node test suite has not been run. Production remains on deployed v2 and was not changed. The latest READY Preview is still commit `e21b9efb20d4239a963bdede6660776b6ca7e161`; there is no Preview deployment for this correction yet.


## Verified Vercel Preview build — 12 November 2026

- Created a Vercel Preview deployment from the exact active branch commit `5983af896bf3878e7d3b22fc454ae1ef36aa2d88` (branch `work/template-factory-foundation-20261111`).
- Deployment ID: `dpl_5qD7gZfB1PzLFFs3edj9LSs2tb1Z`; URL: `https://company-001-9y9upeuvw-bhavishyacodzs-projects.vercel.app`; verified state: `READY`.
- Vercel prebuild ran `npm run test:release && npm run test:site-studio`. The new Vercel SPA routing guard passed (all four expected rewrites). All release invariants, auth routing, tactile UI, Level 1 preview, theme isolation, and Supabase Edge Function source-contract checks passed. Site Studio Node test suite: 336 passed, 0 failed (2.863 seconds).
- Vite build completed successfully in 11 seconds. The existing main bundle remains 600.22 kB minified / 151.07 kB gzip and triggers the >500 kB chunk warning. npm also reports an unknown `cache-dir` config and an unapproved esbuild install script warning; neither failed the build.
- Read-only HTTP checks against the new Preview URL returned HTTP 200 for both `/` and `/studio`.
- This verifies source contracts and build-time tests only. It does not constitute interactive browser/Android QA or Production Edge Function HTTP runtime verification. No Production deployment/promotion, Supabase mutation, or Testing001 change was performed.


## Fresh Production advisor and index-schema verification — 12 November 2026

- Re-fetched Production Supabase advisors at `2026-11-12T13:13:29Z`. Findings are unchanged: 4 authenticated-callable SECURITY DEFINER RPC warnings; leaked-password protection disabled; private `private.account_deletion_jobs` has RLS enabled and no policies (INFO); 3 unindexed foreign keys; 5 unused-index notices. Health advisor returned no findings.
- Read-only catalog SQL verified the exact FK targets: `public.platform_finance_entries(organizer_id) -> public.organizers(id)`, `public.platform_finance_entries(recorded_by) -> auth.users(id)`, and `public.platform_storage_settings(updated_by) -> auth.users(id)`. Each is a single-column FK and no valid/ready index with that leading key exists. The three names and column order in the prepared migration are correct and cover the exact FK columns.
- Read-only exact counts: `platform_finance_entries` has 0 rows; `platform_storage_settings` has 1 row. Catalog relation sizes are 32 kB and 24 kB respectively. These are tiny tables at this snapshot, but index creation still takes a table lock; the ordinary `CREATE INDEX` statements can block writes while running. `CREATE INDEX CONCURRENTLY` cannot run inside a transaction block and is not interchangeable with the current migration execution path.
- Migration remains unapplied. Safe plan, if separately approved: take a fresh backup/restore-point check and maintenance window, confirm no concurrent DDL, apply the three additive statements as one short transaction during low traffic, immediately verify indexes are valid/ready and advisor warnings clear, then record migration history. If write blocking is unacceptable, prepare a separate non-transactional concurrent-index procedure rather than editing the existing migration ad hoc. No Testing001 branch/database was used or changed.
- Production Edge Function inventory was rechecked: all six remain ACTIVE at v11/v9/v8/v6/v6/v2 with the previously established JWT settings. The two origin hardenings are still work-branch-only. Connected Supabase tools expose list/retrieve/deploy for Edge Functions but no arbitrary HTTP invocation action; Vercel URL fetch is GET-only. Therefore safe OPTIONS/POST/Authorization runtime tests cannot be truthfully claimed through the available tool set. Do not deploy functions to Production merely to test them.


## Final deployed-source parity refresh — 12 November 2026

- Re-fetched all six Production Edge Function deployments and compared each deployed `index.ts` byte-for-byte with the active work-branch source.
- Exact matches: `request-consultation` v9, `view-payment-evidence` v8, `delete-account` v6, `manage-user-accounts` v6.
- Expected pending mismatches: `register-esports` v11 differs by the new early allowlist guard; `delete-payment-evidence` v2 differs by the HTTPS/canonical-origin validation. Both Production functions remain ACTIVE with their original JWT settings; no redeployment was performed.
- This confirms two, not one, work-branch-only security corrections remain to be released after Preview verification and runtime regression planning. The Vercel Preview build at commit `5983af896bf3878e7d3b22fc454ae1ef36aa2d88` includes both corrections and passed the release source-contract suite, but that is not a substitute for live Supabase HTTP testing.


## Live verification checkpoint — 12 November 2026 (current session)

### Production baseline (read-only)
- Project `zkzgkovwktljfuuuhivk` is `ACTIVE_HEALTHY`, PostgreSQL 17.11, region `ap-southeast-2`.
- All six deployed Edge Functions remain ACTIVE at versions `register-esports` v11 (JWT false), `request-consultation` v9 (false), `view-payment-evidence` v8 (true), `delete-account` v6 (true), `manage-user-accounts` v6 (true), and `delete-payment-evidence` v2 (true).
- Direct deployed-source comparison against branch `work/template-factory-foundation-20261111` at HEAD `cc61085918ea533b2ac002cd7a5fdf0d350678d2` confirms exact entrypoint parity for 4/6 functions: consultation, view-payment-evidence, delete-account, and manage-user-accounts. The deployed `register-esports` v11 and `delete-payment-evidence` v2 differ from branch source. The branch-only registration correction rejects disallowed browser origins before request-body processing; the payment-evidence deletion correction requires canonical HTTPS origins. Neither correction has been deployed. Do not claim all-six source parity.
- Latest Vercel Preview deployment `dpl_5qD7gZfB1PzLFFs3edj9LSs2tb1Z` is READY for commit `5983af896bf3878e7d3b22fc454ae1ef36aa2d88`; this is behind the current documentation-only branch HEAD. No Production deployment/promotion occurred.
- Fresh advisors: 4 authenticated-callable SECURITY DEFINER warnings, leaked-password protection disabled, private deletion queue RLS/no-policy INFO, 3 unindexed foreign keys, 5 unused-index notices; health advisor clear.
- The three FK columns were rechecked in PostgreSQL catalogs. No valid covering indexes currently exist. The committed migration contains exactly three additive single-column B-tree indexes in FK-column order. It remains unapplied; no isolated validation environment is authorized/available.
- `private.account_deletion_jobs` has RLS enabled and only postgres table grants. `anon`, `authenticated`, and `service_role` have no direct SELECT privilege. This supports its private, database-owned queue design; do not add broad policies or grants.

### SECURITY DEFINER review correction
- All four public RPCs have `SECURITY DEFINER`, fixed empty `search_path`, and EXECUTE grants to `authenticated` and `service_role`, not `anon` or `PUBLIC`. Their definitions contain role/ownership checks and input/state validation; preserve those grants unless a concrete bypass is demonstrated.
- Important naming/history clarification: Production `private.is_platform_owner_aal2()` currently checks the trusted platform-owner role only. This is intentional, not a newly discovered AAL2 bypass: migration `20261101090000_owner_password_only_login.sql` explicitly replaced the earlier AAL2 check to support password-only King Login, and `supabase/tests/owner_mfa.test.sql` asserts that an owner at JWT `aal1` is authorized. The helper name and older `20261031100000_require_aal2_for_platform_owner.sql` comments are stale relative to the later deliberate migration. Treat this as an owner-authentication design trade-off/documentation debt, not an accidental live drift. Do not silently restore MFA/AAL2 without product approval and a migration/UX plan.

### Runtime verification status and blockers
- No current-version HTTP OPTIONS/POST request was sent in this session. Available connected Supabase tools can fetch deployed source and logs but do not expose a direct Edge Function invocation action. No Vercel sandbox session exists; creating a new sandbox may incur usage and was not done without approval.
- Therefore current-version preflight status, actual CORS headers, origin rejection status codes, and authenticated endpoint runtime behaviour remain UNVERIFIED. Static source inspection is not runtime verification.
- Safe next step: obtain an approved, cost-acceptable HTTP client execution environment, then run OPTIONS-only checks for all six functions with exact production and deliberately unapproved origins. For POST checks, restrict to non-mutating validation paths or valid/invalid auth checks that cannot create/delete/alter records. Do not call destructive actions.

### Changes made during this checkpoint
- Read-only GitHub, Supabase catalog/advisor/function, and Vercel deployment inspection only. No Production SQL, migration, data, Auth, Storage, RLS, Edge Function deployment, Vercel deployment, or Testing001 change was made.


### Follow-up log query — 12 November 2026
- A fresh unified-log query returned only six historical `request-consultation` entries at 2026-11-12 04:37–04:40 UTC: OPTIONS 204 and POST 400/403. These are pre-current-v9 entries and cannot verify the deployed v9 implementation.
- No current-version request evidence was returned for the six deployed functions. No synthetic HTTP request was sent.


### Leaked-password protection documentation check — 12 November 2026
- Current Supabase Password Security documentation says leaked-password protection checks candidate passwords against the HaveIBeenPwned Pwned Passwords API and is available on the Pro Plan and above: https://supabase.com/docs/guides/auth/password-security.
- Dashboard location: Authentication → Auth Settings / password security (the docs link resolves to project Auth settings). The current advisor still reports the setting disabled. The connected Supabase tools do not expose a supported mutation for this Auth setting, and the project billing plan was not exposed in the read-only project metadata; verify plan eligibility before scheduling activation.
- Before enabling, review impact on existing password-only King Login, sign-in, password reset and password changes. Do not claim enabled until the dashboard state is verified.


## Edge Function static authorization review — 12 November 2026

### Source-level results (not runtime tests)
- `view-payment-evidence`: validates the bearer token with Auth `getUser`; checks account active; blocks platform-owner role; verifies the evidence record and approved organiser owner match the authenticated user; creates a 60-second signed URL. No direct participant-wide listing or client-supplied storage path is accepted. Static review found the intended ownership chain present.
- `delete-payment-evidence`: validates the bearer token, active account and non-owner role; accepts only a UUID evidence ID; fetches the storage path from the database; verifies the organiser owner and approved status; removes the private object and then the evidence row. Residual operational risk: if storage deletion succeeds but row deletion fails, the row remains without its object; the endpoint returns 503 and records an operational error. This is a partial-failure/reconciliation concern, not an observed authorization bypass.
- `delete-account`: verifies the token through Auth, requires `auth_time` within 10 minutes, checks explicit DELETE confirmation and exact account email, blocks self-service deletion of platform owner, then uses the shared durable deletion workflow. Shared workflow validates the storage-path manifest, removes objects in batches, confirms SQL cleanup, and only then deletes Auth identity. Static review found no caller-controlled user ID.
- `manage-user-accounts`: verifies the token and checks the actor's trusted profile role is owner before parsing actions; prevents self-targeting and target-owner changes; requires target email confirmation for suspend/restore/delete and explicit DELETE confirmation for deletion. Listing is owner-gated. The endpoint is highly privileged by design; its password-only King Login posture remains a documented product risk because no AAL2 is enforced after migration `20261101090000_owner_password_only_login.sql`.
- `request-consultation`: public write endpoint; validates strict HTTPS canonical origin, request size/JSON/schema, honeypot and rate limit before inserting. It currently allows any subdomain matching `*.company-001.pages.dev`; this is a broad legacy Pages-origin trust pattern and should be confirmed against the actual set of still-used production origins before it is narrowed. No arbitrary Vercel Preview origin is allowed.
- `register-esports`: public registration endpoint; validates origin, size, fields, event published/organizer approved state, organizer account active, event close time, custom fields and payment screenshot MIME/signature. Uses a database rate-limit RPC. The current branch source rejects disallowed browser origins before OPTIONS/body processing. The deployed v11 source does not contain that early rejection and therefore remains a known cross-origin form-submission hardening gap until a controlled release deploys the branch correction. No live exploit test was run.

### Confirmed deployed-source differences
- Production `register-esports` v11 differs from branch source: deployed handler defaults missing Origin to `*` and proceeds to body parsing without rejecting an unapproved Origin. Branch source uses an empty origin sentinel and rejects non-allowlisted browser origins before preflight/body processing. This is a meaningful CSRF/cross-origin form submission hardening correction. Deploy only after the function's contract tests and release plan are verified.
- Production `delete-payment-evidence` v2 differs from branch source: deployed origin validation checks hostname only; branch additionally requires HTTPS, canonical `origin`, and no URL credentials. Bearer authentication and organiser ownership checks exist in both. The branch correction should be included in the same controlled release after regression validation.
- The other four deployed functions match branch source exactly at the inspected entrypoint.

### CORS / legacy origin review
- `request-consultation` and `view-payment-evidence` accept HTTPS canonical origins for the Vercel production host, legacy Worker host, and Pages host/subdomains. The wildcard is a hostname suffix allowlist, not an `Access-Control-Allow-Origin: *` response. Confirm whether all Pages subdomains remain trusted/necessary; do not narrow until current frontend origin usage is confirmed.
- `delete-account` and `manage-user-accounts` reject non-empty origins outside their configured allowlist before authenticated operations. When Origin is absent, the response helper emits `Access-Control-Allow-Origin: *`; this is not an approved browser origin and is not needed for browser CORS. Consider removing that wildcard header in a later focused hardening change after confirming server-to-server callers do not depend on it. No change made now.

### Testing and disposition
- The repository script `scripts/check-supabase-edge-contract.mjs` statically checks production-origin inclusion, wildcard Vercel preview exclusion, configured wildcard filtering, early registration-origin rejection, HTTPS/canonical-origin checks, and payment-evidence authentication/ownership contracts.
- Static code inspection only. No live OPTIONS/POST requests were sent; no destructive or record-creating request was sent. Runtime status remains UNVERIFIED.
- No Edge Function source, deployed function, Production database, Auth setting, or Testing001 resource was changed in this review.


## Prepared RPC active-account hardening — 12 November 2026

### Finding
- Direct live catalog inspection of the four flagged RPC definitions confirms `provision_organizer_template_draft` already checks `private.is_active_account()`; `review_registration_payment` checks it through `private.is_organizer_owner()`.
- `review_event_publication` and `review_organizer_application` checked only `auth.uid()` and the legacy role-only `private.is_platform_owner_aal2()`. That helper intentionally does not check suspension. Therefore an owner session whose JWT remains usable after an account suspension could still reach these privileged review RPCs. This is a concrete missing active-account gate, separate from the intentional password-only/no-AAL2 design.

### Branch-only correction prepared
- Added `supabase/migrations/20261112150000_require_active_owner_for_review_rpcs.sql`. It preserves SECURITY DEFINER, fixed empty search_path, function signatures, decision validation, row locking, audit logging, and existing function grants while adding `private.is_active_account()` to both owner gates.
- Expanded `supabase/tests/owner_mfa.test.sql` from 4 to 6 pgTAP assertions. A suspended owner test identity is used to assert both review RPCs raise SQLSTATE `42501` with `Owner access required`.
- These changes exist only on the work branch. The migration has NOT been applied to Production or Testing001. pgTAP execution is still pending an isolated PostgreSQL validation environment; no Production SQL was used for testing.

### Required before any deployment
- Run the pgTAP test in an approved isolated database and verify all six assertions.
- Verify CREATE OR REPLACE preserves existing function ACLs/owner in the migration environment; compare signatures, search_path and grants before/after.
- Review the owner suspension lifecycle and confirm the Auth ban + app_metadata suspension semantics. Keep the password-only King Login decision separate; this migration does not add AAL2.


### Repository verification details
- RPC migration commit: `ee321b40e2db1c44e6156e2a77247ce5ee6408a1`.
- Suspended-owner pgTAP test updates: `d4701791a309b13d49684e038a1be76c7b30e853` (test plan 6; three function-call assertions use correctly delimited dollar-quoted SQL).
- Production migration-history read-only query returned no row for version `20261112150000`, confirming this new migration is not applied in Production.
- Latest branch HEAD at verification: `d4701791a309b13d49684e038a1be76c7b30e853`.


### Follow-up static validation — 12 November 2026
- Compared both branch migration definitions with the live Production catalog definitions. Signatures/default arguments match: `review_event_publication(uuid,text,text)` and `review_organizer_application(uuid,text,text,text)`; both remain `SECURITY DEFINER`, fixed empty `search_path`, owned by `postgres`, with existing EXECUTE ACLs for `authenticated` and `service_role` (plus owner execution). No anon/PUBLIC EXECUTE grant was found.
- Confirmed the live `private.is_active_account()` helper checks the caller's `auth.users.banned_until` and trusted `raw_app_meta_data.account_suspended`; `private.is_platform_owner_aal2()` delegates only to the profile-role helper. This supports the proposed independent active-account gate and confirms the migration does not change the password-only/AAL2 design.
- The pgTAP test uses the same trusted `raw_app_meta_data.account_suspended=true` signal and profile owner role for the suspended fixture. Static review only; no pgTAP execution has occurred.
- Production reports no existing Supabase development branches. No branch/project was created because that may incur cost and requires an approved isolated target. The migration remains unapplied; Production and Testing001 remain unchanged.
- Remaining blocker: obtain an approved isolated PostgreSQL target (or explicit approval for a quoted-cost Supabase branch), then run pgTAP and before/after catalog checks there.


### Fresh Production advisor and FK recheck — 12 November 2026
- Re-ran Production security and performance advisors. Findings remain: four authenticated-callable SECURITY DEFINER RPCs, leaked-password protection disabled, one private RLS-enabled/no-policy queue table, three unindexed foreign keys, and five unused-index notices. The queue finding is expected for the private service-managed queue; do not add client policies/grants. Do not drop unused indexes based on advisor output alone.
- Rechecked all three FK constraints directly in the live catalog: `platform_finance_entries.organizer_id`, `platform_finance_entries.recorded_by`, and `platform_storage_settings.updated_by`. None currently has a valid leading covering index; the branch migration creates exactly those three indexes.
- Live row counts at this check: `platform_finance_entries` = 0; `platform_storage_settings` = 1. This indicates a small current index-build workload, but does not replace a controlled execution window or validation of lock behavior.
- The index migration remains unapplied. No Production DDL, data, Auth, RLS, Storage, or Edge Function changes were made.


### Supabase plan and isolated-branch cost check — 12 November 2026
- Organization metadata identifies the owning Supabase organization as **Free**. This confirms the leaked-password protection advisor finding is not currently actionable through the Pro-plan-only feature path documented by Supabase; do not represent it as enabled or available on the current plan. Revisit only if the organization plan changes.
- The Supabase branch cost quote for this organization is **US$0.01344 per hour** (hourly recurring). A continuously running branch would be approximately US$0.32/day or US$9.81 per 30 days, before any other usage/overages. No branch was created. User approval is required before creating a billable branch.
- The isolated pgTAP validation remains blocked until the user explicitly approves this recurring branch cost or supplies another isolated PostgreSQL target.


### No-cost review-RPC release-contract guard — 12 November 2026
- Added static release-contract assertions to `scripts/check-supabase-edge-contract.mjs` for the branch-only active-owner migration and its pgTAP coverage. The release check now requires both privileged review RPC definitions, exactly two active-account gates, a six-assertion owner test plan, a suspended-owner fixture, and permission-denied assertions for both RPCs.
- Evaluated the new matchers against the current migration and test-file contents in-memory; all six source-contract checks matched. This is static content verification only. The Node release suite and pgTAP were not executed, and no database was created or changed.
- Changes are branch-only. Production and Testing001 remain untouched. No Supabase branch, Vercel sandbox, deployment, or paid resource was created.


### Expanded no-cost RPC validation coverage — 12 November 2026
- Expanded `supabase/tests/owner_mfa.test.sql` from 6 to 16 pgTAP assertions. In addition to owner/suspension behavior, it now checks both review RPCs remain `SECURITY DEFINER`, retain an empty `search_path`, preserve `authenticated` and `service_role` EXECUTE access, and deny `anon` EXECUTE access.
- Updated `scripts/check-supabase-edge-contract.mjs` to require the 16-assertion test plan. In-memory static verification found exactly 16 assertion calls, both active-account gates, both suspended-owner denial cases, four expected grants, and both anon-denial checks.
- This is not a pgTAP execution. The local Supabase workflow in `.github/workflows/local-privacy-integration.yml` is GitHub Actions-based and also contains legacy Cloudflare/production-deployment steps; it was not triggered or used. No paid runner, branch, database, deployment, or production mutation was used.


### Owner RPC test-contract completeness — 12 November 2026
- Tightened `scripts/check-supabase-edge-contract.mjs` so it requires the 16-assertion owner pgTAP plan, checks the actual count of `is`/`throws_ok` assertions, and verifies source coverage for SECURITY DEFINER, empty search_path, authenticated/service_role grants, and anon denial for both privileged review RPCs.
- In-memory source inspection confirms the test file contains exactly 16 assertion calls, both suspended-owner denial checks, and the migration contains both active-account gates. The release script's corresponding assertions are present. This was static inspection only; no Node test runner, pgTAP, local Supabase stack, GitHub Actions, or deployment was run.
- Production and Testing001 remain unchanged; no paid resource was created.


### Remove wildcard CORS response fallback for originless admin requests — 12 November 2026
- Updated `delete-account` and `manage-user-accounts`: when the request has no `Origin`, their response now uses the first configured exact allowlist origin rather than `Access-Control-Allow-Origin: *`. Requests with an approved Origin still echo that exact Origin; disallowed non-empty Origins are still rejected before the authenticated operation.
- Extended `scripts/check-supabase-edge-contract.mjs` to enforce both the absence of the originless wildcard sentinel and use of the configured exact fallback.
- In-memory source inspection confirms both function implementations now use the exact fallback and no longer contain the wildcard sentinel. This is not an executed Node test or live HTTP test. Existing Production deployments remain unchanged; no Supabase deploy, Vercel deploy, database mutation, or paid resource was used.


### Consolidated static contract pass and branch status — 12 November 2026
- Re-fetched the six Edge Function entrypoints, owner-review migration, owner pgTAP file, and release-contract script from the current branch. Ran 31 equivalent in-memory source assertions covering exact Vercel production-origin presence, no wildcard Vercel preview acceptance, configured wildcard filtering, registration guard ordering, HTTPS/canonical-origin validation, non-wildcard originless admin response fallback, both active-account RPC gates, all 16 pgTAP assertion calls, and the expected ACL/definer test coverage. Result: 31/31 PASS. This is not execution of the repository Node script, pgTAP, PostgreSQL, or live Edge Function HTTP.
- GitHub compare currently reports the work branch as diverged from `main` (1,828 ahead / 3 behind, 125 changed files). Do not merge, rebase, or promote automatically; first inspect the comparison and confirm the intended release base. The active work branch itself remains the only target of these changes.
- No Production or Testing001 mutation, no Vercel deployment, no Cloudflare, no GitHub Actions/CircleCI, and no paid resource.


### Phase A source review correction — 12 November 2026

- Re-read the complete current versions of all six Edge Function entrypoints and the complete `scripts/check-supabase-edge-contract.mjs` release-contract script from the active work branch.
- Found a real JavaScript matcher defect in the migration-name assertion: the dynamically constructed `RegExp` template literal used unescaped `\s` sequences, which JavaScript consumes as identity escapes rather than regex whitespace tokens. Corrected it to emit regex tokens `\\s+` and `\\b`, so the contract now correctly matches both `CREATE OR REPLACE FUNCTION` definitions. This fix is committed as `73a904bae7fc123b890d638f12d097cf49b68523`.
- Origin review: `register-esports` rejects any non-empty unapproved Origin before OPTIONS/body processing and still accepts originless server-to-server calls. `request-consultation`, `view-payment-evidence`, and `delete-payment-evidence` use HTTPS + canonical-origin + no-credentials parsing; all three preserve their intended originless server-call path. `delete-account` and `manage-user-accounts` reject non-empty unapproved Origins before authenticated operations and now use a configured exact allowlist value as the originless CORS response fallback.
- No function accepts arbitrary `*.vercel.app` origins. The consultation, evidence-view, and evidence-delete functions still accept arbitrary HTTPS subdomains under `*.company-001.pages.dev`; this is a legacy Pages trust scope, not a Vercel wildcard. Do not remove it until frontend/deployment callers are traced in Phase B.
- OPTIONS handling for the five functions other than registration occurs before the POST origin rejection. Disallowed browser origins receive a fallback allow-origin value rather than being reflected; browser CORS therefore prevents access to the response. Registration intentionally has the stricter early rejection. This ordering is recorded for the later HTTP matrix, not treated as a proven runtime result.
- The repository release-contract script was **edited but not executed**. Existing in-memory source checks are not Node test execution. No business logic, authorization path, JWT setting, deployed function, database, Auth, RLS, Storage, Production, or Testing001 resource was changed.
- Current branch comparison at this checkpoint: `main...work/template-factory-foundation-20261111` is `diverged`, 1,831 ahead / 3 behind, merge base `27fcb30c0b0f75458033decf42faa866ef6e5a28`, with 125 changed files. The supplied branch HEAD `6b72f91eda4fbe8daf194bf824050dec6396df9c` was confirmed; the matcher correction is the next commit. No merge, rebase, or promotion was performed.
- Next: Phase B must trace the actual frontend/deployment references to Pages, Workers, and Vercel origins before narrowing legacy allowlists. Then add regression assertions for the corrected matcher and continue database-test reliability review.
- Spend: ₹0. No deployment, paid runner, Supabase branch, GitHub Actions, CircleCI, or Cloudflare operation was used.


### Legacy origin dependency trace — preliminary Phase B — 12 November 2026

- Inspected the active branch's `src/main.jsx`, `package.json`, `src/services/supabase/client.js`, `vercel.json`, `vite.config.js`, `index.html`, `README.md`, `wrangler.preview.toml`, and Site Studio deployment/release documentation.
- Frontend application auth redirects use `window.location.origin`; no hard-coded Pages hostname was found in the inspected application entrypoint/configuration. The only hard-coded Worker URL found in `src/main.jsx` is a legacy event hero background asset at `https://company-001.bhavishyanamdeo23.workers.dev/images/arctic-winter/main-artwork.png`. This is an actual asset dependency, not an app-origin declaration; replacing it requires confirming the asset is available elsewhere.
- README contains historical deployment references to the Worker production host and a Pages preview host `4fdcb7ed.company-001.pages.dev`, and historical GitHub Pages routing notes. These are documentation/history, not proof that the current Vercel app still calls those origins.
- `wrangler.preview.toml` remains in the branch as a legacy configuration artifact. It was only read; no Wrangler/Cloudflare command was run. Vercel config and Vite config inspected here contain no Pages/Workers/Vercel hostname allowlist.
- The three broad Pages suffix allowlists remain in `request-consultation`, `view-payment-evidence`, and `delete-payment-evidence`; the registration function's environment default also lists Pages root/www and Worker origin. The two admin functions default to Pages root. No arbitrary Vercel preview hostname pattern exists in any of the six source files.
- Strengthened `scripts/check-supabase-edge-contract.mjs` to reject both literal `*.vercel.app` entries and dynamic hostname-suffix acceptance of `.vercel.app`. Commit: `2f6299e147ba9bc4c79289909ed6b6934eb188b8`. A small standalone Node check confirmed the corrected RPC matcher matches the actual migration's CREATE OR REPLACE definition; this is not execution of the repository release script.
- Phase B remains open: the Worker asset must be replaced or retained deliberately, and any historical Pages consumers/bookmarks must be ruled out before allowlists are narrowed. No legacy origin was removed.
- Production and Testing001 unchanged. No deploy, HTTP request, GitHub Actions, CircleCI, Cloudflare, or paid resource. Spend ₹0.


### Phase C — owner RPC pgTAP reliability review — 12 November 2026

- Re-read the full 16-assertion `supabase/tests/owner_mfa.test.sql`, the active-owner migration, `supabase/config.toml`, `package.json`, and the full Edge Function release-contract script.
- Confirmed the test's 16 assertions are accounted for: ten SECURITY DEFINER/search_path/EXECUTE ACL checks, four owner/organizer role and password-session behavior checks, and two suspended-owner RPC denials. The transaction ends with `finish()` and `ROLLBACK`; fixture writes are not intended to persist.
- Found fixture nondeterminism: `auth.users ... ON CONFLICT (id) DO NOTHING` could reuse an existing test UUID with stale suspension metadata. Changed it to upsert the expected email and trusted `raw_app_meta_data`, clear `banned_until`, and refresh `updated_at`. The entire test transaction still rolls back. Commit: `2676b9618bfc4d83aaab46bbe3a96fa513d26312`.
- Extended the release-contract script to require deterministic auth fixture reset and transaction rollback. Corrected the script's regex-literal escaping during review. Final source-contract change commit: `08db9b669bf29a48ced04284c285bde4e397baf0`.
- In-memory verification of retrieved source returned: 16 assertion calls; plan(16); deterministic auth fixture upsert; pgtap extension declaration; finish/rollback; exactly two active-account gates; both expected RPC definitions; and both new script regexes matching. This is not Node execution of the repository script and not pgTAP execution.
- Schema assumptions: Supabase migration/test environment must provide `auth.users` (including `banned_until` and `raw_app_meta_data`), `public.profiles`, `extensions` schema with pgTAP, authenticated/anon/service_role roles, and the existing helper functions. `supabase test db` applies the repository migration sequence before test files; the test does not provision these base Supabase objects itself.
- No free executable PostgreSQL path is available in this session runtime: `node`/`npm` exist, but `psql`, `pg_prove`, Supabase CLI, Docker/Podman, `pg_ctl`, `initdb`, and Deno are unavailable. No database or container was installed or started. A Supabase paid branch remains disallowed. Local pgTAP execution is therefore blocked until a genuinely isolated free PostgreSQL/Supabase environment with pgTAP is available.
- Production and Testing001 unchanged. No deployment, HTTP request, paid resource, GitHub Actions, CircleCI, Cloudflare, or Supabase branch. Spend ₹0.


### Phase D — fresh Production advisor review and risk disposition — 12 November 2026

- Ran fresh read-only Production security, performance and health advisors for project `zkzgkovwktljfuuuhivk` (observed 2026-11-12 14:36 UTC). No health notices were returned.
- Security advisor still reports four authenticated-callable SECURITY DEFINER RPCs: `provision_organizer_template_draft`, `review_event_publication`, `review_organizer_application`, and `review_registration_payment`. These are intentional API boundaries with reviewed authorization; do not revoke authenticated EXECUTE or switch to INVOKER without a replacement design. The two privileged review RPCs have the branch-only active-account gate; migration remains unapplied.
- Security advisor reports `private.account_deletion_jobs` with RLS enabled and no policies. A fresh read-only grant query shows table privileges only for `postgres` (SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER). This is consistent with the private service-managed queue; no public policies or grants should be added.
- Leaked-password protection remains disabled. Prior plan verification confirms the organization is Free and this feature is unavailable through the current plan path. No setting change is possible within the ₹0 constraint; retain as a documented plan limitation.
- Performance advisor still reports exactly three unindexed FKs: `platform_finance_entries.organizer_id`, `platform_finance_entries.recorded_by`, and `platform_storage_settings.updated_by`. The branch-only additive B-tree migration covers these three columns. It remains unapplied because there is no isolated validation database. Do not apply to Production or Testing001.
- Five indexes remain advisor-flagged unused: `registrations_event_idx`, `consultation_requests_status_created_at_idx`, `payment_evidence_organizer_file_size_idx`, `platform_finance_entries_created_at_idx`, and `platform_finance_entries_type_created_at_idx`. A read-only `pg_stat_user_indexes` query showed `idx_scan = 0` and sizes of 8–16 KiB at observation time. This is insufficient evidence to drop them; observation duration and future query plans are unknown. No index was dropped.
- Re-reviewed payment-evidence deletion ordering: Storage object removal happens before deleting the `payment_evidence` row. If Storage succeeds and the row deletion fails, the row can remain without an object. The endpoint returns 503; unlike account deletion's durable job workflow, there is no dedicated evidence-deletion reconciliation queue. Supabase Storage docs confirm `remove()` is the supported object-deletion API but do not establish missing-object retry semantics. Do not assume retries are idempotent; a future fix needs an explicit, tested reconciliation design.
- Runtime verification matrix prepared, not executed: (1) OPTIONS with approved Production Origin; (2) OPTIONS with unapproved Origin; (3) originless request; (4) invalid bearer token; (5) valid session without evidence ownership; (6) suspended account; (7) approved organiser owner viewing evidence; (8) 60-second signed URL expiry; (9) confirm no mutation occurs in every test. Do not test deletion with an owner token. No current safe HTTP invocation tool is available, and no requests were sent.
- All Production interactions in this phase were read-only advisor/catalog queries. No DDL, data, Auth, RLS, Storage, Edge Function, secret, or deployment mutation. Testing001 untouched; no paid resource; spend ₹0.


### Phase F — branch ancestry and release-source assessment — 12 November 2026

- Final compare at this checkpoint: `work/template-factory-foundation-20261111` is **1,849 commits ahead / 3 behind** `main`, status `diverged`, merge base `27fcb30c0b0f75458033decf42faa866ef6e5a28`, 125 changed files. Current branch HEAD before this documentation update: `7d2eb37296823baf88d52af826b2ad8780e782ce`.
- Inspected the three main-only commits after the merge base: `a72d5a630b65ba71035c3dbfd77e9c4be5116b1e` removes `template-ideas/README.md`; `100dbcc2e4df6ac2b22084e0993d549fef39268b` deletes `public/images/arctic-winter/main-artwork.png`; `71361a57d2f37774b26765eb64400266200e13a6` adds responsive discard-action CSS under `src/site-studio/professional-editor/professional-editor.css`.
- The 125-file compare includes the full Site Studio/template-factory/Professional Editing work, docs, test suites, Supabase migrations and Edge Function changes. It is not a security-only change set. The branch is therefore not a clean release source for a narrowly scoped Production security release without a separate reviewed release-branch strategy.
- No ancestry rewrite, cherry-pick, merge, rebase, branch creation, PR, or promotion was performed. The current branch remains the working branch only; do not merge it wholesale into `main` based solely on ahead/behind counts.
- Production and Testing001 remain unchanged. No deployment or paid resource; ₹0.


### Final source-contract checkpoint — 12 November 2026

- Re-fetched all six current Edge Function sources, the release-contract script, the owner-review migration and pgTAP test from the active branch after the Phase A–D changes.
- Ran 36 equivalent in-memory source assertions. All passed: exact Vercel production origin in all six; no literal or suffix wildcard Vercel origin; HTTPS/canonical-origin checks in the three URL-parser handlers; non-wildcard originless fallback in both admin handlers; registration guard before OPTIONS; escaped dynamic RPC regex; 16 pgTAP assertion calls; deterministic fixture upsert; rollback; both active-account gates and both RPC definitions. This is **not** execution of `npm run test:release`, the repository Node script, pgTAP, PostgreSQL, or live HTTP.
- Current pre-documentation HEAD: `d931a1dac830036c91589d1c6c2214a26b8664c7`. Compare against `main`: 1,852 ahead / 3 behind, diverged, merge base `27fcb30c0b0f75458033decf42faa866ef6e5a28`, 125 changed files. No merge/rebase/promotion.
- No Production or Testing001 change, no Vercel/Supabase deployment, no GitHub Actions/CircleCI/Cloudflare, no paid resources. Spend ₹0.


### Phase B — legacy origin caller trace and Vercel-only source allowlists — 12 November 2026

- Traced all 44 tracked frontend JavaScript/TypeScript source modules under `src/` for Edge Function invocations and legacy Pages/Workers host references. The application callers are: `register-esports` from `src/main.jsx`; `request-consultation` from `src/CompanyHome.jsx`; `view-payment-evidence` from `src/OrganizerWorkspace.jsx`; `manage-user-accounts` from `src/OwnerPanel.jsx`; and `delete-account` from `src/main.jsx`. No frontend caller for `delete-payment-evidence` was found in the complete `src/` source scan; the function remains protected and was not removed.
- Confirmed frontend requests use the configured Supabase client/API and browser deployment origin. The known production Vercel origin is `https://company-001.vercel.app`. `vercel.json` and `vite.config.js` contain no legacy origin allowlist. README's Pages/Workers URLs are historical deployment notes; `wrangler.toml` and `wrangler.preview.toml` remain legacy config artifacts and were not used or changed.
- Pinned all six Edge Function source allowlists to the exact Vercel production origin. Removed broad `*.company-001.pages.dev` trust and Pages/Workers origin entries. For `register-esports`, `delete-account`, and `manage-user-accounts`, removed `ALLOWED_ORIGINS` environment overrides so unverified legacy values cannot silently re-enter the allowlist. The other three handlers now compare only the exact Vercel hostname/origin.
- Updated originless response fallbacks in consultation, evidence view/delete, registration and both admin functions to the exact Vercel origin. Kept originless requests accepted for server-to-server compatibility: registration only rejects when an Origin is present and unapproved; consultation/view/delete evidence return true for missing Origin; account/admin handlers retain `!origin` authorization-path behavior. Authentication, ownership and business logic were not intentionally changed.
- Updated `scripts/check-supabase-edge-contract.mjs` to enforce no Pages/Workers trust, no Vercel preview wildcard, exact Vercel allowlists, and originless fallback compatibility. 48 equivalent in-memory source assertions passed against freshly fetched source. This is not execution of the repository Node script or automated test suite.
- Remaining legacy dependency: `src/main.jsx` still references the Worker-hosted Arctic Winter hero image. The referenced asset exists in this work branch at `public/images/arctic-winter/main-artwork.png` (6.7 MB), but `main` contains a later deletion of that asset. It is a media dependency, not an Edge Function CORS origin. It was not rewritten because the active production/preview asset availability and release merge outcome are not yet proven. Historical Pages links and Wrangler config are retained as documentation/config history, not used as Edge Function origins.
- No Production or Testing001 change, no secret change, no deployment, no HTTP request, no GitHub Actions/CircleCI/Cloudflare execution, no paid resource. Spend ₹0.


### Additional Phase A finding — account-management owner activity gate — 12 November 2026

- Full authorization review found `manage-user-accounts` authenticated the caller and checked `platform_role = owner`, but did not independently enforce the account-active predicate before owner actions.
- Added a service-role RPC call to `public.is_account_active_for_user` immediately after JWT validation and before profile/owner-role authorization. RPC errors fail closed; `actorActive !== true` returns 403. Existing self-target, owner-target, owner-role, and destructive confirmation rules remain in place.
- Expanded `scripts/check-supabase-edge-contract.mjs` to lock down registration/consultation honeypot and rate limits, published-event/approved-organiser gates, evidence JWT/active-account/owner exclusion/approved ownership/60-second signed URL, account deletion recent-auth/email/confirmation/durable workflow, and account-management active-owner/self-target/owner-target/confirmation controls.
- 48 in-memory source assertions were previously run before this final change. The latest expanded source contract has not yet been executed with Node. No Edge Function deployment or HTTP request was made. This change is branch-only; Production and Testing001 remain unchanged.


### Current follow-up checkpoint — source contract, database test review and ancestry — 12 November 2026

- Current branch HEAD: `c42d6f5e5e6e3d43fbb2696d06787ae13531a070` ([commit](https://github.com/bhavishyacodz/Company-001/commit/c42d6f5e5e6e3d43fbb2696d06787ae13531a070)). This checkpoint includes the six-function exact Vercel origin policy, active-owner check in `manage-user-accounts`, expanded Edge Function contract assertions, and all three required documentation updates.
- Freshly re-fetched the six complete Edge Function source files, release-contract script, owner pgTAP test and active-owner migration. Ran 53 equivalent in-memory source assertions: 53/53 passed. Coverage includes exact Vercel origin/no Pages or Workers/no wildcard, originless behavior, HTTPS/canonical origins, registration guard ordering, core auth/ownership/business invariants, 16 pgTAP assertions, deterministic fixture upsert/rollback, and both active-account migration gates. This is source-level in-memory verification only; `npm run test:release`, Node tests, pgTAP, PostgreSQL, HTTP and browser tests were not executed.
- Re-reviewed all 16 pgTAP assertions. The apparent 15/16 result from an earlier inspection was caused by an overly broad inspection expression; a corrected check confirmed the intended SECURITY DEFINER and empty-search-path assertions are present for both RPCs. Fixture inserts/upserts occur inside `BEGIN` and end in `ROLLBACK`; the test resets fixture email, trusted suspension metadata, `banned_until`, and `updated_at` on conflict. No live database execution is claimed.
- `supabase/config.toml` targets PostgreSQL 17 and disables local Edge Runtime. `package.json` has no database-test script. A genuinely free isolated PostgreSQL/pgTAP runtime is not available in the current execution environment; do not use Production or Testing001 and do not create the quoted-cost Supabase branch.
- Rechecked Phase D findings: keep the three-column additive FK index migration branch-only; do not drop the five advisor-unused indexes based on zero scans in a short observation window; retain the private deletion queue with no client grants/policies; leaked-password protection remains unavailable on the Free plan; password-only owner login remains an intentional documented tradeoff; payment-evidence deletion still has the Storage-success/row-delete-failure reconciliation gap. No unjustified migration or index removal was added.
- Corrected ancestry analysis: branch HEAD is 1,876 commits ahead / 3 behind `main`, status `diverged`, merge base `27fcb30c0b0f75458033decf42faa866ef6e5a28`, 125 changed files. The supplied branch baseline `393df74a74f2b95d598d877f234cb4b8645f76a7` is itself 1,855 commits after that merge base; the work branch has 21 commits after the supplied baseline. The three `main`-only commits are `a72d5a630b65ba71035c3dbfd77e9c4be5116b1e` (remove `template-ideas/README.md`), `100dbcc2e4df6ac2b22084e0993d549fef39268b` (delete `public/images/arctic-winter/main-artwork.png`), and `71361a57d2f37774b26765eb64400266200e13a6` (add Professional Editor responsive discard CSS). The branch's 125-file diff is the wider Site Studio/template factory/Professional Editing project, not a focused security release. No merge, rebase, cherry-pick, branch creation or promotion is safe to do automatically.
- Production Edge Functions remain at the supplied inventory v11/v9/v8/v6/v6/v2 with original JWT settings; this work did not deploy them. Production and Testing001 remain unchanged. No deployment, HTTP request, paid resource or spend; ₹0.


### Phase D follow-up — foreign-key index migration contract — 12 November 2026

- Rechecked the branch-only additive index migration against the table-definition migrations. It covers exactly the three Production advisor findings: `platform_finance_entries(organizer_id)`, `platform_finance_entries(recorded_by)`, and `platform_storage_settings(updated_by)`. Each index name is unique in the inspected defining migrations; no existing duplicate index declaration was found in the relevant table-creation history.
- Extended `scripts/check-supabase-edge-contract.mjs` to require those exact three `CREATE INDEX IF NOT EXISTS` statements and to reject extra index statements in this narrowly scoped migration. An equivalent in-memory check passed all three column/name matches and the exact count of three. The repository Node script has not been executed.
- This does not validate index build behavior, lock impact, query plans, or production advisor resolution. Migration remains branch-only until a free isolated PostgreSQL validation path exists. Production and Testing001 unchanged; no deployment or spend (₹0).


### Current source-versus-deployment reconciliation — 12 November 2026 (20:56 IST)

- Fresh read-only inspection confirms Production project `zkzgkovwktljfuuuhivk` remains `ACTIVE_HEALTHY` on PostgreSQL 17.11. All six Edge Functions are ACTIVE at `register-esports` v11 (JWT false), `request-consultation` v9 (false), `view-payment-evidence` v8 (true), `delete-account` v6 (true), `manage-user-accounts` v6 (true), and `delete-payment-evidence` v2 (true).
- Re-fetched the deployed `index.ts` for all six functions and compared each with the active work-branch source. **None of the six entrypoints is byte-for-byte identical to the current branch source.** The live sources still accept legacy Pages/Workers origins in addition to the exact Vercel production origin; the branch sources pin trust to `https://company-001.vercel.app` only. Production therefore currently accepts the known Vercel origin, but its legacy origin trust has not yet been removed. No production function was deployed during this recheck.
- Specific authorization drift: Production `manage-user-accounts` v6 does not contain the new authenticated-actor `is_account_active_for_user` gate. The branch version verifies the actor's account is active immediately after JWT validation and before reading the owner role; RPC errors fail closed and inactive actors receive 403. This protection is branch-only and is **not live in Production**. Other reviewed business/auth checks remain present in the deployed sources; this statement does not claim complete semantic equivalence.
- JWT verification settings match the established inventory and were not changed. No live HTTP request was sent; ACTIVE status and source retrieval do not prove CORS or workflow runtime behavior.
- Fresh Production migration inventory contains 37 applied migration records. The current work branch contains 48 SQL migration files; 37 versions are already present in Production and 11 are branch-only: nine Site Studio/template-factory migrations plus `20261112100000_index_finance_and_storage_foreign_keys.sql` and `20261112150000_require_active_owner_for_review_rpcs.sql`. No Production migration version is missing from the branch. Keep all 11 branch-only migrations unapplied; do not mix the nine Site Studio migrations into a narrow security release.
- Fresh read-only advisors: no health notices; security findings remain four authenticated-callable SECURITY DEFINER RPCs, leaked-password protection disabled, and the private deletion queue without policies; performance findings remain three unindexed FKs and five advisor-unused indexes. No grants, policies, indexes, settings, data, or schema were changed.
- Found and fixed a defect in the release-contract script's FK-index statement-count assertion: a double-escaped regex literal matched the characters `\\s` rather than whitespace and would have returned a false zero. Corrected it to a real whitespace regex and added an ordering assertion that the account-management active-owner gate executes before the owner-profile read. Commit: `55730ec07661c47c3bdd5e5ce6658e50d7d22d04` (regex fix); `e337962fd7efcad6fee2708ef44636e907094b2f` (owner-gate ordering test).
- Fresh equivalent in-memory checks passed 56/56 across all six branch sources, helper/migration contracts, FK index targets/count, review-RPC migration, and pgTAP structure. This is **not** execution of `npm run test:release`, the Node script, PostgreSQL/pgTAP, HTTP, or browser tests.
- Current branch comparison after the source/test updates: 1,886 ahead / 3 behind `main`, diverged, merge base `27fcb30c0b0f75458033decf42faa866ef6e5a28`, 125 changed files. The branch is still a broad Site Studio/Professional Editing integration branch, not a focused Production security release.
- Production and Testing001 were not mutated. No Edge Function deployment, SQL migration, Vercel deployment, HTTP request, GitHub Actions/CircleCI/Cloudflare operation, paid resource, or spend (₹0).


## Payment-evidence deletion reconciliation investigation — 12 November 2026

### Exact branch source reviewed
- Re-read the six-function release-contract script and current `delete-payment-evidence/index.ts` at branch HEAD `c884984010fb7b3069f9badc20dc03d87d616cfc`. The endpoint authenticates the bearer token, checks active-account status, excludes platform owners, loads the evidence row, verifies approved organiser ownership, calls Storage `remove([private_object_path])`, and only then deletes the `payment_evidence` row scoped by evidence and organiser IDs.
- Confirmed the private `payment-evidence` bucket is created non-public with a 3 MiB object limit and image MIME allowlist. Its authenticated SELECT policy joins the metadata row to the owning approved organiser; no browser delete policy is added by the reviewed migrations. The function uses the service-role Storage client.
- The endpoint checks the Storage `error` field but does not inspect `data`; it then attempts the metadata delete. If Storage succeeds and the database delete fails, the current response is 503 while the metadata row remains. A retry's behavior for an already-missing object is not established by the repository or official API contract.

### Storage semantics evidence and limitation
- Supabase Storage documentation requires deleting objects through the Storage API rather than deleting Storage metadata through SQL. The JavaScript `remove` reference documents a returned array of deleted file objects and an error result, but does not promise that deleting a nonexistent path is idempotent or returns success. Therefore no code may treat a repeated remove as safe based on assumption alone. References: [Delete Objects](https://supabase.com/docs/guides/storage/management/delete-objects), [JavaScript remove](https://supabase.com/docs/reference/javascript/file-buckets-remove).
- Do not delete `storage.objects` rows with SQL. Preserve registration/participant records; the evidence row is separate metadata and deletion must remain organizer-scoped.

### Safe design proposal — not implemented
1. Introduce a durable, private, service-role-only deletion-job record that survives deletion of the evidence metadata. Store immutable evidence ID, organizer ID, bucket ID, object path, requester ID, request time, attempt count, state, last error classification and completion time. Do not add a cascading FK to `payment_evidence`; the job must outlive metadata deletion. Add a uniqueness/idempotency key for one active/completed deletion intent per evidence ID/object path.
2. Enqueue the job before attempting irreversible Storage deletion. The enqueue operation must validate the evidence ID + organizer ownership in one database transaction and capture the exact object path; the browser must never supply an object path. Return a pending state rather than claiming permanent deletion.
3. A service-role-only processor claims jobs safely (row lock/lease), calls Storage API `remove`, and only after a confirmed Storage outcome deletes the matching `payment_evidence` row using both evidence and organizer IDs. Never touch `registrations`. Mark the job complete in a transaction after metadata cleanup. If metadata deletion fails after object deletion, retry the database cleanup without repeating Storage deletion where the job records a confirmed successful Storage result.
4. Treat ambiguous network/time-out outcomes as unknown, not success. Before retrying Storage deletion, use a documented and tested existence/reconciliation check or retain the job for manual review. Only classify missing-object as already removed if the Storage API's concrete response has been verified against an isolated runtime. Do not infer idempotency from the `remove` signature.
5. Define a bounded retry/backoff and terminal manual-review state; log only event IDs/error classes, never object contents, signed URLs, tokens or payment evidence. Keep queue table grants revoked from anon/authenticated and use a service-role-only RPC/processor.
6. Add failure-injection tests for enqueue failure, Storage rejection, Storage timeout/unknown outcome, Storage success + DB delete failure, duplicate requests, retry after partial completion, wrong organiser, suspended account, missing metadata, and proof that registration rows remain unchanged.

### Validation gate / current status
- No deletion ordering or endpoint behavior was changed. The queue design needs schema/privilege review, an explicit free isolated PostgreSQL 17 + pgTAP runtime, and a Storage test bucket before implementation can be justified. Testing001 and Production are prohibited as test targets.
- The Node release-contract script cannot be truthfully reported as executed from this session: the connected GitHub file API provided source text, but no exact branch checkout/worktree with the complete file set and Node runtime was available to execute `npm run test:release`. Prior 56/56 equivalent in-memory assertions remain static only. pgTAP/PostgreSQL, HTTP and browser tests were not run.
- Production and Testing001 were not queried or mutated during this investigation. No Edge Function deployment, migration, Vercel deployment, branch promotion, or paid resource was created. Spend: ₹0.
- Next: obtain an exact checkout of this branch in an approved free local runtime; execute the Node release script; continue reviewing the evidence table definition and all deletion callers; then validate the queue design and failure semantics in an isolated local Storage-compatible test harness before writing code.


## Vercel production fast-track checkpoint — 12 November 2026

- Verified the existing Vercel Hobby project `company-001` (project ID `prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`) is linked to `bhavishyacodz/Company-001`. Production domains include `company-001.vercel.app` and the Git-main Vercel domain. Latest observed main production deployment is READY at commit `71361a57d2f37774b26765eb64400266200e13a6`.
- Read Vercel environment-variable metadata without decrypting values. Production has `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` entries documented as Production Supabase project `zkzgkovwktljfuuuhivk`. Preview has branch-scoped equivalents for `work/template-factory-foundation-20261111` documented as Testing001. No secrets or decrypted values were read or changed.
- Latest observed work-branch Preview deployment at commit `e337962fd7efcad6fee2708ef44636e907094b2f` failed during `npm run build`. The build log showed exactly two stale release-invariant failures: consultation and private payment-evidence checks still required the legacy Worker/Pages origins, while both handlers now intentionally allow only the exact Vercel production origin.
- Updated only `scripts/check-release-invariants.mjs` to align those two assertions with the Vercel-only origin policy and explicitly reject the old Worker/Pages origins. Commit: `ed91afd0f3092fada7921f9ccf0a5081697ecc76`. Six equivalent in-memory assertions passed against the updated checker and both Edge Function sources. This is static source verification only; `npm run test:release`, `npm run test:site-studio`, and a fresh Vercel build have not yet been observed after the fix.
- Current branch compare: 1,893 ahead / 3 behind `main`, diverged, 125 changed files; merge base `27fcb30c0b0f75458033decf42faa866ef6e5a28`. Do not merge/rebase/promote the broad work branch automatically.
- Production database history remains 37 applied migrations; the work branch has 11 additional migration files (9 Site Studio/template-factory and 2 security/audit). Do not apply these to Production or Testing001 without isolated PostgreSQL validation and an explicit migration plan. The current Site Studio feature set may require its nine schema migrations, so Production deployment is not yet certified database-compatible.
- No Supabase mutation, migration, Edge Function deployment, Vercel production deployment, environment-variable change, branch promotion, Cloudflare, GitHub Actions, CircleCI, paid resource, or spend. ₹0. Production and Testing001 remain unchanged.
- Immediate next actions: verify Vercel creates a new Preview deployment for commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`; inspect its build logs; then perform the smallest safe Production schema/function compatibility check before any Production deployment.


## Read-only Production compatibility check and successful Preview build — 12 November 2026

- Rechecked Production Supabase `zkzgkovwktljfuuuhivk` using read-only project, migration, schema, Edge Function, advisor and SQL metadata queries. Project status: `ACTIVE_HEALTHY`; PostgreSQL 17.11.0.003. Applied migration count: 37; latest applied migration `20261104150000_harden_private_plan_and_quota_trigger_functions`.
- Confirmed all six Site Studio foundation tables are absent from Production: `site_package_releases`, `site_projects`, `site_drafts`, `site_versions`, `site_publications`, and `site_enquiries`. Confirmed no Site Studio RPCs among `create_site_draft`, `load_site_draft`, `save_site_draft`, `publish_site_version`, `unpublish_site`, `get_published_site`, and `submit_site_enquiry`. Confirmed the `site-studio-assets` Storage bucket is absent. These are direct read-only SQL metadata results; no application/user rows were read or changed.
- This is a hard compatibility blocker for deploying the current Site Studio feature set against Production: the UI routes and editor require the missing tables/RPCs/assets bucket. The nine Site Studio migrations in the work branch are the schema package that creates these capabilities and applies their RLS/grants/Storage boundaries. Do not deploy Site Studio as a fully working Production feature until this schema package is validated and an explicit Production migration plan is approved. The two additional branch-only security/performance migrations are separate and are not prerequisites for basic Site Studio schema availability.
- Confirmed six deployed Production Edge Functions remain ACTIVE with versions/JWT settings: register-esports v11/false; request-consultation v9/false; view-payment-evidence v8/true; delete-account v6/true; manage-user-accounts v6/true; delete-payment-evidence v2/true. No function deployment performed.
- Fresh read-only advisors: four authenticated-callable SECURITY DEFINER RPC warnings; leaked-password protection disabled; private account-deletion queue has RLS and no policies (service-role-only design); three unindexed FK notices; five unused-index notices; no health notices. No policies/grants/indexes were changed.
- Created Vercel Preview deployment `dpl_AG5cMDBwKu6ku4qerM3ha1LxCWHL` for commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`. It reached READY at `https://company-001-ntxeajn71-bhavishyacodzs-projects.vercel.app`. Vercel build completed; `package.json` prebuild runs `npm run test:release` and `npm run test:site-studio`, and the deployment passed the prebuild gate. Retrieved build-log pages showed no failing release checks or Node test failures; no exact total test count is asserted because the log retrieval was capped. The Preview is branch-scoped to Testing001, not Production.
- The latest observed Production deployment remains READY on `main` at commit `71361a57d2f37774b26765eb64400266200e13a6`. No Production deployment was created or promoted.
- No Production/Testing001 data mutation, migration, Storage change, Auth/RLS change, Edge Function deployment, Vercel Production deployment, secret read/decryption/change, merge/rebase/promotion, Cloudflare, GitHub Actions, CircleCI, paid resource or spend. ₹0.
- Next: complete a migration-by-migration static review of the nine Site Studio migrations, arrange a free isolated PostgreSQL 17/pgTAP validation target, then request explicit approval before applying the validated Site Studio schema package to Production. Only after that should the Production-target Vercel build be created and verified.


## Production fast-track migration review — 12 November 2026 (current session)

- Reconfirmed Production Supabase project `zkzgkovwktljfuuuhivk` is ACTIVE_HEALTHY on PostgreSQL 17.11.0.003. Migration history is 37 entries, latest `20261104150000`. Read-only catalog checks again returned NULL for all six Site Studio tables (`site_package_releases`, `site_projects`, `site_drafts`, `site_versions`, `site_publications`, `site_enquiries`) and zero `site-studio-assets` buckets. No schema/data mutation occurred.
- Reviewed the complete SQL text of all nine Site Studio migrations in order: `20261111014424`, `20261111014506`, `20261111014630`, `20261111015013`, `20261111021320`, `20261111022156`, `20261111022807`, `20261111023128`, `20261111030200`. Dependency order is coherent: base tables/RLS/initial RPCs; published snapshot read path; anonymous grant narrowing; private write-boundary routines and least-privilege grants; publish-upsert ambiguity correction; public enquiry submission/rate-limit boundary; public-read image bucket with owner-scoped upload/delete; storage policy qualification correction; Solstice package release registration.
- Static security review: all six data tables have RLS enabled in the foundation migration; owner policies bind to `auth.uid()`; migration 3/4 explicitly revoke broad table/function grants and regrant narrow access; public reads are limited to published snapshot columns/rows; authenticated write operations are routed through narrowly scoped private SECURITY DEFINER routines with empty search_path and explicit caller/owner checks; public RPC wrappers remain SECURITY INVOKER. The enquiry path is intentionally public, validates input, enforces a per-project per-minute request cap, and writes only against a currently published site. Storage bucket is intentionally public-read for published imagery, while upload/delete policies are owner/project-path scoped; it is NOT a private-read bucket. No table drops, truncates, data deletes, or destructive existing-user-data statements were found. Migration 8 drops/recreates only its two named Storage policies. Migration 7 uses ON CONFLICT to set bucket configuration; preflight the bucket ID/configuration before execution. Migration 9 uses ON CONFLICT to activate the Solstice package release.
- Review limitation: static source review is not a PostgreSQL execution. No migration was applied and no SQL syntax/behavior, RLS, Storage API, pgTAP, or failure-injection test was executed. A free PostgreSQL 17 candidate exists (Neon Free advertises PostgreSQL 17 and no credit card), but pgTAP availability and faithful Supabase Auth/Storage schema emulation were not established. Therefore no isolated path meeting the full PostgreSQL 17 + pgTAP + Supabase compatibility requirement is yet verified; do not claim Phase B complete. A browser PGlite playground is not an adequate substitute for Supabase integration tests.
- Reconfirmed six Production Edge Functions remain ACTIVE with original JWT settings: register-esports v11/false, request-consultation v9/false, view-payment-evidence v8/true, delete-account v6/true, manage-user-accounts v6/true, delete-payment-evidence v2/true. All six live entrypoints differ from work-branch source; live sources still contain legacy Pages/Workers origin acceptance while branch sources do not. Branch manage-user-accounts includes an active-owner gate absent from live. No Edge Function deployment performed.
- Rechecked Vercel project metadata without decrypting environment variables. Production `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are present with comments identifying Production project `zkzgkovwktljfuuuhivk`; Preview equivalents are branch-scoped to Testing001 for `work/template-factory-foundation-20261111`. No values were decrypted or changed. Additional legacy/non-VITE Supabase environment variable names exist in Production metadata; their necessity and client exposure should be reviewed separately, without retrieving secret values.
- Vercel Preview remains READY at `https://company-001-ntxeajn71-bhavishyacodzs-projects.vercel.app` for commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`. Latest observed Production deployment remains READY on `main`, commit `71361a57d2f37774b26765eb64400266200e13a6`; production domain `https://company-001.vercel.app` is verified. No Production deployment was created. No browser/end-to-end journey was executed.
- Release decision: DO NOT deploy the Site Studio work branch to Production yet. The missing schema is a hard blocker, and the branch is still broadly diverged from main. Keep the two separate branch-only migrations `20261112100000_index_finance_and_storage_foreign_keys.sql` and `20261112150000_require_active_owner_for_review_rpcs.sql` excluded from the basic Site Studio release. Prepare a minimal reviewed release branch/artifact only after migration validation; request explicit approval before applying any of the nine migrations to Production.
- No Production or Testing001 migration, data, Auth, RLS, Storage or Edge Function change; no Vercel Production deployment; no merge/rebase/cherry-pick/promotion; no paid resource; spend ₹0. The next blocker is a genuinely isolated PostgreSQL 17 + pgTAP/Supabase-compatible validation target, followed by explicit approval for the nine-migration Production schema release.


## Follow-up validation preparation — 12 November 2026

- Added `supabase/tests/site_studio_security.test.sql` at commit `a5ab5ed281eb311d4c30b20d84240c9eff6210d7`. This pgTAP contract checks the six relations, RLS enablement, seven public RPC signatures, SECURITY DEFINER vs SECURITY INVOKER boundaries, anonymous column/table/function privileges, authenticated write-boundary grants, and Storage bucket/policy presence. It is deliberately marked for an isolated local Supabase database only. It has NOT been executed; do not report a test pass.
- New free-validation candidate research: Neon officially documents PostgreSQL 17 on its Free plan with no credit card requirement; the provider extension catalog lists pgTAP as packaged/supported on Neon PostgreSQL 17. Sources: https://neon.com/blog/postgres-17 and https://pg.center/ext/cloud/neon/ (extension catalog snapshot dated 2026-08-24). This makes Neon a promising $0 SQL/pgTAP sandbox, but not a Supabase-equivalent environment: Supabase Auth and Storage behavior are not provided by plain Neon. A compatibility harness would need isolated role/schema/function stubs for `anon`, `authenticated`, `auth.users`, `auth.uid()`, `storage.buckets`, and `storage.objects`; results would validate PostgreSQL DDL, function compilation, grants and policy metadata only, not actual Supabase Auth/Storage API integration. No Neon account/project was created and no external database provisioned.
- Supabase documents an experimental native runtime for Linux amd64/arm64 that can run local Supabase services without Docker on supported Linux distributions; this is the best full-stack validation option when a supported execution host with Supabase CLI/network is available. Sources: https://supabase.com/docs/guides/local-development/docker-and-native-runtimes and https://supabase.com/features/local-development. Current connected execution container is Linux x86_64 but has no Docker, Podman, Supabase CLI or psql; no local Supabase stack was started. The experimental runtime has not been attempted here.
- Phase B remains BLOCKED / not executed. Next best sequence: use a genuinely isolated Neon Free PostgreSQL 17 + pgTAP sandbox for SQL compilation/privilege/RLS metadata checks only (after account/project provisioning is explicitly authorized and all Supabase compatibility stubs are authored), then run the same migrations and pgTAP tests against a local Supabase native runtime for actual Auth/Storage integration. Never use Production or Testing001 for these tests.
- No Production or Testing001 changes, no new external DB provisioned, no migrations executed, no Edge Function deployment, no Vercel Production deployment, no secrets decrypted, and no spend. ₹0.


## Neon SQL-validation harness prepared — 12 November 2026

- Added `supabase/validation/neon_supabase_compat_setup.sql` at commit `2841da074689fef013077f057a607965a3073afd`. It creates minimal `anon`/`authenticated` roles, `auth.users`, an `auth.uid()` claim stub, and minimal Storage catalog tables/RLS so the Site Studio migrations can be checked for PostgreSQL 17 DDL/function compilation and grant/policy metadata on a disposable Neon database.
- This harness is explicitly NOT a Supabase emulator. It cannot validate GoTrue/Auth token behavior, PostgREST, actual Storage API behavior, Supabase-managed triggers, realtime, Edge Functions or end-to-end ownership through the Supabase client. A real local Supabase runtime is still required for those checks.
- Neither the harness nor pgTAP test suite has been executed. No Neon account/project was created, no connection string requested or stored, and no external database was provisioned. Phase B remains not executed. The next actual execution step requires a free isolated PostgreSQL 17 sandbox to be provisioned by an authorized account holder, then run the scaffold, nine migrations and pgTAP suite; follow with a real local Supabase runtime test for Auth/Storage semantics.
- No Production/Testing001 changes, no data/schema mutation, no Edge Function or Vercel Production deployment, no secrets accessed/decrypted, no paid resource or spend. ₹0.


## Site Studio deployment/database environment guard — 12 November 2026

- Investigated the Production Site Studio pause banner. Root cause: `SiteStudioApp.jsx` previously allowed only the Testing001 Supabase project ref, so the correctly Production-scoped Vercel build was incorrectly rejected. The same final guard also prevented public Site Studio routes from rendering outside Testing001.
- Implemented an explicit fail-closed deployment/database pairing. Vite now exposes only Vercel's non-secret `VERCEL_ENV` label at build time. Preview is permitted only with Testing001; local development is permitted only with Testing001; Production is permitted only with the Production Supabase ref and an explicit `productionSchemaReady: true` switch. Unknown/mismatched environments fail closed.
- Production schema readiness is deliberately hardcoded false for now. Production receives a clear "Production Site Studio setup pending" message; no account/session lookup, public Site Studio query, or workspace write is enabled until the nine reviewed Site Studio migrations are validated and explicitly approved/applied. This does not change any Supabase schema, data, Auth, Storage, RLS, Edge Function, or Vercel environment-variable setting.
- Added pure policy module `src/site-studio/deployment-environment.js` and Node tests `tests/site-studio/deployment-environment.test.js` covering Preview/Testing001 allow, Preview/Production deny, Production/Testing001 deny, Production/Production pending/ready, local Testing001 allow, local Production deny, and unknown environment deny. Tests are authored but have not yet been executed in this checkpoint.
- Source commits: app guard `73c1ebc8f64d6ac489dbd69295fa6cbc3ae1b086`; Vite Vercel environment define `fbc6ae5dd9f66512a47074da25c19e5de64a27ca`; policy module `e1e6a131d91c0bbf359c85c050d4ef1f667a879b`; policy tests `5436b1cff6b6cc7d61835f40fa361323d684a064`.
- Pending: verify the branch Preview build runs the full release and Site Studio test gates; inspect its logs and confirm the Preview target remains Testing001. Do not create another Production deployment until the migration decision and schema validation are complete. No database changes or spend; ₹0.


## Site Studio environment guard Preview verification — 12 November 2026

- The first Preview attempt failed only because `tests/site-studio/app-contract.test.js` still asserted the removed Testing001-only source expression. Updated that stale contract to assert the new environment-aware guard and production-schema pending behavior; the implementation was not weakened.
- Fresh Vercel Preview deployment `dpl_CVYhFnHAMJasaqSkCUneueFmgoK3` is **READY** for commit `4e262d452dfc7919c1547ef4fe3cf891f636a63b` on `work/template-factory-foundation-20261111`. URL: https://company-001-2lparqfo8-bhavishyacodzs-projects.vercel.app
- Build log confirms `npm run test:release && npm run test:site-studio`; Node suite summary: **340 tests, 340 passed, 0 failed**. Vite build completed in 3.68s; Vercel reports Build Completed in 11s and deployment READY. A non-blocking Vite warning remains: main JS chunk is 601.36 kB after minification (gzip 151.46 kB), above the 500 kB advisory threshold. This is a performance follow-up, not a build failure.
- This was a Preview deployment from the work branch. It does not change the Production alias. Production Site Studio remains intentionally gated by `productionSchemaReady: false`; no Production or Testing001 database mutation occurred. No Edge Function deploy, migration, secret access, paid resource, or spend; ₹0.
- Next: browser-check the Preview route and confirm the deployment's runtime Supabase target is Testing001 using metadata only; then continue isolated migration validation. Keep Production schema changes blocked pending explicit approval.


## Live database comparison and isolated Site Studio validation — 12 November 2026

### Read-only schema comparison (live Supabase MCP)

- **Production** project `zkzgkovwktljfuuuhivk`: 37 applied migrations; none of the nine Site Studio migrations are present. Read-only catalog checks confirmed all six Site Studio public tables are absent, all seven Site Studio RPC names are absent, and the `site-studio-assets` Storage bucket is absent. No Production SQL/DDL was executed beyond SELECT/catalog reads.
- **Testing001** project `vctyqqzedytovfsayqae`: 53 applied migrations; all nine Site Studio migration versions are present: `20261111014424`, `20261111014506`, `20261111014907`, `20261111015013`, `20261111021320`, `20261111022156`, `20261111022807`, `20261111023128`, `20261111053754`. All six Site Studio tables exist with RLS enabled; the seven expected RPC functions exist; Storage bucket `site-studio-assets` exists and is public-read with a 5 MiB upload limit and JPEG/PNG/WebP/AVIF MIME allowlist.
- Testing001 RPC catalog check: all seven Site Studio RPCs are SECURITY INVOKER (not SECURITY DEFINER). EXECUTE is denied to anon for the five owner/write RPCs and allowed to anon/authenticated for the public `get_published_site` and `submit_site_enquiry` wrappers. Table checks show RLS enabled for all six tables, no direct anon SELECT on private workspace tables, and no direct authenticated INSERT/UPDATE grants; table access is constrained by RLS and RPC write boundaries.
- Testing001 RLS policy counts observed: drafts 3, enquiries 1, package releases 1, projects 4, publications 4, versions 3. This is a catalog/privilege verification, not a full pgTAP or authenticated browser test. The authored pgTAP suite remains unexecuted.
- Vercel environment metadata-only inspection (decrypt=false): the active branch-scoped Preview variables for `work/template-factory-foundation-20261111` are `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, with comments explicitly identifying Testing001; Production-scoped VITE variables explicitly identify Production project `zkzgkovwktljfuuuhivk`. Values were not decrypted or displayed. No environment variables were changed.
- Vercel Preview deployment `dpl_CVYhFnHAMJasaqSkCUneueFmgoK3` is READY. Runtime log query for its last 30 minutes returned no entries; this is not proof of no requests or a successful browser session. A 24-hour query was rejected because Hobby plan retention is one hour. The deployment has a branch alias `company-001-git-work-template-fa-68ab7c-bhavishyacodzs-projects.vercel.app`; use the deployment URL recorded in the continuity doc for the exact new build.

### Live advisor findings

- Production security advisor snapshot: 4 authenticated-callable SECURITY DEFINER RPC warnings; leaked-password protection disabled; one RLS-enabled/no-policy notice for private account-deletion queue. The queue is service-role-only by design and was not changed. Production performance: 3 unindexed foreign keys and 5 unused-index notices. Production health advisor returned no findings.
- Testing001 security advisor snapshot: same 4 legacy authenticated SECURITY DEFINER warnings plus the additional Business Starter provisioning SECURITY DEFINER warning; leaked-password protection disabled; six RLS-enabled/no-policy notices (including private rate-limit tables and demo tables). Do not blanket-add policies to private service-owned rate-limit tables. Performance advisor shows 3 unindexed foreign keys and 21 unused-index notices; unused-index notices are not deletion instructions and require workload evidence.
- These advisor results are findings to review, not permission to change unrelated production security/auth/index settings. No advisor remediation was applied.

### Current release gate

- Preview schema + Vercel env pairing is verified at the catalog/configuration level. Browser-based sign-in, draft save/publish, public route, and actual Storage upload/download flows remain unverified.
- Production Site Studio is still gated in source by `productionSchemaReady: false`. Do not enable it or deploy another Production build until the nine reviewed migrations have explicit approval, are applied in order, and their objects/grants/policies/bucket are rechecked. No production migration has been approved or run in this session.


### Production alias cross-check — 12 November 2026

- Rechecked `https://company-001.vercel.app` through Vercel. It currently resolves to Production deployment `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq`, branch `work/template-factory-foundation-20261111`, commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`, state READY. This is an older commit than the environment-guard fix and is not the latest branch checkpoint.
- Latest verified Preview remains `dpl_CVYhFnHAMJasaqSkCUneueFmgoK3`, commit `4e262d452dfc7919c1547ef4fe3cf891f636a63b`, READY. Production alias was not changed during this validation.
- Do not mistake the READY Production deployment for a fully activated Site Studio release: Production Supabase is still missing the Site Studio schema, and the deployed Production commit predates the new environment-aware guard. A controlled Production deployment should follow schema approval/application and verification, not precede it.


## Production migration retrieval and safety checkpoint — 12 November 2026 (continued)

### Exact source-path reconciliation

- Read the Testing001 migration history directly. It contains 53 entries and the nine approved Site Studio versions are exactly:
  `20261111014424`, `20261111014506`, `20261111014907`, `20261111015013`, `20261111021320`, `20261111022156`, `20261111022807`, `20261111023128`, `20261111053754`.
- Compared `main` against `work/template-factory-foundation-20261111` using GitHub's compare endpoint and enumerated the migration paths actually present on the active work branch.
- Seven approved versions have matching complete SQL files on the active branch. Two do not:
  - Testing001 expects `20261111014907_site_studio_revoke_implicit_anon_table_grants.sql`; the active branch instead contains `20261111014630_site_studio_revoke_implicit_anon_table_grants.sql`.
  - Testing001 expects `20261111053754_register_solstice_roastery_template_release.sql`; the active branch instead contains `20261111030200_register_solstice_roastery_template_release.sql`.
- Attempted exact-path retrieval for both expected filenames on the active branch; GitHub returned 404 for each. The two alternate files were retrieved, but they are not substituted for the approved Testing001 migration versions. This is a release-blocking source/history mismatch. Recover the exact approved SQL from its originating commit/branch or reconcile the migration files and Testing001 history before any Production execution.
- The two unrelated migrations `20261112100000_index_finance_and_storage_foreign_keys` and `20261112150000_require_active_owner_for_review_rpcs` remain excluded.

### Static review of active-branch candidate SQL (not authorization to apply)

- Retrieved the complete contents of all nine Site Studio migration files currently present on the active work branch (seven exact-version matches plus the two differently-versioned candidates). Reviewed the SQL statements and dependency order.
- No `DROP TABLE`, `TRUNCATE`, or destructive alteration of existing application tables was found. The enquiry migration does contain a bounded cleanup statement deleting only expired rows from the newly introduced private `site_enquiry_rate_limits` table (older than one day); this is rate-limit housekeeping, not deletion of existing users, events, registrations, or payment records.
- The storage policy correction drops and recreates only the two specifically named Site Studio upload/delete policies on `storage.objects`. The bucket migration uses `ON CONFLICT (id) DO UPDATE` and sets the bucket to public-read with a 5 MiB limit and JPEG/PNG/WebP/AVIF allowlist; Production bucket absence was verified before any execution.
- The package-release seed uses `ON CONFLICT` to activate the specified release. Publication uses an upsert on the Site Studio publication primary key. The enquiry rate-limit counter uses an atomic upsert capped at 20 requests per project/minute.
- The six public Site Studio tables are created with RLS enabled and owner-scoped policies. Public published-site reads are column/row limited. Public RPC wrappers are SECURITY INVOKER. Narrow private write routines are SECURITY DEFINER with an empty search_path and explicit auth.uid()/ownership checks. The anonymous enquiry path intentionally grants anon execute on the private internal enquiry routine so the SECURITY INVOKER public wrapper can invoke it; keep the private schema out of exposed Data API schemas and retain the intended published-site/enquiry-only public surface.
- This static review is against the actual active-branch files. It does not resolve the two migration-version mismatches and is not a substitute for isolated SQL execution.

### Fresh read-only live checks

- Production `zkzgkovwktljfuuuhivk` is ACTIVE_HEALTHY on PostgreSQL 17.11.0.003 with 37 migrations, latest `20261104150000`. Read-only catalog checks returned 0/6 Site Studio tables, 0/7 expected public RPCs, and no `site-studio-assets` bucket.
- Testing001 `vctyqqzedytovfsayqae` is ACTIVE_HEALTHY on PostgreSQL 17.11.0.011 with 53 migrations. Read-only catalog checks returned all six Site Studio tables, all seven expected public RPCs, and the `site-studio-assets` bucket.
- Testing001 catalog verification: all six tables have RLS enabled; all seven public wrappers are SECURITY INVOKER; anon can execute only `get_published_site` and `submit_site_enquiry` among those public RPCs; anon cannot directly read drafts/enquiries or insert enquiries; authenticated cannot directly insert/update drafts or directly insert versions; the private internal create/save/publish/unpublish routines deny anon execution and allow authenticated execution. The internal enquiry routine permits anon execution as required by its public invoker wrapper.
- Testing001 Storage bucket is public-read, 5 MiB, JPEG/PNG/WebP/AVIF. The two Site Studio Storage mutation policies are authenticated-only INSERT and DELETE with project-owner path checks.
- Production read-only baseline row counts: `auth.users` 7, `public.events` 4, `public.registrations` 0, `public.payment_evidence` 0, `public.organizer_applications` 6. These are a pre-change snapshot only; no Production migration was run.
- Production advisor baseline: security reports four existing authenticated-callable SECURITY DEFINER RPC warnings, leaked-password protection disabled, and one RLS-enabled/no-policy notice on private `account_deletion_jobs`; performance reports three unindexed foreign keys and five unused-index notices; health reports no findings. These are existing findings and were not modified.

### Validation and release decision

- Retrieved and reviewed `supabase/tests/site_studio_security.test.sql` and `supabase/validation/neon_supabase_compat_setup.sql`. The pgTAP suite and Neon compatibility harness remain unexecuted. No isolated PostgreSQL 17 database was provisioned and no pgTAP result is claimed.
- The Neon harness can validate PostgreSQL DDL/function compilation and catalog grants/RLS metadata only; it is not a Supabase Auth, PostgREST, or Storage emulator. Full Auth/Storage integration remains unverified.
- **STOP: no Production migration was applied.** The two source-path/version mismatches and the absence of completed isolated validation block Production execution. Production schema readiness must remain false. No Production/Testing001 schema, data, Auth, Storage, RLS, or Edge Function changes were made; no Vercel Production deployment was created; no paid resource or spend.

### Next actions

1. Recover the exact SQL for versions `20261111014907` and `20261111053754` from the source revision that produced Testing001's migration history, and verify the remaining seven files are byte-for-byte/version-aligned with that release source.
2. Run the exact nine migrations plus pgTAP against a genuinely isolated PostgreSQL 17 target using the compatibility harness; separately arrange real local Supabase runtime validation for Auth/Storage behavior.
3. Re-run Production health, migration history, object absence, bucket conflict, and existing-data baselines immediately before execution.
4. Only then apply the nine approved migrations sequentially, verify each, and re-run catalog/security/performance/health checks. Keep the Production environment guard false until all required checks pass.
5. Prepare a minimal reviewed Vercel release artifact; do not merge/promote the divergent work branch wholesale.

### Vercel deployment snapshot — 12 November 2026

- Vercel project `company-001` latest verified Preview is READY: deployment `dpl_CVYhFnHAMJasaqSkCUneueFmgoK3`, URL `https://company-001-2lparqfo8-bhavishyacodz-projects.vercel.app`, commit `4e262d452dfc7919c1547ef4fe3cf891f636a63b` on `work/template-factory-foundation-20261111`. Its recorded build ran `npm run test:release` and `npm run test:site-studio`; the log summary recorded 340/340 tests passing and a successful Vite build.
- Current Production target is READY: deployment `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq`, commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`, target `production`; alias `company-001.vercel.app` is attached to this deployment. This is not the latest Preview commit and predates the environment-guard fix. It does not mean the new Site Studio Production release is complete.
- No Vercel deployment was created or promoted during this checkpoint. Documentation-only commits were added after the last verified Preview; the Preview URL above does not represent those documentation commits. Production alias was not changed.
- Production Site Studio guard remains `productionSchemaReady: false` in `src/site-studio/SiteStudioApp.jsx`. Do not enable it until the exact nine migrations are reconciled, isolated validation is completed, Production schema/security checks pass, and the environment pairing is verified.

### pgTAP contract coverage gap — 12 November 2026

- Re-read the full authored `supabase/tests/site_studio_security.test.sql`. It checks relation existence, RLS enablement, public RPC signatures, public wrapper SECURITY INVOKER/private routine SECURITY DEFINER modes, selected direct table/function grants, bucket presence/public-read, and the presence/commands of the two Storage mutation policies.
- The current pgTAP file does **not** yet assert every owner-policy expression against `auth.uid()` and `owner_user_id`, does not exercise cross-owner read/write denial with two authenticated identities, does not assert the private enquiry-rate-limit table's RLS/grants, does not verify every SECURITY DEFINER routine's empty search_path, and does not assert the full bucket size/MIME configuration. It also does not perform real Storage API upload/download tests.
- Treat the current suite as a useful catalog contract, not complete proof of ownership enforcement or Auth/Storage runtime behavior. Add these assertions and run the suite in an isolated PostgreSQL 17/pgTAP environment; then validate Auth and Storage behavior against an isolated local Supabase runtime. Neither test layer has run yet.


### Exact Site Studio migration source restored from Testing001 history — 13 November 2026

A stronger source-of-truth reconciliation has now been completed. Testing001's `supabase_migrations.schema_migrations` table contains the exact applied SQL in its `statements` array for each of the nine approved versions. Those nine complete statements were retrieved read-only, restored into the active work branch under the exact approved timestamped filenames, and then compared byte-for-byte against the Testing001 history. All 9/9 files now match exactly, including byte length and content.

Restored migration source commit: `4f5bbf6c5d382e45e2891f831cdff2c6d1b5fa7b` on `work/template-factory-foundation-20261111`.

Exact approved files now present:
- `20261111014424_site_studio_independent_foundation.sql`
- `20261111014506_site_studio_publication_access_hardening.sql`
- `20261111014907_site_studio_revoke_implicit_anon_table_grants.sql`
- `20261111015013_site_studio_rpc_write_boundary.sql`
- `20261111021320_fix_site_publish_project_id_ambiguity.sql`
- `20261111022156_site_studio_public_enquiry_submission.sql`
- `20261111022807_site_studio_public_asset_storage.sql`
- `20261111023128_fix_site_studio_asset_storage_policy_scope.sql`
- `20261111053754_register_solstice_roastery_template_release.sql`

The two incorrectly timestamped branch files `20261111014630_...` and `20261111030200_...` were removed from this branch. The two unrelated migrations `20261112100000_index_finance_and_storage_foreign_keys.sql` and `20261112150000_require_active_owner_for_review_rpcs.sql` remain present and explicitly excluded from the Production migration scope.

The exact applied SQL sequence has been re-scanned:
- 6 Site Studio tables are created with RLS enabled.
- The initial foundation creates `get_published_site` as SECURITY DEFINER; the immediately following publication-hardening migration replaces it with SECURITY INVOKER and adds restricted public published-snapshot policies. This is the intended ordered transition, not an end-state definer wrapper.
- The RPC write-boundary migration creates four narrowly scoped private SECURITY DEFINER write routines with empty search_path and public SECURITY INVOKER wrappers; the publication ambiguity fix updates the private publish routine.
- The enquiry migration creates a private RLS-enabled rate-limit table, revokes direct client access, and deletes only expired rows in that new rate-limit table. It applies an atomic 20-per-project-per-minute counter.
- The first Storage migration creates the public-read 5 MiB image bucket and owner-scoped policies using `storage.foldername(name)`; the following policy-scope migration replaces only those two policies with the qualified `split_part(objects.name, '/', 1)` ownership check.
- The Solstice package seed is an `ON CONFLICT` upsert.
- No DROP TABLE, TRUNCATE, destructive ALTER, or deletion from pre-existing application tables occurs in these nine statements. The only DROP statements are five named Site Studio policies that are recreated in the same or following migration.

This restores exact SQL provenance and eliminates the filename/content mismatch. It does **not** complete isolated PostgreSQL/pgTAP execution, Supabase Auth/Storage integration tests, Production migration execution, or Vercel Production release. Production remains unmodified and `productionSchemaReady: false`.

### Migration tool/version constraint to resolve before Production

The available Supabase MCP DDL action accepts a migration `name` and SQL `query`, but exposes no explicit version/timestamp parameter. The required release must preserve the nine exact versions above in Production migration history. Do not assume the MCP action will preserve those versions; verify its version behavior or use the Supabase CLI `migration up` / `db push` path with the timestamped files. Do not run DDL and manually fabricate migration-history rows as a workaround. No Production migration has been executed.


### Vercel Preview after exact migration restoration — 13 November 2026

- Created a Vercel Preview-only deployment from active branch commit `140e19bbdc4ac53486be08e7635682c21c276c2c` (which includes migration restoration and all three documentation updates).
- Deployment ID: `dpl_N777ziTwdUuWSTsZWMFArg4qDT5i`.
- Deployment URL: `https://company-001-4bpc2fnya-bhavishyacodzs-projects.vercel.app` (Site Studio route: `/studio`).
- Final Vercel state: READY. Target is Preview (not Production). No production alias was changed.
- Build logs confirm `npm run test:release` and `npm run test:site-studio` ran in the prebuild step. Site Studio Node test runner: 340 tests, 340 passed, 0 failed, 0 cancelled, 0 skipped. Release invariants: 78/78 passed. Level 1 preview checks: 44/44 passed. Site Studio theme isolation checks: 4/4 passed. Vite build completed successfully (1,692 modules transformed).
- Non-blocking build warnings: main JS chunk is 601.36 kB (above Vite's 500 kB warning threshold); npm emitted an unknown `cache-dir` config warning and an install-script allowlist warning for esbuild. No build failure resulted.
- Vercel environment-variable metadata (values were not decrypted): Preview `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are branch-scoped to `work/template-factory-foundation-20261111` and comments explicitly identify Testing001. Production VITE variables are target=production and comments identify Production project `zkzgkovwktljfuuuhivk`. Both sets reported no Vercel securityIssues.
- This is a verified Preview build only. Production deployment remains the prior deployment `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq` at commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`. No Production deployment or migration occurred.


### Expanded Site Studio pgTAP catalog contract and latest Preview — 13 November 2026

- Extended `supabase/tests/site_studio_security.test.sql` with catalog assertions for all 12 authenticated owner policies, all five private SECURITY DEFINER routines having an empty `search_path`, all seven public wrappers being SECURITY INVOKER with pinned `search_path`, private enquiry-rate-limit table RLS and direct-grant denial, anon execute limited to the intended internal enquiry routine, exact public-read bucket size/MIME allowlist, and qualified project-owner Storage upload/delete predicates.
- Test-file commits: `6acaf3f14dbe90773eb0dcf48e1a6691a21208b8` and `1149bb10ae3382271a6b981d80fbfe2273bdeb33`.
- These are catalog assertions only; the pgTAP file still has **not** been executed. Cross-owner behavioral tests with two real authenticated identities and real Storage API upload/download tests remain outstanding. The Neon/PostgreSQL harness is still not a full Supabase Auth/Storage emulator.
- New Vercel Preview for commit `1149bb10ae3382271a6b981d80fbfe2273bdeb33` is READY: deployment `dpl_ERin4VW9YNqNZ8e3WiEQmyB7WY23`, URL `https://company-001-3fj0ul1kb-bhavishyacodzs-projects.vercel.app` (Site Studio `/studio`). Logs confirm `npm run test:release` and `npm run test:site-studio`; Site Studio suite 340/340 passed, 0 failed; release invariants 78/78 passed; Level 1 preview 44/44 and theme isolation 4/4 passed; Vite build completed. Main JS chunk remains 601.36 kB and triggers a non-blocking Vite size warning.
- Vercel Preview branch env metadata remains scoped to Testing001; Production VITE variables remain target=production and annotated with Production project `zkzgkovwktljfuuuhivk`. Values were not decrypted.
- Fresh read-only Production recheck on 13 November 2026: migration history still 37 entries (latest `20261104150000`); Site Studio tables 0/6, expected public RPCs 0/7, asset bucket 0. No Production DDL or data changes were made.
- Current Production guard remains `productionSchemaReady: false`. No Production deployment was created or promoted.


### Read-only verification of expanded pgTAP predicates against Testing001 — 13 November 2026

A read-only catalog query against Testing001 evaluated the new pgTAP catalog predicates without executing the pgTAP file or changing Testing001. All eight returned checks were true: 12 owner-policy predicates, five private empty-search_path SECURITY DEFINER routines, seven public invoker wrappers with pinned search_path, private rate-limit RLS enabled, anon/authenticated direct rate-limit SELECT denied, anon execution of the internal enquiry routine permitted for the invoker wrapper, and the exact public-read 5 MiB four-MIME-type bucket configuration. The new upload/delete policy expressions were separately inspected and both contain the qualified `split_part(objects.name, '/', 1)`, `owner_user_id`, and `auth.uid()` checks.

This verifies the expected catalog state in Testing001 only. It is not a pgTAP execution result, does not prove cross-owner behavior with separate authenticated sessions, and does not replace isolated PostgreSQL 17/Supabase Auth/Storage runtime testing.


### Exact migration-version execution blocker — 13 November 2026

- The connected Supabase `apply_migration` tool schema accepts only `project_id`, `name`, and `query`; it has no version/timestamp input. Official Supabase MCP source confirms the same schema. The upstream Supabase MCP issue documents that this action generates its own server-side timestamp, which does not match timestamped repository migration files, and recommends `supabase db push --linked` as the workaround. References: https://github.com/supabase/mcp/issues/241 and https://github.com/supabase/mcp/blob/main/packages/mcp-server-supabase/src/tools/database-operation-tools.ts
- Therefore do not use `apply_migration` for these nine Production migrations: it cannot guarantee the required exact version IDs. Do not manually fabricate or rewrite `supabase_migrations.schema_migrations` rows.
- A CLI route would require a supported authenticated Supabase CLI session. Vercel environment metadata was checked without decrypting values: no `SUPABASE_ACCESS_TOKEN` or `SUPABASE_DB_PASSWORD` variables are configured. The existing `POSTGRES_PASSWORD` variable is marked sensitive and has an empty value; do not substitute unrelated Postgres integration credentials.
- Supabase development branches can incur hourly compute charges, so no branch was created. No paid resource was provisioned. The Neon connector has been suggested as a possible isolated PostgreSQL validation path, but it is not connected and no Neon project was created.
- Production migration execution remains blocked until there is a no-cost isolated PostgreSQL 17 validation path and a supported way to apply the exact timestamped files while preserving all nine versions. Production remains untouched and the environment guard stays false.


### Fresh Supabase project health and advisor baseline — 13 November 2026

Read-only project status:
- Production `zkzgkovwktljfuuuhivk`: `ACTIVE_HEALTHY`, PostgreSQL 17.11.0.003, 37 migrations. No Site Studio migrations present.
- Testing001 `vctyqqzedytovfsayqae`: `ACTIVE_HEALTHY`, PostgreSQL 17.11.0.011, all nine Site Studio migration versions present.
- Health advisors returned zero lints for both projects.

Production advisor findings (reviewed, not modified):
- Security: 1 informational RLS-enabled/no-policy finding on `private.account_deletion_jobs`; 4 warnings for existing exposed SECURITY DEFINER RPCs (`provision_organizer_template_draft`, `review_event_publication`, `review_organizer_application`, `review_registration_payment`); 1 warning that leaked-password protection is disabled.
- Performance: 3 unindexed foreign-key findings on finance/storage settings tables; 5 unused-index observations. These are pre-existing/non-Site-Studio scope and were not changed.

Testing001 advisor findings (reviewed, not modified):
- Security: 6 informational RLS-enabled/no-policy findings, including `private.site_enquiry_rate_limits`. This Site Studio table is intentionally private with no client policies and direct anon/authenticated table grants denied; do not add a permissive policy merely to silence the advisor. Other findings include existing private/demo tables. 5 warnings are for legacy public SECURITY DEFINER RPCs, not the new Site Studio wrappers. 1 warning reports leaked-password protection disabled.
- Performance: 3 unindexed foreign-key findings and 21 unused-index observations. Some Site Studio indexes are unused because the new feature has not been exercised; this is not grounds to remove them.
- No advisor finding was auto-fixed. In particular, no unrelated policies, functions, indexes, Auth settings, or existing data were changed.

Advisor remediation references:
- RLS enabled without policy: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- Authenticated SECURITY DEFINER function: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- Unindexed foreign keys: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys
- Leaked password protection: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

The Production and Testing001 advisor reports are a baseline only. Do not treat legacy warnings as permission to alter unrelated application behavior. Re-run after the approved Site Studio Production migrations and evaluate only changes attributable to that release.


### Exact Supabase URL binding hardening and latest Preview — 13 November 2026

A deployment/database binding weakness was found in `src/site-studio/deployment-environment.js`: the prior implementation used substring matching against the Supabase project reference. That could accept a lookalike URL containing the reference in a path or attacker-controlled hostname.

Fix:
- Project matching now parses the URL and requires HTTPS, exact hostname `<project-ref>.supabase.co`, no non-default port, no embedded credentials, and no path/query/fragment.
- Preview continues to allow only Testing001.
- Production continues to allow only Production Supabase and remains fail-closed while `productionSchemaReady: false`.
- Added negative tests for lookalike suffix domains, attacker-controlled path/query, path/query/fragment on the legitimate host, custom ports, HTTP, embedded credentials and malformed URLs.
- Existing positive tests still cover the legitimate Preview/Testing001 and Production/Production pairings, plus both mismatch directions.

Commits:
- Code: `359755005c6245e2bd144bffe50b7dede04cb2ae`
- Tests: `31fcc50034e64219b5a37de50d0fcfb7465efcf8`
- Expanded origin-boundary cases: `42740da1b060ebebda424c8e5e5f0868f8f1706b`

Latest Vercel Preview:
- State: READY
- Deployment: `dpl_EKs3JNf1YkqeXENKvLW4dJqzcdWJ`
- URL: `https://company-001-2b4r0owus-bhavishyacodzs-projects.vercel.app/studio`
- Branch commit: `42740da1b060ebebda424c8e5e5f0868f8f1706b`
- Site Studio tests: 341 passed, 0 failed, 0 cancelled, 0 skipped.
- Release invariants: 78 passed.
- Level 1 preview checks: 44 passed.
- Theme isolation checks: 4 passed.
- Vite build: successful; 1,692 modules transformed; 4.18s.
- Build warnings remain: npm's unknown `cache-dir` config and esbuild install-script allowlist warning; Vite bundle size warning remains non-blocking.

Final read-only Production recheck:
- Project status: `ACTIVE_HEALTHY`, PostgreSQL 17.11.0.003.
- Site Studio tables: 0/6; public RPCs: 0/7; asset bucket: absent; migration history: 37.
- Production Vercel deployment remains READY at `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq`, commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`, target `production`, alias `company-001.vercel.app`. It has not been updated by this work.
- No Production database or Production deployment changes were made.


### PostgreSQL compatibility harness dependency fix — 13 November 2026

A static dependency scan of all nine exact Testing001 migration statements found one Supabase Storage helper dependency: the initial Storage migration creates policies using `storage.foldername(name)`, and the immediately following migration replaces those policies with the qualified `split_part(objects.name, '/', 1)` predicate. The existing Neon compatibility scaffold did not define `storage.foldername(text)`, so the initial migration would fail to compile in that harness before reaching the policy-replacement migration.

- Added a minimal immutable SQL compatibility implementation of `storage.foldername(text)` to `supabase/validation/neon_supabase_compat_setup.sql`. It returns the parent folder path segments as a `text[]`, matching the documented helper contract.
- The helper exists only in the isolated validation scaffold. No Supabase Production or Testing001 schema was changed.
- Supabase Storage helper documentation: https://supabase.com/docs/guides/storage/schema/helper-functions
- Harness update commit: `38c561d3af09a10189cc568fc4876d77e2b06f87`.

Validation boundary remains explicit:
- Static SQL dependency scan: completed.
- Testing001 catalog assertions: read-only, 8/8 true.
- Neon/PostgreSQL 17 migration replay: not executed.
- pgTAP suite: not executed.
- Supabase Auth/PostgREST/Storage API integration: not simulated or verified.
- Local execution tools `psql`, `postgres`, `pg_ctl`, `docker`, and `supabase` are not available in the current execution environment. No isolated Neon database is connected or provisioned, and no paid/compute resource was created.


### Latest branch-head Vercel Preview verification — 13 November 2026

- Deployment ID: `dpl_64Cz5xKTzMWqWBM3f9vQWWLyh2AV`
- URL: `https://company-001-j6hiqan7t-bhavishyacodzs-projects.vercel.app/studio`
- State: READY; Preview target only.
- Exact branch-head commit: `baee56f61f717b53f374bcd883cb1421eebc6006`.
- Vercel prebuild invoked both `npm run test:release` and `npm run test:site-studio`.
- Site Studio Node tests: 341 passed, 0 failed, 0 cancelled, 0 skipped.
- Vite build: successful, 1,692 modules transformed, 3.69 seconds.
- Release-check script completed without a build failure. The immediately preceding application-code Preview on commit `42740da1b060ebebda424c8e5e5f0868f8f1706b` explicitly logged 78 release invariants, 44 Level 1 preview checks, and 4 theme-isolation checks passed. The later commits only updated the validation harness and documentation.
- This deployment is not Production. Production alias and deployment remain unchanged.
