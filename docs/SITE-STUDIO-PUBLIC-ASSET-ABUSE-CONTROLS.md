# Site Studio public asset abuse-control decision

**Date:** 27 November 2026  
**Branch:** `feature/payment-mechanism-preview-20261127`  
**Status:** proposal-only; no limiter SQL applied, Edge Function integration/deployment, secret, gateway, or deployment change made.

## Decision

Do not enable `site-public-asset` for customer traffic yet. The handler currently validates project entitlement, current publication/version membership, object metadata, a 3 MiB maximum, MIME type, and response headers. It has no request limiter, byte/egress budget, or abuse alerting.

Do not trust an arbitrary `X-Forwarded-For` value or fall back to it as an identity. The Supabase documentation demonstrates reading `X-Forwarded-For` in a Postgres pre-request example, but the reviewed public documentation does not define a complete hosted Edge Function trust contract covering spoofed/duplicate headers, all ingress domains, and bypass paths. A recent Supabase community discussion explicitly leaves parts of that guarantee open. Cloudflare's `CF-Connecting-IP` documentation describes the header at Cloudflare-to-origin, but that alone does not prove the full managed Supabase gateway contract for every route.

Therefore:
- No IP-derived limiter should be added until Supabase confirms the exact trusted header and ingress guarantee for this project's hosted Edge Functions, or a controlled ingress is introduced that strips/overwrites a dedicated client-IP header.
- Never use `unknown`, a caller-supplied forwarding value, or a public URL as an IP identity/pepper fallback. Missing or malformed trusted identity must fail closed for an IP-based control.
- Do not copy the existing registration endpoint's rightmost-XFF fallback into this public image proxy. That implementation is a separate legacy contract and is not evidence that this proxy can safely trust the same header.

## Required abuse-control layers

1. **Shared atomic request budget:** service-role-only database RPC with private counters, scoped both per project and globally. It must be atomic across Edge Function instances; process-local memory counters are not acceptable. Define initial thresholds from expected traffic and hosting capacity before implementation.
2. **Shared atomic byte budget:** use Storage `.info()` only as a preflight check, then reserve the full configured 3 MiB per-object maximum before downloading. Enforce per-project and global byte ceilings; reject requests when a reservation cannot be obtained. Do not use mutable metadata size as the reservation amount; do not stream first and account later.
3. **Per-source throttling:** add only after the source identity contract is verified. Hash a canonical address with a dedicated server secret, rotate/retain hashes briefly, and never log raw addresses.
4. **Bounded work:** validate the request, confirm public entitlement, reserve the request budget, then perform project/publication/version and Storage checks; one metadata preflight; one bounded download; strict 3 MiB cap; no redirects, ranges, or non-image content; bounded timeouts and concurrency.
5. **Failure policy:** limiter/backend unavailable means 503 and no Storage download. Exhausted quota means 429. Invalid entitlement or asset remains a generic 404. Do not fail open.
6. **Monitoring:** aggregate request counts, 429/503 rates, bytes served, per-project hot spots, global budget use, Storage failures, and latency. Alert before budget exhaustion. Do not log raw IPs, signed URLs, or customer content.
7. **Lifecycle:** bounded cleanup/retention for limiter rows, with a tested concurrency-safe worker. Keep the public proxy no-store until an entitlement-aware caching design is explicitly reviewed.

## Why the database budget is only a first layer

A per-project limit reduces hot-site abuse; a global budget bounds aggregate spend and protects the Storage origin. Neither proves the caller's identity or prevents a distributed attacker from consuming shared capacity. The global budget therefore needs operational alerts and an approved upstream gateway/WAF plan if the traffic profile requires stronger protection.

The current public asset function is called directly at the Supabase Functions endpoint. No repository evidence reviewed in this checkpoint proves that the Vercel/Render app sits in front of that endpoint as a reverse proxy. App-host WAF settings therefore must not be assumed to protect direct Supabase function requests.

## Validation gates

