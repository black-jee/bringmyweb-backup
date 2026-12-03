# Website Problem Reports — backend preparation and technical gap report

Date: 24 November 2026  
Branch: `work/dimw-universal-business-template-20261123`  
Status: source migration and regression contracts prepared on `staging/validation-fixes-20261130`; expanded read-only Testing001 preflight passed; no database changes.

## Executive result

The existing published Site Studio schema is sufficient to resolve a report's site and exact published version without trusting caller-supplied IDs. The existing owner helpers are also suitable for the owner boundary when called in the authenticated owner's request context. The safest v1 storage location is the existing `private` schema, not a new public table.

The source migration is now committed on the staging branch as `20261130090000_website_problem_reports_backend.sql`; it is not applied to Testing001 or Production. The existing Edge Function remains fail-closed until its origin, Turnstile, HMAC and enablement secrets are configured. The source implementation follows the approved 90-day resolved/closed and 180-day unresolved retention limits, with bounded daily cleanup. No Testing001 or Production write was performed.

## 1. Branch and Preview verification

- Render service: `srv-dc26f8ou01pc73d8hn00`, static site, branch `work/dimw-universal-business-template-20261123`, auto-deploy on commit.
- Latest verified Render deployment at inspection: `dep-dc2pm6bifros73cp90u0`, LIVE, commit `728ead05c5fba250477150687d4470f6c9e28a25`.
- The immediately preceding implementation deployment `dep-dc2plju0tbcc738biamg` for `7b9b7a00f9b5163c6307b78e700a7058f266efb4` is now deactivated by the later documentation deployment. Its recorded build result was 897 tests passed, 0 failed, seven theme-isolation checks passed, Supabase Edge Function origin/authorization release contracts passed, and Vite build passed.
- No application code changed during this backend-preparation inspection.

## 2. Published-site schema — live Testing001

Read-only inspection was performed against Testing001 project `vctyqqzedytovfsayqae`.

### Actual tables and constraints

**`public.site_projects`**
- `id uuid` primary key; `owner_user_id uuid`; `slug text` with a unique constraint; `status text`.
- Status constraint is exactly `draft | published | archived`.
- Owner FK references `auth.users(id) ON DELETE CASCADE`.
- RLS is enabled. Public anonymous SELECT is allowed only through the published-project policy and only narrow columns are granted; no anonymous owner ID read.

**`public.site_publications`**
- One current publication row per project: `project_id` is the primary key.
- Contains `version_id`, `owner_user_id`, `is_published`, `published_at`, `updated_at`.
- Project FK cascades on project deletion. Version FK references `site_versions(id)` without an explicit delete action.
- RLS is enabled; anonymous reads are limited to the published pointer and narrow columns.

**`public.site_versions`**
- `id uuid` primary key; `project_id uuid`; `owner_user_id uuid`; `version_number`; package identity; `document jsonb`.
- Unique constraint on `(project_id, version_number)`; document must be a JSON object.
- Project FK cascades on project deletion.
- RLS is enabled; anonymous reads are published-version-only and column-scoped.

### Canonical resolution predicate

The live `private.submit_site_enquiry_internal` implementation already uses the correct relationship shape. The new intake must independently resolve, server-side:

```sql
select project.id, publication.version_id, project.slug
from public.site_projects project
join public.site_publications publication
  on publication.project_id = project.id
 and publication.is_published = true
join public.site_versions version
  on version.id = publication.version_id
 and version.project_id = project.id
where project.slug = lower(btrim(p_slug))
  and project.status = 'published'
limit 1;
```

The caller must provide only the normalized slug (or the endpoint must derive it from a trusted route parameter). Never accept project ID, version ID, owner ID, or status from the browser. A missing, archived, unpublished, or unknown slug must receive the same generic public response.

The published version must be stored as a reference/snapshot so the support team can identify the exact version reported. The report record must not store the complete page URL; store a validated same-origin path only, without query, fragment, credentials, or external origin.

### Important delete relationship

The owner FK on `site_projects` cascades when an Auth user is deleted, and Site Studio versions cascade from their project. The proposed report FK actions must not block the existing account-deletion lifecycle. The migration design must explicitly choose cascade behavior for both project and version references and test account/project deletion in a rollback-scoped fixture. Do not leave a default NO ACTION version FK that could obstruct deletion.

## 3. Live owner authorization helpers

