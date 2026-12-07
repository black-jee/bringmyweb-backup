## Production Auth URL and owner MFA evidence — 2026-12-08 IST

Owner dashboard screenshot shows Site URL https://bringmyweb-backup.onrender.com and four redirect entries: Vercel stable domain wildcard, Render /studio, Render wildcard and a historical Vercel deployment wildcard. Vercel connector confirms assigned stable verified domain bringmyweb-backup.vercel.app. Actual auth component SiteStudioAuthExperience.jsx calls Google OAuth and resetPasswordForEmail with window.location.origin + "/studio"; signUp does not set emailRedirectTo, so configured Site URL is the default destination subject to actual email templates. Do not change Site URL until compliant commercial hosting is selected; pin the final origin and exact /studio callback, validate email templates and remove obsolete origins after reviewing dependencies. Vercel Hobby remains QA-only for commercial launch planning. Do not add Testing001 deployment URLs to Production. Actual Production aggregate read confirms one owner profile, one owner with verified auth.mfa_factors enrollment; this is enrollment evidence, not current AAL2 session verification or Supabase organization MFA policy. Existing owner authorization requires AAL2 and active account. No settings changed. Next dashboard evidence: attack protection/password policy and custom SMTP enabled status (no secret values), followed by actual runtime acceptance in the appropriate environment. No hosted mutation, CI dispatch or deployment.

---

## Production Auth dashboard evidence — 2026-12-08 IST

Owner screenshot of Production Authentication > Sign In / Providers confirms new user signups enabled, manual linking disabled, anonymous sign-ins disabled, confirm email enabled, Email and Google providers enabled. Other visible providers disabled. This verifies displayed configuration only, not Google OAuth credentials, SMTP delivery, redirect allowlist, session policy, MFA enrollment or actual signup/login success. No screenshots or secrets stored in public repository. Next inspect URL Configuration and then MFA/attack protection without changing settings. Existing Production backup/R2/payment/hosting release gates unchanged. No hosted writes, CI or deployment.

---

## Production default privileges and schema creation checks — 2026-12-08 IST

Live read-only catalog checks: neither anon nor authenticated can CREATE in any of pg_catalog, public, private, auth, extensions or graphql_public (12/12 role/schema combinations denied). On all eleven current public ordinary tables neither client role has TRUNCATE or TRIGGER privileges (44/44 role/table/privilege combinations denied). These checks complement RLS, which is not a substitute for denying TRUNCATE.

The dashboard's automatic exposure setting is consistent with actual public-schema default privileges for postgres and supabase_admin: anon/authenticated receive table SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN, function EXECUTE and sequence SELECT/UPDATE/USAGE on future objects. This is a future-object risk, not evidence that current tables grant TRUNCATE. Prefer explicit reviewed grants for new objects; assess existing deployment and migration compatibility before changing the project-wide toggle.

Reviewed exact closed R2 overlay supabase/proposals/production-r2/12-closed-install-acls.sql: explicit revocation from PUBLIC, anon, authenticated and service_role on 29 listed routines and six private tables in the atomic candidate; final assertions deny function EXECUTE, table grants and column grants, require RLS and empty routine search paths. Separate auth deletion guard adds the final routine. The closed R2 ACL overlay does not depend on the automatic exposure toggle being off; no installation authorized by this check. Backup prerequisite unchanged.

Production HTTP boundary probe could not run from current container: DNS resolution of project host unavailable. No network access bypass attempted. Dashboard schema settings remain verified, runtime HTTP boundary remains pending. Authentication provider settings and redirect URLs still require dashboard evidence. No database writes, config changes, CI dispatch, new secret or deployment.

---

## Owner dashboard Data API configuration evidence — 2026-12-08 IST

Owner supplied Production Supabase Integrations > Data API > Settings screenshot: exactly two of three schemas selected, public and graphql_public; private unchecked. Extra search path public, extensions. Automatically expose new tables enabled. Dashboard shows 5 of 134 functions exposed; individual function list not inspected. This establishes the displayed hosted schema configuration, superseding the unknown configuration in earlier notes. Direct HTTP boundary verification remains separate and pending. Review automatic exposure/default ACL behavior against the approved future R2 migration and existing app grants before changing the toggle; no change requested or made. No screenshot or credentials stored in the repository. No hosted writes, migrations, CI dispatch, or deployment.

---

## Read-only Production access checkpoint — 2026-12-08 IST