- Obtain written confirmation from Supabase for the hosted client-IP header contract, including standard/custom domains and duplicate/missing/malformed values; otherwise keep IP throttling out and the proxy disabled.
- Design and review the private request/byte counter schema, service-role-only RPC grants, bounded retention, and failure behavior.
- Add disposable PostgreSQL concurrent-counter tests and Edge Function tests proving the request limiter runs after entitlement but before subsequent project/Storage lookups, and bytes are reserved before download.
- Load-test bounded concurrency, hot-project and distributed traffic; verify alerts and quota recovery.
- Validate the private-bucket transition and both owner-preview/public-render paths on disposable Supabase, then Preview.
- Obtain separate approval before any Testing001 SQL, Edge deployment, flag, bucket, or gateway change. Production remains out of scope.

## Source review performed

- `supabase/functions/site-public-asset/index.ts`: no rate limiting, byte budget, or alerting exists; entitlement and publication checks precede Storage metadata/download.
- `supabase/config.toml`: function has `verify_jwt = false` for browser image requests. The handler itself must provide all public authorization.
- `src/site-studio/site-asset-urls.js` and `src/site-studio/SiteStudioPublicApp.jsx`: private-delivery mode is feature-flagged; compatibility mode still uses public Storage URLs.
- `supabase/validation/site_studio_private_asset_delivery_proposal.sql`: private-bucket proposal is inert and must not be applied until both frontend paths and the proxy are validated.
- Existing registration rate-limit SQL is a reference for private atomic counters only; its IP extraction behavior is not adopted by this design.

## Explicitly not done

No SQL was applied, no Edge Function deployed, no secret/flag changed, no bucket/policy changed, no gateway/WAF configured, no Preview or Production deployment performed, and no customer data or payment state changed.

## Shared counter proposal checkpoint — 27 November 2026

A proposal-only implementation shape now exists at `supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql`.

- Private table stores fixed 60-second windows with per-project and global request counts and reserved bytes. It stores no IP addresses or customer content.
- Three service-role-only public RPC wrappers reserve request budget, reserve the configured full 3 MiB per-object byte maximum, and prune old windows in bounded batches. Direct table access is revoked and RLS is enabled.
- Both reservation functions lock the global row before the project row, then check both limits and update both rows in one transaction. This gives a strict global ceiling and consistent lock order but serializes all requests on one global row; benchmark contention before any activation.
- Request reservation must happen only after `site_project_has_public_entitlement` succeeds, but before subsequent project/publication/version and Storage work. This prevents arbitrary, non-existent project IDs from consuming global request budget or creating project counter rows.
- After Storage `.info(assetPath)` rejects missing/invalid/oversized objects, reserve the full 3 MiB `MAX_ASSET_BYTES` before `.download(assetPath)`. Quota denial => 429; RPC/backend failure => 503; never download after a failed reservation. This is conditional on proving the hard 3 MiB cap applies to every writer, including privileged/service-role paths.
- 48-hour retention is proposed; cleanup RPC is not scheduled. Thresholds are not approved and must be supplied as server-side constants. No client-IP limiter is included.
- Static contract assertions were added but not run. This proposal is not validated SQL and has not been applied.

**Remaining blockers:** inspect SQL against disposable PostgreSQL; true multi-session concurrency and fixed-window-boundary tests; verify service-role RPC invocation via the intended Supabase client; test failure/rollback behavior; benchmark global lock throughput; implement and test Edge integration; define approved limits/alerts and scheduler; complete private bucket + owner/public path validation. No Testing001/Production approval is implied.

## Fixed-window and repository verification caveat — 27 November 2026

The proposal uses fixed 60-second windows, not rolling windows. A burst spanning two adjacent windows can approach twice the configured per-window threshold. This is an explicit design limitation: choose conservative limits that account for that, or replace the design with a tested sliding-window algorithm before activation.

## Disposable SQL runtime test added — 27 November 2026

- Added `tests/site-studio/public-asset-budget-pglite.test.ts` to execute the proposal against an isolated in-memory PGlite database.
- The test covers per-project and global request ceilings, per-project and global byte ceilings, invalid input rejection, service-role-only EXECUTE grants, and bounded 48-hour pruning.
- Added `test:asset-budget-runtime` and included the test in `test:billing-sql-runtime`.
- This is a single-database functional test source, **not** a true multi-session PostgreSQL concurrency test. PGlite test execution has not been run in this session; no pass is claimed.
- The SQL remains proposal-only. Edge Function integration is still absent. Fixed-window boundary behavior, global-lock throughput, rollback under concurrent sessions, and service-role RPC behavior in hosted Supabase remain unverified.
- Repository work is source-only. No SQL applied, Edge deployment, bucket/policy change, secret/flag change, payment/order action, Preview/Production deployment, merge, or Production access occurred.