The live Testing001 definitions were read directly from `pg_proc`:

- `private.is_platform_owner()`: checks `public.profiles.platform_role = 'owner'` for `auth.uid()`.
- `private.is_platform_owner_aal2()`: requires `private.is_platform_owner()` and JWT claim `aal = 'aal2'`.
- `private.is_active_account()`: requires the Auth user to exist, not be currently banned, not have trusted `raw_app_meta_data.account_suspended = true`, and not have a pending `private.account_deletion_jobs` row.
- All three are SQL `STABLE SECURITY DEFINER` functions with `search_path = ''`.
- `anon` cannot execute any of these helpers. `authenticated` can execute all three. `service_role` can execute `is_platform_owner_aal2`, but not `is_active_account` or `is_platform_owner`. None has a PUBLIC execute grant.

**Authorization consequence:** owner list/detail/status RPCs must execute in the actual authenticated owner's request context so `auth.uid()` and the signed JWT AAL claim are meaningful. They must call both `private.is_platform_owner_aal2()` and `private.is_active_account()` inside the database boundary. Do not call these helpers from a service-role Edge Function and assume they identify the browser user: a service-role JWT has no owner `auth.uid()` context. The public intake Edge Function has a different, service-only authorization path.

The helper definitions and ACLs are verified. A successful live owner-session functional test is not possible because Testing001 currently has no owner profile. Do not create or promote an account to work around that.

## 4. Existing RLS and API conventions

- `site_projects`, `site_versions`, and `site_publications` all have RLS enabled.
- Their anonymous policies expose only published-site information; owner identifiers are not anonymous-readable.
- The current public enquiry flow uses a SECURITY INVOKER public wrapper and a narrow SECURITY DEFINER private implementation with an empty search path. It derives the owner/version from the published site and has a project-scoped rate counter.
- The existing organiser enquiry table and `submit_site_enquiry` RPC are not reusable for platform support reports.
- `supabase/config.toml` exposes only `public` and `graphql_public` to the Data API; `private` is not exposed. This supports a private-schema report table and private rate/audit tables, with narrowly scoped public RPC wrappers only where required.
- The live project has pg_cron 1.6.4 installed. Its current `cron.job` inventory contains one active billing grace-expiry job. A report cleanup schedule can follow this established mechanism, but adding a job/function must be part of a reviewed migration and tested for idempotency and bounded deletion.
- pgTAP 1.3.3 is available in the extension catalogue but is **not installed** in Testing001. Do not enable it persistently just to run a test.

## 5. Existing public Edge Function pattern

The live `submit-business-enquiry` function is public (`verify_jwt=false`) and demonstrates:
- explicit origin checking and CORS response handling;
- a strict body-size limit and JSON parsing;
- field allowlists and bounded validation;
- a server-only service-role client;
- a keyed HMAC rate-limit identifier using the `RATE_LIMIT_PEPPER` secret;
- generic operational error logging without printing form contents.

The shared request-body and HMAC helpers are useful patterns, but do not reuse the business-enquiry table, RPC, or rate counters. The function does not perform a Turnstile challenge. A honeypot alone is not a sufficient anti-bot control for the new public support endpoint.

The new public function should remain separate, `verify_jwt=false`, POST-only (plus OPTIONS), with a small byte limit, strict allowed keys, a server-verified short-lived challenge, configured exact origins, generic responses, a server-only secret key, and fail-closed behavior if required secrets/configuration are absent. The current Preview Render origin must be explicitly included in the new function's configured origin list before any browser invocation. Customer custom-domain support is not represented in the inspected Site Studio project schema; do not dynamically reflect arbitrary Origin headers or assume custom-domain reporting works.

## 6. Recommended v1 architecture

