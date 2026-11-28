# Website Problem Reports — first module

Date: 24 November 2026  
Branch: `work/dimw-universal-business-template-20261123`  
Status: owner-inbox UI preview implemented; report intake and persistence are deliberately not enabled.

## Goal

Give visitors a short, friendly way to report a problem with a published website, then give the platform owner one private place to review those reports. Keep the workflow focused on actual website issues rather than building a general-purpose ticketing suite.

## Current Preview slice

- BHAVISHYA's existing owner-only route now has an Overview navigation item and a Website problem reports preview.
- The preview shows the proposed report categories: website not loading, broken link/button, display/layout issue, form/enquiry issue, and other.
- The inbox explicitly states that it is a design preview and that no submission or storage is connected.
- The view is behind the existing BHAVISHYA owner UI gate; no public customer navigation or public report route was added.
- No report rows, fake counts, sample customer reports, or false submission confirmations are shown.

## Visitor form proposal

Keep the first form short:
1. Problem category (required).
2. Website URL (required; prefill from the current published page when the entry point is added).
3. What happened? (required, short description).
4. Contact email (optional; explain that it is only for follow-up).

Do not request passwords, payment details, identity documents, or unrelated personal information. The page should explain that the report is sent to the platform support team, not to the website owner, unless the product decision explicitly changes that recipient.

## Required backend/security design before activation

The existing `submit_site_enquiry` RPC is specifically for organiser enquiries and writes to `site_enquiries`. Do not overload it for platform support reports. The existing enquiry inbox is per-site and owner-scoped; platform support reports have a different recipient and authorization boundary.

Before enabling intake:
- Define a separate report record and lifecycle (new, reviewing, resolved, closed) with minimal fields and a retention/deletion policy.
- Choose a narrow anonymous submission endpoint that validates the published-site identity, category, URL/slug relationship, description length and optional contact format server-side.
- Add abuse controls that do not depend only on a client-side form or a single global counter. Decide how to rate-limit without collecting unnecessary visitor identifiers.
- Ensure anonymous callers can submit only; they must never read reports or set internal status/assignment fields.
- Ensure only an authorized platform owner can read or update reports. Use the established server-side owner authorization boundary; a client-side `profiles.platform_role` check is not sufficient.
- Preserve the existing AAL2 contract for sensitive owner review operations. Do not invent an owner provisioning path or promote an existing organiser.
- Add retention, deletion, export/access-request handling and operational support ownership before storing real visitor contact details.
- Add SQL/RPC contract tests, negative authorization tests and safe disposable Testing001 end-to-end tests before activation.

## Explicitly out of scope

- Reusing `site_enquiries` or the organiser's per-site inbox.
- Adding a new table, migration, RLS policy, RPC, Edge Function, Auth user, role or credential in this UI-preview task.
- Sending email/WhatsApp notifications, promising response times, or claiming delivery.
- Billing, payment evidence, reviews, moderation, analytics or a large admin suite.
- Any Production or `main` change.

## Verification boundary

The UI and its source contract test are on the Preview work branch. A Render deployment is triggered by the latest branch commit; its build and final state must be checked before describing the UI as deployed. Authenticated owner browser acceptance remains blocked because Testing001 currently has one organiser profile and no owner profile. The UI preview is not a live report inbox.


## Backend contract follow-up

A separate detailed backend/security contract is now documented in [Website Problem Reports — Backend and Security Contract](WEBSITE-PROBLEM-REPORTS-BACKEND-CONTRACT.md). It defines the proposed minimal report record, dedicated anonymous intake boundary, challenge/rate-limit controls, server-side owner read/update boundary, retention, and required negative tests.

This remains a proposal only. No migration, Edge Function, RLS policy, table, scheduled job, or live submission was created. The existing organiser enquiry RPC remains unchanged. Before implementation, the live owner helper and its current login-assurance semantics must be verified from Testing001; do not infer AAL2 from the historical helper name.


## Backend preparation checkpoint — 24 November 2026
Read-only inspection of Testing001 confirms the published-site resolution chain is `site_projects.slug` → current `site_publications` pointer → matching `site_versions` row. Project slugs are unique; project statuses are draft/published/archived; the publication row is one-per-project. The live owner helpers enforce owner role + JWT AAL2 and active-account state, and use a fixed empty search path. See [the backend preparation report](WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md) for the complete schema, grants, Edge Function and cron findings.

No migration, pgTAP enablement, SQL write, Edge Function, secret, cron schedule, visitor entry point or inbox persistence was created. The safest proposed storage is in the unexposed `private` schema with service-role-only intake and authenticated owner RPC wrappers that enforce owner+AAL2+active-account inside the database. Public intake remains disabled. Challenge/origin/rate/retention/deletion decisions and a CLI-generated migration filename are still required.


### Backend preparation documentation deployment — 24 November 2026
- Added the grounded Testing001 backend preparation and technical gap report. It records the live published-site schema, owner helper definitions/ACLs, RLS, existing public Edge Function patterns, pg_cron and pgTAP availability, recommended private-schema design, and unresolved decisions.
- Final documentation commit `04af405ddba8d790072a593e02c3c50de8cdbc9a` is LIVE on Render Preview as `dep-dc2ppu525b3s7391dgsg`; exact commit match verified. Build logs show 897 tests passed, 0 failed, and Vite production build succeeded.
- No migration, SQL write, extension enablement, Edge Function, secret, schedule, visitor route or report persistence was created. Public intake remains disabled.