## Security-ordering correction — 27 November 2026

- Review found that reserving global request budget before entitlement allowed arbitrary, non-existent project UUIDs to consume the shared global ceiling and create per-project counter rows.
- Corrected the proposal contract: validate request shape, call `site_project_has_public_entitlement`, then reserve the shared request budget, then perform the remaining project/publication/version and Storage work. Non-entitled IDs do not consume budget rows.
- Added source-contract assertions to guard the corrected ordering.
- This does not eliminate all abuse risk: entitlement checks themselves remain exposed to unauthenticated browser requests, and a caller who knows eligible public project IDs can still consume their budgets. A trusted ingress/WAF or verified client-source control remains a separate consideration.
- The correction is source-only and untested. No Edge handler integration, SQL application, deployment, merge, bucket/policy, secret/flag, payment, or Production change occurred.


## Public asset budget validation gate — 27 November 2026 (latest recheck)

- Rechecked the live branch comparison against `integration/main-plus-bravo-20261127`: **209 commits ahead, 0 behind**. Latest observed source checkpoint remains `e893ce7c5c3d92401facfc95281d62cd6699ae70`; PR #314 remains the active unmerged review path.
- Re-read the current PGlite test, SQL proposal, public asset Edge Function, and abuse-control decision. The Edge Function still has no request-budget or byte-budget RPC calls. Its current order is entitlement → project/publication/version/asset membership → Storage metadata → download.
- The intended future insertion points remain: request reservation immediately after successful public entitlement and before subsequent project/publication/version/Storage lookups; byte reservation after verified `.info()` metadata and before `.download()`. Quota exhaustion must stop with 429; RPC/backend failure must stop with 503.
- Runtime validation is still blocked. The repository test script is ready, but the available Vercel sandbox execution route creates a billable sandbox. No sandbox was created and no cost was incurred. No test pass is claimed.
- PGlite single-instance coverage does not replace true multi-session PostgreSQL tests. Before Edge integration, still require real concurrency/atomicity tests, fixed-window boundary tests, global-lock throughput measurements, rollback/failure behavior, and a reviewed threshold/alerting policy.
- **No code execution, SQL application, Edge Function modification/deployment, database or Storage change, secret/flag change, Preview/Production deployment, merge, payment/order action, or Production access occurred.** Trial activation and paid checkout remain disabled.


## Lock-wait window-boundary correction — 27 November 2026

- Both request and byte reservation RPCs now re-check the current 60-second window after acquiring the global and project row locks.
- If a lock wait crosses the boundary, the RPC raises `site_public_asset_budget_window_elapsed_retry`. The transaction rolls back the reservation and any counter-row inserts rather than charging a stale window.
- The PGlite test inspects both installed function definitions for this guard; the static Edge contract test also requires exactly two guards.
- This source-level guard is not a substitute for a deterministic boundary/concurrency test on disposable PostgreSQL. Runtime execution remains pending.
- Edge Function integration must map this retryable budget-RPC error to a fail-closed response (503) and must not continue to Storage.


## RPC privilege-hardening assertions added — 27 November 2026

- Extended the isolated PGlite test source to inspect all three budget RPCs through pg_proc: each must be SECURITY DEFINER and pin search_path to pg_catalog, private.
- The fixture also asserts the counter table keeps RLS enabled and that anon, authenticated, and service_role cannot directly read/write the private counter table; service_role must interact through the narrowly granted RPCs.
- Test source commit: 8319736169daae33a8bf504832922e992f2a31eb.
- **Not executed.** These assertions are now part of the PGlite test but are not evidence that the test passes against PGlite or hosted PostgreSQL. Runtime validation, true concurrent-session tests, and Edge integration remain blocked.
- No SQL applied, Edge Function changed/deployed, Storage/database/secret/flag changed, payment/order action, deployment, merge, or Production access occurred.


## Storage metadata/download race — unresolved byte-accounting condition — 27 November 2026