1. **Private storage:** create `private.platform_problem_reports`, `private.platform_problem_report_events` (status audit), and a private rate-limit state table. Enable RLS on each and revoke direct access from `PUBLIC`, `anon`, and `authenticated`. Do not create a public report table.
2. **Intake database boundary:** a private SECURITY DEFINER insert routine with an empty search path, callable only through a public wrapper granted to `service_role`. It must resolve the currently published project/version itself, validate/normalize every field again, enforce atomic per-site and global limits, and insert only server-derived IDs and server timestamps. The Edge Function may call this wrapper using the service-role client.
3. **Owner boundary:** public SECURITY INVOKER wrappers for list/detail/status/delete, granted only to `authenticated`; private implementations perform owner+AAL2+active-account checks on every call. Return only the inbox fields. Never grant direct table SELECT/INSERT/UPDATE/DELETE to browser roles.
4. **Audit:** status transitions and authorized manual deletion must be recorded server-side. Do not store raw IP, user-agent, fingerprint, challenge token, or arbitrary JSON.
5. **Abuse control:** require a server-verified Turnstile token with expiry/replay protection. Use a short-lived keyed HMAC visitor identifier only if its source and expiry are explicitly documented; keep the pepper in Edge Function secrets. Apply site-level limits and a small global circuit breaker atomically in Postgres. A missing challenge or rate-limit secret must fail closed.
6. **Retention:** add a bounded, idempotent cleanup routine and a daily pg_cron job only after the retention rule is approved. Keep cleanup logs free of report content/email. Project/account deletion behavior must be covered.
7. **No public activation:** do not add a visitor reporting control, deploy the public intake function, or connect the BHAVISHYA inbox until the migration, pgTAP suite, Edge Function tests, secret configuration, origin configuration, and preview end-to-end checks pass.

## 7. Proposed product/security defaults encoded in source

The source implementation uses the following conservative v1 defaults so engineering and test work can proceed without repeatedly reopening the design. These are **proposed defaults, not approval to launch public reporting**:

1. **Retention:** 90 days after resolution/closure; unresolved reports expire no later than 180 days after creation. Contact email follows the report's retention deadline.
2. **Challenge:** Cloudflare Turnstile, verified server-side for success, exact hostname, action, and a five-minute timestamp window.
3. **Origins:** exact HTTPS origin allowlist only. No wildcard, reflected Origin, or custom-domain support in v1.
4. **Visitor rate identity:** short-lived HMAC-SHA256 of the edge-observed client IP; only the HMAC bucket is stored. Raw IP is never persisted or logged.
5. **Rate limits:** 5/site, 3/visitor, and 200/global per 15-minute fixed window; all three counters roll back together when any scope is exhausted.
6. **Status lifecycle:** new → reviewing/resolved/closed; reviewing → new/resolved/closed; resolved/closed → reviewing only.
7. **Deletion:** project/version deletion cascades reports and project-linked audit. Manual report deletion retains a content-free audit event for 90 days.

These defaults are sufficient for local test development. Before public launch, the platform owner must review and accept the retention, origin, challenge, and deletion behavior. No secret values should be sent in chat.
## 8. pgTAP coverage to author with the migration

The migration's test file should follow the existing transaction-wrapped `supabase/tests/*.test.sql` convention and cover:
- private report/event/rate tables exist; RLS enabled; no direct anon/authenticated table privileges;
- no anonymous access to private report functions or owner RPCs;
- service_role alone can execute the intake wrapper;
- authenticated owner RPC wrappers retain authenticated EXECUTE but enforce owner+AAL2+active-account in their private implementation;
- organiser, AAL1 owner, owner without AAL claim, suspended owner, and pending-deletion owner are denied;
- AAL2 active owner can list/read and make only allowed status transitions;
- all five categories accepted; invalid category, description/email/path and unexpected fields rejected;
- published slug resolves to the exact publication version; draft, archived, unpublished and unknown slugs all fail generically;
- browser-supplied project/version/owner/status values cannot influence persisted values;
- concurrent site/global rate limits cannot exceed their limits;
- project/account deletion does not become blocked by report FKs;
- resolved/closed and unresolved expiry paths are deleted; repeated cleanup is harmless; cleanup is bounded;
- audit rows record status changes and authorized manual deletion without copying personal report content.

Existing tests are catalog/security-contract tests plus synthetic JWT/profile fixtures inside a transaction. Testing001 has no owner profile and pgTAP is not installed; do not claim this suite was run there.

## 9. Current blockers and next safe step