## Backend source draft — 24 November 2026
- Added a source-only database proposal, pgTAP security test suite, dedicated fail-closed Edge Function source, Supabase function config, and seven Node source-contract tests. Details: [Backend preparation and implementation draft](WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md).
- Draft defaults: Turnstile verification; exact HTTPS origin allowlist; 5/site, 3/visitor and 200/global per 15-minute rate buckets; short-lived HMAC visitor key only; 90-day resolved/closed and 180-day unresolved retention; controlled reopening; project/version deletion cascades.
- The database SQL is intentionally under `supabase/validation/`, not `supabase/migrations/`, because the Supabase CLI is unavailable and the required canonical migration filename must be generated by `supabase migration new`.
- The Edge Function is not deployed and fails closed unless an explicit intake flag plus all required secrets/origin configuration are present. No public report form or live inbox connection has been added.
- No Testing001 or Production writes, migrations, extension changes, cron jobs, secrets, owner provisioning or Auth changes were performed. pgTAP and Deno validation remain pending.


### Source draft — Render Preview verification (24 November 2026)
- Source commit `f27ef39fd5109004b31a91330126e6ca8e7c6d83` is LIVE on Render Preview as `dep-dc2pvvrobe2c73d99lq0`.
- Build verification: 904 tests passed, 0 failed; all 7 Site Studio theme-isolation checks passed; Supabase Edge Function origin/authorization release contracts passed; Vite build completed in 3.45 seconds.
- This verifies the app build and source-contract tests only. pgTAP and Deno tests were not run, and no Supabase function or database change was deployed.


### Second-pass backend review — 24 November 2026
- Corrected a rate-limit edge case so a rejected request cannot consume earlier site/visitor counters; all three scopes now roll back together inside a SQL subtransaction.
- Added strict application/json content-type validation to the dedicated intake Edge Function.
- Added a Node source-contract test for atomic rate-limit rollback. These changes are not yet verified by a new Render build; pgTAP and Deno execution remain pending.
- No Supabase database or Production change was made; intake remains disabled.


### Second-pass Problem Reports Preview verification — 24 November 2026
- Final source commit `4147a2fa28df8c52fc425148b5d0fe0aec7f4a7d` is LIVE on Render Preview as deployment `dep-dc2q3s15vhsc738doj50`; the deployment commit matches the source checkpoint.
- Render build: **905 tests passed, 0 failed**. The new atomic rate-limit rollback source-contract test passed. All seven Site Studio theme-isolation release checks passed, and Vite production build completed in 4.04 seconds.
- The Preview service remains the static app only. The pgTAP SQL suite and Deno Edge Function tests have not run; no migration, Supabase function, secret, cron schedule, or public intake was activated.

 
### Expanded backend regression coverage — 24 November 2026
- Added five more Render source-contract tests for exact-origin/method handling, Turnstile verification, visitor payload/path validation, published-site/version derivation, and status/retention transitions.
- Added 11 pgTAP catalog/ACL assertions for direct write denial and no public report tables. pgTAP remains unexecuted because it is not installed in Testing001 and no local Supabase CLI runtime is available.
- Testing001 was rechecked read-only: no Problem Reports tables, cleanup job, or Edge Function exists; no development branches exist. No database write was made.
- Conservative implementation defaults are encoded in source; they are not approval to activate reporting. See the backend preparation document for the exact migration/test gates.


### Testing001 preflight — 24 November 2026
A SELECT-only preflight was added and run against Testing001: **14/14 dependency and collision checks passed**. It confirms the required Site Studio tables/columns, private schema, owner helpers, pg_cron and pgcrypto are present, pgTAP is available but not installed, and no report tables/RPCs/cleanup job already exist. No writes were made. The Render source-contract suite has 14 Problem Reports checks; the newest read-only-preflight assertion awaits its build.


## Latest verified checkpoint — 24 November 2026

- Verified code checkpoint: `01d9806bb7cbee4a1fc01faa75f1e8fd285364f5`.
- Render Preview deployment: `dep-dc2reihl8j1s73ct5sjg`, status **LIVE** after final verification, exact commit match.
- Render test/build result: **912 passed, 0 failed**; all seven Site Studio theme-isolation release checks passed; Vite build completed in **3.39s**.
- Problem Reports source-contract suite: **15 checks passed**, including the new SELECT-only preflight contract.
- Testing001 read-only preflight: **14/14 checks passed**.
- No dedicated Deno runtime test file has been executed; the Edge Function source has not been deployed. The pgTAP suite has not been executed.
- No report migration, SQL write, pgTAP extension install, cron schedule, Edge Function deployment, secret, visitor form, inbox persistence, owner account, Production, or `main` change occurred.

**Next hard technical gate:** a real repository worktree with Supabase CLI, local Supabase/Postgres and Deno. Generate the migration with `supabase migration new website_problem_reports`, copy the reviewed proposal, execute local migration + pgTAP + Deno tests, and review all results. Only then request explicit approval to apply to Testing001. Keep public intake disabled until all acceptance and configuration gates are satisfied.

 
### Final source hardening — 24 November 2026
Audit events now cascade on published-version deletion as well as project deletion. They retain only identifiers, event type, status transition, actor, and timestamps—not report content, contact email, or visitor identifiers. Added pgTAP and Node source checks. The read-only preflight now checks `site_versions.project_id` and again passed 14/14. Latest Render build: 912 passed, 0 failed; pgTAP and Deno runtime tests remain unexecuted.