- The proposed Edge sequence reads Storage `.info()` metadata, reserves `assetInfo.size`, then calls `.download()` and compares the returned object size afterwards.
- If the object can be replaced between metadata lookup and download, the post-download size comparison can reject the response but cannot undo bytes already fetched. The reserved byte count could therefore understate actual proxy egress for that request.
- Before Edge integration, establish and test an immutable-object/versioned-key guarantee across the info/download interval, or use a supported conditional/version-pinned download mechanism. If neither can be guaranteed, reserve the full configured per-object maximum (currently 3 MiB) before download and account for the conservative over-reservation in thresholds. Do not assume the upload size cap alone closes this race without verifying overwrite permissions and object lifecycle.
- Add a regression test for the chosen guarantee/accounting rule. Do not refund reservations after uncertain downloads.
- This is a design finding only; no Edge code, SQL, Storage policy, bucket, database, deployment, payment or production state was changed.


## Release sequencing guard — 27 November 2026

- Re-audit confirmed `supabase/functions/site-public-asset/index.ts` currently calls the public-entitlement RPC but does not call either `reserve_site_public_asset_request_budget` or `reserve_site_public_asset_bytes` before Storage access.
- Therefore, applying the abuse-budget SQL by itself does not meter the current handler; enabling public entitlement while this handler remains unchanged could permit unmetered proxy downloads.
- Added a prominent release-gate comment to the SQL proposal and a static contract test that requires the warning and verifies the handler remains unintegrated. This is a sequencing guard, not runtime proof or a substitute for Edge tests.
- Do not apply the budget SQL or enable the entitlement/public asset delivery path until both reservation RPCs are integrated in the required order, failures stop before Storage, and runtime tests pass.
- No Edge source, SQL deployment, database, Storage, payment, deployment, merge, or Production state was changed.


## Conservative byte reservation decision — 27 November 2026

- The private Storage proposal does not establish immutable object keys or a version-pinned `.info()`/`.download()` pair. It preserves existing upload/delete policies, and repository evidence does not prove that privileged upload paths cannot replace an object between those calls.
- Do not reserve `assetInfo.size` as the final byte-budget amount. Preferred candidate: keep `.info()` as a preflight rejection for missing/invalid/oversized objects, then reserve the full 3 MiB `MAX_ASSET_BYTES` for every request before `.download()`. This intentionally over-counts small assets but avoids trusting mutable metadata for the reservation.
- This approach is safe only if the Storage bucket's hard 3 MiB cap is confirmed to apply to every write path, including service-role/admin uploads, and legacy oversized objects are excluded. Verify the deployed Storage behavior and all upload code paths before relying on it. If the cap can be bypassed, the proxy remains disabled until immutable/version-pinned delivery or another hard bound is established.
- Add an Edge regression test that asserts the byte RPC receives the fixed maximum, and that `.download()` is unreachable after quota denial, RPC error, timeout, or stale-window retry. No Edge integration has been made.
- The SQL proposal's integration contract now records the conservative reservation candidate. No SQL, Storage, Edge, database, deployment, payment, or production state was changed.


## Upload-path inventory and hard-cap caveat — 27 November 2026

- Re-read the current branch's Site Studio upload path: SiteStudioWorkspace.jsx generates an opaque random ast_ key and calls Storage .upload(..., { upsert: false }). The account-deletion helper only removes Site Studio objects; it does not upload them. The current public asset Edge handler only calls .info() and .download().
- This supports insert-only application behavior but does not establish immutable objects: an owner with the existing delete policy can delete and recreate the same path, and a privileged Storage writer could have different behavior. Do not use metadata size as the reservation amount.
- The repository's initial bucket migration set site-studio-assets to 5 MiB. The inert private-storage proposal changes the bucket cap to 3 MiB; supabase/config.toml also declares a 3 MiB global local-stack limit, but that file is not proof of the live hosted project's effective limit or privileged-writer enforcement.
- Added a static contract test covering the known application upload path (upsert:false), the deletion helper's lack of upload calls, the original 5 MiB bucket migration, and the proposed 3 MiB cap. This inventories known source paths; it is not a hosted Storage behavior test and does not prove there are no external writers.
- Before relying on full-3-MiB reservations, verify the effective hosted bucket cap and behavior for all upload paths on disposable infrastructure. If any writer can exceed 3 MiB, keep public delivery disabled until a hard bound/versioned read is established.