- **Blocked:** canonical migration file creation because no Supabase CLI/local repository checkout is available through the connected tools. The project skill requires `supabase migration new <descriptive_name>` to generate the filename; do not invent one.
- **Blocked:** canonical migration filename generation and real PostgreSQL/Deno execution because no Supabase CLI, psql, Deno, Docker, or local repository checkout is available through the connected tools. The Supabase CLI requirement remains: run `supabase migration new website_problem_reports` in a real worktree; never invent a timestamp.
- **Not blocked:** source design defaults, schema mapping, ACL review, source-contract coverage, and documentation are ready for local validation.
- **Testing001 read-only recheck (24 November):** project is healthy; no report tables, report cleanup job, or report Edge Function exists; no Supabase development branches exist; pgTAP is available in the extension catalogue but not installed. No database write was made.
- **Not performed:** no migration, SQL write, extension enablement, pg_cron schedule, Edge Function deployment, secret change, visitor route, report intake, owner provisioning, or Production operation.

Next engineering step: obtain a local worktree with Supabase CLI and Deno, generate the canonical migration, run local Supabase/pgTAP and Deno tests, review the exact diff, and then request explicit permission before applying to Testing001. Public intake stays disabled until the migration, function tests, secrets/origins, and owner acceptance path are ready.

## 10. Supabase documentation checked