Supersedes older table counts and search_path observations. Live catalog: 27 private and 11 public ordinary/partitioned tables, all 38 RLS enabled; zero private tables with effective SELECT/INSERT/UPDATE/DELETE/TRUNCATE for anon/authenticated and zero private column grants to anon/authenticated/PUBLIC. Public table grants do not establish row-level access. Latest security advisor: 20 informational private RLS-without-policy findings, 3 anonymous and 12 authenticated SECURITY DEFINER warnings, leaked-password protection warning. The 12 inspected authenticated-executable public definers have configured search_path pg_catalog, public, private, auth, extensions (not empty); assess schema CREATE privileges and specific call paths rather than blanket ACL changes. Actual Production admin_list_site_entitlement_monitor and admin_send_site_expiry_reminder both call private.is_platform_owner_aal2, which checks authenticated identity, aal2, owner profile and active account. Actual create_site_draft calls is_active_account_for_write, serializing account writes/deletion and checking account active; get_published_site matches publication/version/privacy owner and project, with public entitlement check. No evidence from these source checks of missing guards in these particular routines. Runtime negative acceptance remains distinct.

Effective hosted Data API exposed schemas and Auth configuration cannot be fetched through available connector. Owner dashboard evidence needed: Production Integrations > Data API > exposed schemas (expected public, graphql_public; private must not be exposed). Do not change settings or request secrets. Live HTTP boundary test remains pending. Leaked password protection warning requires plan-compatible review; no paid change. Backup/R2, commercial hosting, Live credentials and release gates remain outstanding. No SQL writes, migrations, CI or deployment.

---

# BringMyWeb Production release gate status — 2026-12-04 12:06 UTC

This is the current evidence-based release checkpoint for PR #10. It supersedes older proposal-only and pre-install notes where they conflict with the live Production ledger or the validation runs linked below.

## Repository and validation