## Budget-denial accounting regression coverage — 27 November 2026

- Extended the isolated PGlite test source to inspect persisted counters after project-level and global request-budget denials, and after project-level and global byte-budget denials.
- The assertions require a denied request/byte reservation to leave both global and project counters unchanged; this protects against partial accounting if a future SQL edit updates one scope before discovering the other scope is exhausted.
- The test remains unexecuted in this environment. No SQL runtime pass, PostgreSQL concurrency result, or hosted Storage cap verification is claimed.
- Source-only checkpoint. No Edge Function integration, SQL application, database/Storage change, deployment, merge, payment activation, or Production access occurred.

## Latest source checkpoint — 27 November 2026

- Added PGlite regression assertions that project/global request denials and project/global byte denials do not partially increment either shared counter.
- Cleaned up the static asset contract test to reuse the existing Supabase config fixture rather than loading the same file twice.
- These tests remain unexecuted. No runtime pass is claimed; the source assertions do not prove PostgreSQL multi-session concurrency or hosted Storage limits.
- Current branch remains `feature/payment-mechanism-preview-20261127`; PR #314 remains open as Draft against `integration/main-plus-bravo-20261127`.
- No Edge Function integration, SQL application, database/Storage change, deployment, merge, payment activation, or Production access occurred.

## Counter-table privilege and maximum reservation coverage — 27 November 2026

- Extended the PGlite runtime-test source to verify the exact 3 MiB reservation is accepted while a reservation above 3 MiB is rejected.
- Expanded direct-table privilege checks to cover SELECT, INSERT, UPDATE, and DELETE for anon, authenticated, and service_role. The intended access path remains the narrow SECURITY DEFINER RPCs only.
- Added a static contract test requiring this complete privilege matrix and exact-maximum coverage to remain in the runtime test.
- These tests are still source-only and unexecuted. Do not treat the assertions as a passing PGlite/PostgreSQL result or proof of hosted Supabase behavior.
- No Edge Function integration, SQL application, database/Storage mutation, deployment, merge, payment activation, or Production access occurred.

## Documentation consistency correction — conservative byte accounting — 27 November 2026

- Corrected older release instructions that still described reserving `assetInfo.size` or reserving requests before entitlement. Those statements contradicted the later security review.
- Authoritative Edge sequence is now consistently documented: public entitlement check → request-budget reservation → remaining project/publication/version/asset checks → Storage `.info()` preflight → full 3 MiB `MAX_ASSET_BYTES` reservation → `.download()`.
- Full-maximum reservation is conditional: prove the hosted hard 3 MiB cap applies to every upload path, including privileged/service-role writers, and exclude legacy oversized objects. If that proof is unavailable, keep delivery disabled.
- Updated the SQL function comment to describe full-maximum reservation rather than metadata-sized reservation.
- Source/docs only; tests remain unexecuted. No Edge integration, SQL application, database/Storage change, deployment, merge, payment activation, or Production access.
## Zero-cost validation path and hard stop — 27 November 2026