- [Supabase changelog — breaking changes](https://supabase.com/changelog?types=breaking-change): reviewed current 2026 breaking-change entries. The Data API change says newly created public tables are no longer automatically exposed (enforced across projects from 30 October 2026); private schema storage and explicit grants remain the safer choice.
- [Edge Functions overview](https://supabase.com/docs/guides/functions): updated 18 November 2026; documents the Edge gateway, JWT checks, rate limiting, secrets, and service integrations.
- [Securing Edge Functions](https://supabase.com/docs/guides/functions/auth): updated 20 November 2026; distinguishes user-JWT, secret-key, publishable-key and no-auth endpoint modes.
- [Authorization headers](https://supabase.com/docs/guides/functions/auth-headers): updated 20 November 2026; documents the platform `verify_jwt` check and caller credential headers.
- [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets): updated 20 November 2026; confirms secrets belong in project environment and must never be placed in browser code.
- [Browser CORS](https://supabase.com/docs/guides/functions/cors): updated 4 September 2026; CORS preflight handling is not an authorization control.

No Supabase schema, extension, function, secret, schedule, Auth identity, RLS policy, or customer data was changed.


## Delivery verification — 24 November 2026
- Final documentation commit: `04af405ddba8d790072a593e02c3c50de8cdbc9a`.
- Render deployment: `dep-dc2ppu525b3s7391dgsg`, status **LIVE**, exact commit match confirmed.
- Render build logs for this commit: 897 tests passed, 0 failed; Vite production build completed (`built in 3.54s`); BHAVISHYA static route and 404 fallback artifacts were generated.
- These are the repository's existing release checks; no Problem Reports pgTAP or Edge Function tests exist yet. No runtime source changed in this documentation-only slice.


## Source implementation draft — 24 November 2026
The previous read-only preparation checkpoint has now been advanced with source-only implementation artifacts. This is not a live backend and does not activate reporting.

### Implementation defaults selected for the draft

To avoid leaving routine design questions open, the following conservative defaults from the existing contract are encoded in source:

1. **Challenge:** Cloudflare Turnstile. The server verifies the token with Siteverify, checks success, expected hostname, action `website_problem_report`, and a five-minute age bound. The token is single-use under the provider contract.
2. **Origins:** exact HTTPS origin allowlist from `REPORT_ALLOWED_ORIGINS`. No wildcard, suffix matching, reflected Origin, or custom-domain support. An absent/empty allowlist rejects all browser origins.
3. **Rate controls:** 5 reports per published site / 15 minutes, 3 per visitor / 15 minutes, and a global 200 / 15 minutes circuit breaker. The visitor key is HMAC-SHA256 of the edge-provided `cf-connecting-ip` using `RATE_LIMIT_PEPPER` (minimum 32 bytes); raw IP is not sent to Postgres, stored, or logged. Missing edge IP/pepper fails closed.
4. **Retention:** unresolved reports expire 180 days after creation; resolved/closed reports expire 90 days after resolution/closure. Reopening returns to the original creation + 180-day ceiling. Contact email follows the same report deadline; no separate earlier-erasure schedule is added in v1.
5. **Status lifecycle:** new → reviewing/resolved/closed; reviewing → new/resolved/closed; resolved/closed → reviewing only. Same-status updates are no-ops. Status changes are audited.
6. **Deletion:** deleting a Site Studio project/account or its published version cascades its reports and project-linked audit. Manual report deletion leaves a content-free audit event for 90 days. Audit events contain no description or contact email.

These are implementation defaults for source review, not permission to activate the public endpoint or apply a database change.

### Source artifacts added

- `supabase/validation/website_problem_reports_proposal.sql` — complete proposed private-schema DDL, constraints, indexes, owner-checked RPCs, service-role-only intake wrapper, atomic rate counters, bounded cleanup and daily pg_cron schedule. This is deliberately in `validation/`, **not** the migrations directory.
- `supabase/tests/website_problem_reports.test.sql` — pgTAP catalog/grant/RLS checks and disposable owner/organiser/suspended/pending-deletion JWT fixtures. It runs inside a transaction and rolls back.
- `supabase/functions/submit-website-problem-report/index.ts` — dedicated public Edge Function source. It rejects all requests unless `REPORT_INTAKE_ENABLED=true` and the exact origins, Turnstile secret, service key and HMAC pepper are configured. It is not deployed.
- `supabase/config.toml` — records `verify_jwt=false` for this public challenge-protected endpoint; the function performs its own fail-closed controls.
- `tests/site-studio/website-problem-reports-backend.test.js` — seven Node source-contract checks included in the normal Render Site Studio test command.

### Additional live verification

- The live `private.create_site_draft_internal` slug generator was inspected. It lowercases names, replaces non-alphanumeric runs with hyphens, trims trailing hyphens, and appends an eight-character UUID suffix. The draft's normalized slug validation matches this generated format and the 80-character bound.
- Testing001 Security Advisor baseline (read-only): nine existing RLS-enabled/no-policy informational findings, five existing public SECURITY DEFINER functions executable by authenticated users, and leaked-password protection disabled. These are pre-existing findings outside this workstream; none was changed. The new draft adds explicit deny-all RLS policies to each private report table and exposes no public SECURITY DEFINER wrapper.
- Current Edge Function documentation was rechecked through Supabase docs search, including the official Cloudflare Turnstile example and function security guidance.

### Validation and activation status

- The source proposal and pgTAP test have **not** been executed against a database. Testing001 pgTAP is not installed; no extension was enabled.
- The Edge Function has **not** been deployed. No Turnstile site/secret keys, allowed-origin setting, HMAC pepper, or intake-enable flag were created.
- The Render static build does not compile/deploy Supabase Edge Functions or execute pgTAP. The new Node source-contract tests run in the existing test suite; their result must be read from the latest Render build.
- The connected environment has no `supabase`, `psql`, `deno`, or `docker` executable. An `npx --yes supabase --version` attempt timed out. Therefore the required `supabase migration new website_problem_reports` command could not be run. Do not invent a timestamp or place the draft SQL in `supabase/migrations`.
- No database migration, SQL write, extension enablement, cron job, Edge Function deployment, secret update, visitor UI, inbox integration, Auth change, owner provisioning, Production change, or `main` change was performed.

**Next hard gate:** obtain a Supabase CLI/local project checkout to generate the canonical migration filename, run the full local Supabase/pgTAP and Deno function tests, review the resulting diff, then request explicit approval before applying the migration to Testing001. Keep the function undeployed and intake disabled until secrets/origins are configured and the owner acceptance path is available.


## Render Preview verification — source draft (24 November 2026)
- Source checkpoint commit: `f27ef39fd5109004b31a91330126e6ca8e7c6d83`.
- Render deployment: `dep-dc2pvvrobe2c73d99lq0`, status **LIVE**, exact source commit match verified.
- Release contracts: all 7 Site Studio theme-isolation checks passed; Supabase Edge Function production-origin/authorization contracts passed.
- Full Node test output: **904 passed, 0 failed**. This includes the seven new source-contract tests; it does not include execution of the pgTAP suite or Deno Edge Function tests.
- Vite production build completed successfully in **3.45 seconds**. Render generated both `dist/bhavishya/index.html` and `dist/404.html`.
- This Render deployment serves the static application only. It does not deploy the Supabase Edge Function, apply the proposed SQL, enable pgTAP, create the pg_cron job, or activate public reporting.


## Second-pass source review — 24 November 2026

A deeper review found an important rate-limit accounting edge case: if a later scope (visitor or global) rejected a request, earlier site/visitor counters could previously remain incremented even though no report was accepted. The SQL proposal now performs all three counter changes inside a subtransaction and raises/catches the rate-limit SQLSTATE so a rejected request rolls back every earlier counter change. A Node source-contract assertion now guards this behavior.

The public Edge Function now also requires an application/json request content type before parsing a body. Its byte limit remains enforced by the shared streaming body reader, independent of any client-supplied Content-Length.

These are source-only corrections. The SQL proposal, pgTAP suite and Deno function have still not been executed in a local Supabase/Deno environment. The new source-contract checks must pass in the next Render build before this slice is considered verified. No database, function, secret, cron, Auth, owner or Production change was made.


### Second-pass Problem Reports Preview verification — 24 November 2026
- Final source commit `4147a2fa28df8c52fc425148b5d0fe0aec7f4a7d` is LIVE on Render Preview as deployment `dep-dc2q3s15vhsc738doj50`; the deployment commit matches the source checkpoint.
- Render build: **905 tests passed, 0 failed**. The new atomic rate-limit rollback source-contract test passed. All seven Site Studio theme-isolation release checks passed, and Vite production build completed in 4.04 seconds.
- The Preview service remains the static app only. The pgTAP SQL suite and Deno Edge Function tests have not run; no migration, Supabase function, secret, cron schedule, or public intake was activated.


## Additional source-test coverage — 24 November 2026

- Expanded the Render Node source-contract suite from 8 to 13 Problem Reports checks. New checks cover exact-origin/method handling, Turnstile failure conditions, payload allowlisting and same-origin path validation, server-derived published project/version resolution, and the status/retention lifecycle.
- Expanded the pgTAP draft with 11 more catalog/ACL assertions covering direct INSERT/UPDATE/DELETE denial and ensuring report tables are not created in the exposed public schema.
- These additions are source changes only. They must pass the next Render build; the pgTAP file still has not been executed.


## Testing001 read-only preflight — 24 November 2026

Added `supabase/validation/website_problem_reports_preflight.sql`, a SELECT-only preflight. It was executed through the read-only SQL path against Testing001 and returned **14/14 checks passed**:

- Site Studio project/publication/version tables and required lookup columns exist.
- The private schema, owner AAL2 helper, active-account helper, pg_cron, and pgcrypto exist.
- pgTAP is available in the extension catalogue (but is not installed).
- The three report tables, five public RPC names, and retention cron job name are unused.

The preflight performs no writes. It confirms that the proposed migration's inspected prerequisites are present; it does not validate the migration's SQL syntax or apply it. Testing001 still has no Problem Reports schema, function, or scheduled job.

The Render source-contract suite now contains 14 Problem Reports checks. The latest change adds a regression assertion that the preflight remains SELECT-only. Await the next Render deployment before marking that new test verified.


## Latest verified checkpoint — 24 November 2026

- Verified code checkpoint: `01d9806bb7cbee4a1fc01faa75f1e8fd285364f5`.
- Render Preview deployment: `dep-dc2reihl8j1s73ct5sjg`, status **LIVE** after final verification, exact commit match.
- Render test/build result: **912 passed, 0 failed**; all seven Site Studio theme-isolation release checks passed; Vite build completed in **3.39s**.
- Problem Reports source-contract suite: **15 checks passed**, including the new SELECT-only preflight contract.
- Testing001 read-only preflight: **14/14 checks passed**.
- No dedicated Deno runtime test file has been executed; the Edge Function source has not been deployed. The pgTAP suite has not been executed.
- No report migration, SQL write, pgTAP extension install, cron schedule, Edge Function deployment, secret, visitor form, inbox persistence, owner account, Production, or `main` change occurred.

**Next hard technical gate:** a real repository worktree with Supabase CLI, local Supabase/Postgres and Deno. Generate the migration with `supabase migration new website_problem_reports`, copy the reviewed proposal, execute local migration + pgTAP + Deno tests, and review all results. Only then request explicit approval to apply to Testing001. Keep public intake disabled until all acceptance and configuration gates are satisfied.

 
## Final source hardening — 24 November 2026
- Report audit events now carry the published-version ID with an `ON DELETE CASCADE` FK as well as the project FK. Deleting either the site project or published version removes the associated content-free audit events; manual report deletion still retains its 90-day audit event while the version remains.
- Added an index for the audit event published-version FK.
- Added pgTAP and Node source-contract checks proving the version cascade and that audit events do not contain report description, contact email, raw IP, user-agent, or fingerprint fields.
- Tightened the read-only preflight to verify `site_versions.project_id`, which is part of the intake's project/version ownership join. Re-ran the preflight read-only against Testing001: **14/14 checks passed**.
- Render source-contract suite: **912 passed, 0 failed**; 15 Problem Reports source-contract tests are included. The latest code checkpoint deployment is `dep-dc2reihl8j1s73ct5sjg` for commit `01d9806bb7cbee4a1fc01faa75f1e8fd285364f5`; confirm final deploy status before handover.
- No Deno runtime test file has been authored or run; pgTAP remains source-only and unexecuted. No database or function activation occurred.


## Source-test correction — 24 November 2026
- During a second-pass audit, the audit-privacy Node assertion was found to be double-escaped and therefore unable to detect forbidden column names.
- Corrected the regex to use actual word boundaries. Verified locally against the current audit-table SQL: it passes for the content-free schema and correctly flags `description` and `contact_email` test strings.
- Commit: `d4fe970d44aa6f4ea4c6e70bf80a87f071b44813`.
- Render Preview deployment `dep-dc2rope7bikc73861810` is LIVE for that exact commit. Render build logs confirm **912 passed, 0 failed** and Vite build completed; the 15 Problem Reports source-contract checks are part of that suite.
- This only hardens a source-level regression test. It does not execute the pgTAP suite or Deno runtime tests and does not change the database, Edge Function deployment, secrets, intake flag, owner access, or Production.
- Remaining hard gate is unchanged: obtain a real worktree with Supabase CLI, local Supabase/Postgres and Deno; generate the canonical migration with `supabase migration new website_problem_reports`; execute migration + pgTAP + Edge Function tests locally; review; then request explicit approval before any Testing001 migration. Public intake remains disabled.


## Expanded fixture preflight — 24 November 2026
- Expanded the read-only Testing001 preflight from 14 to 18 checks. Added exact checks for the cron.schedule(text,text,text) overload and the auth/profile/pending-deletion fixture columns and constraints used by the pgTAP test.
- Executed the full updated preflight against Testing001 vctyqqzedytovfsayqae: 18/18 checks passed. This was SELECT-only; no extension, schema, data, function, or cron changes were made.
- Verified live fixture compatibility: auth.users has all 11 referenced columns; profiles has the required columns/defaults and only the expected owner/organizer roles; account_deletion_jobs.user_id is the primary key and object_paths is text[]; the required cron schedule overload exists.
- Added source-contract assertions that keep these preflight checks in the release suite.
- Render Preview deployment dep-dc2rqit25b3s7392u10g is LIVE for commit 7f2679b411274bf82147f17e47510e2345135fdc; Render logs confirm 912 passed, 0 failed and the Vite build completed. No Deno runtime tests or pgTAP execution have occurred.
- Supabase CLI v3 is local-by-default and asks before hosted changes. Keep all schema validation on a disposable local stack; do not point this step at Testing001.
- Hard gate remains: no available shell/worktree with Supabase CLI, local Supabase/Postgres, or Deno. Therefore no canonical migration has been generated and no pgTAP or Edge Function runtime suite has been executed. Public intake remains disabled; no Testing001 or Production writes.


## Deno runtime verification — 24 November 2026
- Refactored the Edge Function into an exported, testable request handler while retaining the deployed entrypoint through `Deno.serve`.
- Added isolated dependency injection for Turnstile fetch and the Supabase admin RPC client. Production defaults still use the configured Turnstile endpoint and the Supabase service-role client; tests use only fakes and never contact the database.
- Added Deno runtime coverage for denied origins, CORS preflight, unsupported methods, disabled intake, content-type and body-size limits, malformed JSON, unknown fields, external paths, failed Turnstile, successful normalized submission, HMAC-only visitor identity, and safe rate-limit error mapping.
- Latest Render Preview deployment `dep-dc2rtae0tbcc738flga0` is LIVE for commit `3a64e8fab1e071f8114ef98be68251fde596c2b3`. Its build ran **3 Deno tests passed, 0 failed** and **913 Node tests passed, 0 failed**. This is runtime-handler testing with mocked external services, not a live Supabase database integration test.
- Expanded Testing001 read-only preflight remains **18/18 passed**. No canonical migration, local pgTAP execution, live database writes, Edge Function deployment, secrets, public form, inbox persistence, or intake activation has occurred. Production and Testing001 remain unchanged.