- Repository: `black-jee/bringmyweb-backup`
- Branch: `fix/strict-paid-publication-gate`
- PR #10: open, draft, unmerged. Current validated head: `7090109823854616e142ab4d7053f808d04a8891`.
- Application build workflow [47336307059](https://github.com/black-jee/bringmyweb-backup/actions/runs/47336307059): passed. Complete prebuild suite: 1,310 tests passed, 0 failed; production frontend build passed.
- PostgreSQL 17 workflow [47336306860](https://github.com/black-jee/bringmyweb-backup/actions/runs/47336306860): passed on disposable PostgreSQL 17.12. Frozen 20-module Production baseline replayed; all nine publishing modules applied in dependency order; catalog, privilege and fail-closed checks passed.
- All 20 real two-session concurrency races passed: 5 renewal-versus-expiry, 1 checkout-versus-finalization, 6 public-submission-versus-expiry, 4 provider-claim/attachment-versus-account-deletion, and 4 paid-publication-versus-expiry.
- The expiry schedule was installed and verified only in the disposable validation database after checking the corrected worker marker.
- All four customer payment Edge Functions type-checked. Deno tests: 34 passed, 0 failed (11 steps). Targeted Node source-contract tests: 48 passed, 0 failed. Disposable Supabase cleanup succeeded.

These are reproducible build, disposable-database, concurrency and mocked-handler results. They do not establish a real Razorpay transaction, Production secret presence, effective PostgREST configuration, Auth configuration, or browser end-to-end success.

## Live Production database — read-only verification

Project `gttcbcmwibafbvkebhhh` is `ACTIVE_HEALTHY`, PostgreSQL 17.12, region `ap-south-1`.

The live migration ledger contains these nine Site Publishing modules and one separate expiry schedule migration:

1. `20261204094238` — one-time publishing orders
2. `20261204094255` — payment evidence and fulfillment
3. `20261204094303` — checkout contract
4. `20261204094311` — customer order recovery
5. `20261204094318` — open-order account-deletion guard
6. `20261204094325` — strict paid publication gate
7. `20261204094333` — serialized public-submission entitlement
8. `20261204094341` — serialized expiry and unpublish writer protocol
9. `20261204094348` — order anonymization on account deletion
10. `20261204094657` — separate publication expiry schedule

A fresh read-only ledger query returned exactly these ten `20261204%` versions. The live expiry schedule migration is recorded once at `20261204094657`; do not replay or reinstall any of these Production migrations.

Fresh live SQL counts:

- Site Studio projects: 0
- Billing accounts: 0
- Publishing orders: 0
- Payment-evidence rows: 0
- Active `site-entitlement-expiry` cron jobs: 1
- Cron executions in the last 24 hours at the latest read-only check: 221 succeeded, 0 failed
- Enabled asset/publication switches: 0 of 3 (public enforcement, preview publishing, private asset delivery)
- Enabled public-submission switches: 0 of 3 (enquiries, forms, reviews)

The corrected expiry worker marker and active schedule were previously read back directly. The scheduler remains active; the customer/public release switches remain closed. No Production SQL was executed by the current validation work.

## Live Edge Functions and hosting

Production Edge Function inventory contains exactly two active functions:

- `production-owner-bootstrap` v3, JWT verification enabled
- `site-public-asset` v1, JWT verification disabled; its handler fails closed while private asset delivery is disabled

The four customer payment functions remain undeployed:

- `create-site-publishing-order`
- `verify-site-publishing-payment`
- `razorpay-site-publishing-webhook`
- `reconcile-my-site-publishing-order`

No customer payment was initiated.

Hosting status was freshly read:

- Vercel project `bringmyweb-backup`: `live=false`; latest Production deployment is `CANCELED`. No deployment was triggered by these checks.
- Render static service `bringmyweb-backup`: `autoDeploy=no`, `autoDeployTrigger=off`; service remains unsuspended. No deployment was triggered.

The Production frontend's schema-ready setting was previously observed as `false`. Frontend asset/enforcement flags and database release switches have not been reconciled into a release; do not flip them blindly.

## Current security and remaining release gates

Fresh Supabase advisors at 2026-12-04 11:53 UTC:

- Health advisor: no findings.
- Security advisor: 3 anonymous-executable and 15 authenticated-executable `SECURITY DEFINER` public functions; leaked-password protection disabled.
- The advisor also lists 11 private tables with RLS enabled and no policies. These are in schema `private`; this does not prove they are reachable through PostgREST.
- Performance advisor lists 25 unindexed foreign keys and 25 unused indexes. These are review/performance items, not a reason to alter production during release gating.

The live database grants anon/authenticated USAGE on schema `private` (no CREATE). This alone does not prove that PostgREST exposes `private`. The effective PostgREST exposed-schema list could not be retrieved through the available Supabase connector; database role settings did not expose a `pgrst.db_schemas` override. Do not revoke grants or alter API exposure without verifying the effective configuration and dependencies.

The following remain hard release gates:

1. Verify the effective Production PostgREST exposed schemas through the Supabase project configuration surface.
2. Verify Auth providers, Google OAuth redirect URLs, MFA/AAL2 requirements and related login settings. Leaked-password protection is confirmed disabled and requires a supported Auth-settings review/change.
3. Verify presence of required Edge Function secret names without revealing values. The available Supabase connector has no secret-list action, so presence is not yet confirmed.
4. Obtain and record the five independent business/legal approvals before setting any `DIMW_BILLING_*` flags: checkout, terms, tax treatment, adult representative and public-entitlement release.
5. Complete browser E2E in a safe Test Mode environment: signup/login, template editing, checkout, callback/webhook, reconciliation, publication, captured-but-unpublished retry, unpublish, expiry and account deletion.
6. After the above gates pass, separately approve customer Edge Function deployment, frontend deployment and any public/preview/private-asset/submission release activation.

PR #10 must remain draft/open/unmerged until the outstanding release gates are resolved. Do not initiate a live payment, deploy the four customer payment functions, deploy the frontend, enable release switches, or replay the already-recorded Production migrations as part of this checkpoint.


## Follow-up live catalog and scheduler reconciliation — 2026-12-04

The latest exact-head verification is commit `7090109823854616e142ab4d7053f808d04a8891`. The two workflow runs linked above were checked against that exact head: the PostgreSQL 17/concurrency workflow and the application build both succeeded. The branch remains PR #10, draft/open/unmerged.

A fresh read-only Production catalog query counted 68 `SECURITY DEFINER` routines across the `public` and `private` schemas (36 public, 32 private). This is the full catalog inventory, not a claim that all 68 have undergone individual adversarial runtime testing. The Supabase advisor's narrower externally executable finding remains 3 anon-executable and 15 authenticated-executable public functions. Every inspected routine uses an empty search_path; continue function-by-function authorization and call-graph review rather than bulk revocation.

A fresh private-table catalog query found 18 ordinary tables in schema `private`; all 18 have RLS enabled, and 11 currently have no RLS policies. This is not evidence that those tables are exposed through PostgREST. The live schema grants still show USAGE (not CREATE) for anon/authenticated on `private`; effective PostgREST exposed-schema configuration remains unverified. Do not change grants or policies based on these facts alone.

The latest scheduler query returned exactly one active `site-entitlement-expiry` job, with 221 executions in the preceding 24 hours: 221 succeeded and 0 failed. These are read-only observations; no scheduler or database setting was changed.


## Additional private-schema SECURITY DEFINER EXECUTE inventory — 2026-12-04

A further read-only catalog query counted SECURITY DEFINER routines with effective EXECUTE for API roles, grouped by schema and grantee:

| Schema | anon | authenticated | service_role |
|---|---:|---:|---:|
| `public` | 3 | 15 | 25 |
| `private` | 4 | 19 | (not material to client exposure) |

The four `private` routines executable by `anon` and 19 executable by `authenticated` are an additional reason the effective PostgREST exposed-schema configuration is a hard blocker. Schema USAGE and function EXECUTE grants together mean that if `private` is included in the exposed schema list, private SECURITY DEFINER routines may become callable as RPCs. This is a conditional exposure risk, **not evidence that Production currently exposes `private`**. The Supabase advisor's 3/15 counts are specifically its public-schema findings and do not include this private-schema inventory.

Do not respond by blanket-revoking the private function grants: some are intentional internal/application paths, and RLS policies or SECURITY DEFINER callers may depend on them. First obtain the actual effective exposed-schema list from the Supabase project configuration surface. If `private` is exposed, stop customer release and prepare a dependency-reviewed remediation that removes client exposure without breaking trusted internal callers, then validate it through disposable Postgres 17 and real PostgREST HTTP tests. If `private` is not exposed, retain the evidence and still test the boundary directly.

The inventory was obtained using `has_function_privilege` for `anon`, `authenticated`, and `service_role`; it reports effective EXECUTE privileges, not merely explicit ACL text. No grants, policies, functions, or API settings were changed.


### Follow-up: effective schema USAGE and private RPC names

A subsequent read-only ACL expansion confirmed explicit `USAGE` grants on schema `private` to both `anon` and `authenticated` (as well as `service_role` and `postgres`). This is a stronger prerequisite for concern than inherited/default access, but still does **not** prove PostgREST exposes the schema. The effective exposed-schema configuration remains unknown.

The private SECURITY DEFINER functions with effective client-role EXECUTE include:
- `anon` and `authenticated`: `list_public_site_reviews`, `submit_site_customer_review`, `submit_site_enquiry_internal`, `submit_site_form_internal`.
- `authenticated` only: customer-support ticket/note functions, review moderation/listing helpers, account/AAL2 predicates, and privacy-config helper functions (see live catalog inventory for exact signatures).

The anonymous private functions are intended internal implementations behind public RPC wrappers; direct PostgREST exposure of the `private` schema could therefore bypass the intended public-wrapper boundary. Public wrappers exist for public review listing, review submission, enquiry submission and form submission. Do not revoke private EXECUTE grants or change schema USAGE until dependency/caller behavior is mapped and the effective PostgREST exposure is known.

**Release disposition:** treat this as a high-priority conditional security blocker. Confirm the effective exposed schema list from the Supabase Management API/dashboard. If `private` is exposed, block release and prepare a narrowly scoped ACL/configuration fix with disposable-database and HTTP regression tests. If it is not exposed, record that configuration evidence and test the public wrappers and direct private-schema denial over the live Data API without changing data.


## PostgREST / Auth / customer checkout follow-up — 2026-12-04

### Repository configuration and HTTP regression probe

The checked-in `supabase/config.toml` exposes exactly `public` and `graphql_public`; it does not list `private`. This is the intended safe configuration, but local config is not authoritative evidence of the deployed Production PostgREST setting.

Added `scripts/test-production-postgrest-schema-boundary.mjs`, a read-only HTTP probe requiring `SUPABASE_URL` and a publishable/anon key supplied via environment. It:
- calls public `list_public_site_reviews` with a synthetic nonexistent slug and expects HTTP 200 with an empty array;
- calls the same SECURITY DEFINER implementation through the `private` schema and expects HTTP 406 / `PGRST106` (schema not exposed);
- makes no writes and submits no customer content or payment.

The script passed a local mocked-HTTP harness check. **It has not yet been run against Production.** A real Production HTTP run remains blocked on securely supplying the Production URL and public API key to an execution environment; no key value is committed or recorded in this document.

### Effective Management API configuration remains unavailable

The Supabase connector available to this session supports project/database operations, but does not expose the Supabase Management API read endpoints for PostgREST configuration, Auth configuration, or Edge Function secret names. The required authoritative read is `GET /v1/projects/gttcbcmwibafbvkebhhh/postgrest`; it requires a Supabase Management API personal access token. No token was available through the connected integration. Do not paste a PAT or secret into chat. Until a secure Management API connection or equivalent dashboard evidence is available, the effective exposed-schema list and server-side secret presence remain unverified.

No conditional ACL fix was applied: the repository already configures only `public` and `graphql_public`, and changing private schema grants without the deployed configuration would risk breaking the public invoker wrappers that intentionally call private implementation routines.

### Auth and Vercel environment metadata

- Production Supabase project remains `ACTIVE_HEALTHY`, PostgreSQL 17.12, region `ap-south-1`.
- The Auth security advisor still reports leaked-password protection disabled. This was not changed.
- The `auth.instances` table has zero rows in this project's database, so its stored base config cannot be used to infer the live provider settings. Existing identity rows do not prove the current OAuth provider configuration or redirect allowlist.
- Vercel Production environment metadata lists the frontend `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` plus Site Studio release flags. This does not verify Supabase Edge Function secrets, which are held by Supabase rather than Vercel. Values were not decrypted.
- The Production Edge Function inventory still contains only `production-owner-bootstrap` and `site-public-asset`. The four customer publishing payment functions are not deployed. No customer checkout or payment was attempted.

### PostgreSQL 17 and HTTP regression validation — latest completed runs

The latest full validation is attached to code head `8afc726ab1d1f59334b47c146a92bc6a8728dc6e` and completed successfully on 2026-12-04:

- Disposable Supabase/PostgreSQL 17.12 replay verified all 20 frozen Production baseline modules and their checksum ledger.
- The complete proposed Site Publishing SQL package applied to the disposable database; catalog, privilege and fail-closed switch assertions passed.
- All 20 real two-session PostgreSQL concurrency races passed:
  - 5 renewal-versus-expiry;
  - 1 checkout creation versus payment finalization;
  - 6 enquiry/form/review submission versus expiry;
  - 4 provider claim/attachment versus account deletion;
  - 4 paid publication versus expiry.
- 34 Deno Edge Function tests passed, 0 failed.
- 48 targeted Node contract tests passed, 0 failed.
- The isolated Supabase stack was stopped and its temporary directory removed during job cleanup.
- Separate full release/build workflow passed. Its `prebuild` ran `test:release`, including the deterministic loopback HTTP regression for the PostgREST probe. The mock asserted exactly two synthetic RPC requests: public returns HTTP 200/empty array; private returns HTTP 406/`PGRST106`. The mock does not establish the actual Production exposed-schema configuration.
- Production frontend Vite build completed successfully.

Workflow evidence:
- PostgreSQL 17 replay/concurrency: https://github.com/black-jee/bringmyweb-backup/actions/runs/47345936710
- Release checks and frontend build: https://github.com/black-jee/bringmyweb-backup/actions/runs/47345936902

These are disposable/local validation results, not Production HTTP verification. No Production schema, grants, functions, release switches, secrets, customer records, or payment data were changed. The new mocked HTTP test is part of `npm run test:release`; it is deliberately not represented as a live API test.

**Release remains blocked** pending authoritative Management API configuration, real Production HTTP boundary test, Auth provider/redirect/MFA verification and leaked-password protection decision, server-side secret presence/consistency, deployed customer payment functions, and a full Test Mode browser checkout journey.


### Private schema ACL provenance follow-up

A read-only check of `pg_default_acl` found no schema-scoped default ACL entries for `private`. The live namespace ACL remains explicit: `anon:USAGE`, `authenticated:USAGE`, `postgres:CREATE/USAGE`, and `service_role:USAGE`.

A targeted review of the later tracked migrations covering universal-form privacy ACLs, public-review wrapper hardening, customer support, entitlement administration, private asset release, account-deletion asset cleanup, and the new one-time publishing package found no later `GRANT USAGE ON SCHEMA private TO anon`. The customer-support migration explicitly grants schema USAGE to `authenticated`; the earlier RPC write-boundary migration revoked schema access from `public, anon`. This targeted review does not establish the complete origin of the live anon grant. It indicates a live ACL/repository-history discrepancy that must be resolved from authoritative migration history or project-level operations before remediation.

No ACL change was made. In particular, do not assume revoking `anon` schema USAGE is sufficient or harmless until the actual exposed schema setting and public-wrapper behavior are confirmed.