- Budget constraint: ₹0. Do not create a paid sandbox, Supabase branch/project, paid database, paid runner, or enable billing/spend. Do not use GitHub Actions for this work.
- PGlite: run the existing `test:asset-budget-runtime` script in a local/free development environment. GitHub documents a personal-account Codespaces allowance (120 core-hours and 15 GB-month on Free); 2-core use is 60 hours. Stop/delete the Codespace after the test. GitHub says usage is blocked after the included quota when no payment method is configured; do not add a payment method or set a spend limit. Confirm the account's remaining included quota before starting.
- Real PostgreSQL concurrency/rollback: use a local PostgreSQL instance on the user's existing device or an already-available free local runtime. Use multiple independent database connections and test project/global contention, denied reservations, transaction rollback, lock-wait window rollover, and bounded cleanup. PGlite alone is not a substitute for this test.
- Hosted Storage cap: inspect the actual Bring My Web project's existing hosted bucket configuration read-only. Do not upload, replace, or delete objects for verification until the correct project and safe disposable test path are confirmed. The connected Supabase account currently exposes Company-001/Testing001 projects, not a clearly identified Bring My Web project; do not repurpose Testing001 or any Company-001 project for this test.
- Free Supabase plan currently advertises 1 GB Storage, 5 GB egress, and 500,000 Edge Function invocations, but those quotas do not prove this project's bucket-level 3 MiB file cap or eliminate all usage risk. A new project is not needed and must not be created for this task.
- A free hosted PostgreSQL provider is not required: prefer local PostgreSQL. If no local multi-session PostgreSQL is available, mark concurrency/rollback as unverified rather than treating a different embedded database as equivalent.
- No security-gate bypass: do not integrate or enable the Edge limiter until PGlite passes, true PostgreSQL multi-session tests pass, and the actual hosted Storage hard cap is proven for every writer (including privileged/service-role writers). If any gate cannot be proven at ₹0, leave public delivery disabled and report the blocker.
- This plan is documentation only. No runtime test was executed, no database or bucket was changed, and no deployment/merge/payment action occurred.

## Execution availability correction — 27 November 2026

- The available GitHub connection exposes repository read/write operations but no Codespaces create/open/terminal execution action. No Codespace has been created. The connected account's remaining included Codespaces quota is not visible here, so this assistant cannot guarantee a Codespaces session would stay within ₹0.
- GitHub's official current docs confirm personal Free accounts include 120 core-hours and 15 GB-month; a 2-core machine consumes 2 core-hours per active hour. When included quota is exhausted and no payment method is configured, additional use is blocked. This is a possible user-operated route only after the account owner checks remaining quota; it is not an execution result.
- The connected Supabase project inventory contains Company001/Testing001 projects but no project clearly identified as Bring My Web. No bucket settings were inspected or changed. Do not use an unrelated project.
- No local PostgreSQL service or Deno runtime is attached to this assistant's execution container. Therefore PGlite and true multi-session PostgreSQL tests remain unexecuted. Do not claim otherwise.
- There is no safe "bypass" for these validation gates. Until an existing no-cost runtime and the actual hosted project are available for verification, keep the limiter proposal inert and public asset delivery fail-closed.


## Hard fail-closed source guard — 27 November 2026

- Source review found a release-safety mismatch: the abuse-control documentation said public delivery must remain disabled, but the Edge handler could still proceed to Storage download if the entitlement RPC returned true. The handler did not call either proposed budget reservation RPC.
- Added an unconditional `503 asset_delivery_not_released` guard after request-reference validation and before Supabase client creation or any Storage access. This keeps the endpoint unavailable in source until request and byte reservations are integrated, runtime-tested, and the hosted hard 3 MiB cap is verified for every writer.
- Added a Node contract assertion requiring the guard to precede both Supabase client creation and Storage access.
- This is a source-only fail-closed change. The Node contract test has **not** been executed in this environment; PGlite and real PostgreSQL tests remain unexecuted, and hosted Storage cap verification remains blocked.
- The later limiter integration must deliberately replace/remove this guard only after all release gates pass. Do not remove it by itself.
- No deployment, merge, SQL application, database/Storage mutation, secret/flag change, payment/order action, or Production access occurred. Strict ₹0 spending maintained.


## Vercel read-only status check — 27 November 2026

- Read-only GitHub commit status for the documentation checkpoint reports both `Vercel – bringmyweb-preview` and `Vercel – bringmyweb` as `failure`; their target URLs lead to a Vercel team-invitation page, not build logs.
- Read-only Vercel inspection found the newest deployment record for this branch at source commit `1f4899dee1f63f2687b3fee88c4d1de7693d1488` in state `BLOCKED`, with Vercel's `team-configuration` troubleshooting link. The deployment event query returned no build events. This is not a successful Preview and does not establish that the source compiles.
- No deployment was manually triggered by this review. Git-connected Vercel status/deployment records appeared automatically after source commits; this review did not change Vercel settings or retry a build. Billing impact cannot be inferred from the blocked status alone.
- Do not attempt a deployment, change team membership, switch Vercel accounts, or alter project settings as part of this ₹0 source-only checkpoint. The account owner should resolve team access and confirm the plan/billing state before any future deployment.
