# Site Studio public entitlement and expiry design

**Last reviewed:** 27 November 2026  
**Active branch:** `feature/payment-mechanism-preview-20261127`  
**Status:** source proposals and tests only; entitlement/private-storage SQL has not been applied by this work. The expiry lifecycle migration already present in Testing001 is a separate, existing scheduled process. PR #314 remains draft and unmerged.

## Objective

Make the 24-hour trial and paid publishing periods enforceable at the public delivery boundary, not merely visible in the dashboard. Expiry must stop public access while preserving the customer's editable website and submitted content.

## Source proposal added

- SQL: `supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql`
- Node source contract: `tests/site-studio/public-entitlement-enforcement-contract.test.js`

The SQL is intentionally stored under `validation/`, not `migrations/`. It is not deployed or applied.

## Canonical entitlement policy

A single predicate, `public.site_project_has_public_entitlement(project_id)`, is proposed for public read policies, the published-site RPC, and public submission write guards.

| Billing state | Public access while enforcement is enabled |
|---|---|
| `trialing` | Only while `trial_ends_at > now()` |
| `active` | Only while `billing_period_end > now()` |
| `grace` | Only while `grace_ends_at > now()` |
| `legacy_review` | Preserved for now pending explicit grandfathering decision |
| `paused`, `cancelled`, unknown | Denied |
| No billing row | Denied |

The proposed private singleton rollout flag defaults to `false`. While disabled, the predicate preserves current public behavior. Enabling it is a separate, explicit activation decision after reconciliation and all access paths are ready. Do not silently change the legacy branch: current published legacy-review customers must not lose access before a grandfathering policy is approved.

## Paths covered by the SQL proposal

1. Anonymous and authenticated-visitor direct RLS reads of projects, publications and versions.
2. Public `get_published_site(slug)` RPC.
3. Public privacy snapshots attached to the currently published version.
4. Legacy enquiry inserts via a database BEFORE INSERT guard.
5. Unified form submission inserts via the same database guard.
6. Bounded expiry worker:
   - batches 1–500 rows;
   - uses `LIMIT ... FOR UPDATE SKIP LOCKED` to avoid overlapping workers;
  - treats missing active-period or grace deadlines as invalid and unpublishes those sites (the public predicate already denies them);
   - pauses expired trial/paid/grace rows;
   - clears the public publication pointer and changes project status to draft;
   - handles already-paused and eligible cancelled rows idempotently;
   - never deletes drafts, versions, images, enquiries or form submissions.

The canonical expiry worker is defined by migration `20261126105145_site_studio_entitlement_expiry_idempotency.sql`; the 27 November read-only rollout refresh records the existing lifecycle jobs as active in Testing001. The public-entitlement proposal must not redefine that worker or alter its integer return contract. Operational monitoring and real concurrency validation remain release gates.

## Critical remaining blocker: public image assets

The current `site-studio-assets` bucket is public. Public URLs bypass database RLS, so the SQL predicate cannot protect images. The frontend resolver retains `getPublicUrl()` as the compatibility path while `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY` is off; when enabled, public pages use the `site-public-asset` proxy and owner previews use authenticated signed URLs. Both paths still require end-to-end validation before the bucket can become private.

Before enabling the entitlement flag:
- migrate the bucket to private in a separately reviewed step;
- preserve owner uploads/deletes and add authenticated owner read access for editor previews;
- update the editor to request short-lived signed URLs for its own assets;
- add a server-side public asset proxy that verifies the site's active publication, canonical entitlement predicate, and that the requested asset ID is referenced by the currently published document on every request;
- serve each requested image through a no-store Edge Function proxy that re-checks entitlement and the current published document before downloading the private object;
- update public renderer loading to resolve asset URLs asynchronously and handle unavailable/expired URLs gracefully;
- ensure public responses and signed URL issuance are not cached beyond the entitlement check.

Do not flip the bucket to private until both editor and public rendering paths have been migrated and tested. Existing public URLs would otherwise break.

## Activation gates

1. Finish read-only project/owner/legacy reconciliation and obtain explicit grandfathering approval.
2. Implement private-bucket asset delivery and migrate both editor and public renderer.
3. Review direct RLS, RPC, both form submission paths, asset proxy, caching and slug behavior together.
4. Add disposable PostgreSQL/pgTAP tests for trial expiry, paid expiry, grace expiry, legacy preservation, missing billing rows, cross-site trial claims, concurrent expiry batches, and content preservation.
5. Validate the SQL proposal and all preceding migrations on a disposable local Supabase/Postgres stack.
6. Add an expiry scheduler with bounded retries, run logs, alerting and a manual safe re-run path.
7. Verify the complete system on Preview using disposable test records.
8. Only then request explicit approval for Testing001. Production remains out of scope.

## Explicitly not done

- No SQL was applied.
- No Supabase Edge Function was deployed.
- No public enforcement flag was enabled.
- No storage bucket setting was changed.
- No expiry job was scheduled.
- No customer content, website, submission, asset or billing row was modified.
- Checkout remains disabled; no payment was initiated.


## Private asset delivery source implementation — 25 November 2026

Added:
- `supabase/functions/site-public-asset/index.ts`: public GET image proxy (JWT verification disabled because `<img>` requests cannot send authorization headers); checks the canonical entitlement RPC, active publication/version and that the requested `ast_...` ID is referenced by the current published document; streams only the requested image with a 3 MiB cap, MIME allowlist and `Cache-Control: no-store`.
- `supabase/functions/_shared/site-public-assets.ts` and Deno runtime tests for normal and imported `treeJson` references.
- `supabase/validation/site_studio_private_asset_delivery_proposal.sql`: private-bucket setting and authenticated owner SELECT policy; no anonymous object read policy.
- `src/site-studio/site-asset-urls.js`: async public and owner URL resolvers. Both public render paths use the proxy URL when `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`; editor previews/uploads use authenticated owner-signed URLs when the flag is enabled.

The feature flag remains unset/false. The bucket remains public. The asset proxy Edge Function is not deployed, the entitlement SQL RPC is not deployed, and private storage SQL is not applied. Do not enable the frontend flag or apply the private-bucket proposal until the SQL gate, Edge Function and owner SELECT policy have been validated together on disposable Supabase/Postgres and Preview.


## Finalized source-only public asset path — 25 November 2026

Public delivery now uses `site-public-asset`, not a public signed URL. The handler has `verify_jwt = false` only because browser image requests cannot attach an Authorization header; every GET is independently authorized by the service-side entitlement RPC, active project/publication/version checks, and membership of the opaque asset ID in the current published document. It streams the private object with a 3 MiB cap, image MIME allowlist, `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: cross-origin`, and `Cache-Control: private, no-store`. The private-bucket proposal also requires the owner account to be active before editor asset reads. The feature flag remains off and the function/bucket proposal remain undeployed/unapplied.


## Expiry/payment concurrency follow-up — 25 November 2026

A final source review found that selecting an expired trial row and later updating it could race a successful payment/renewal. The expiry worker now rechecks the billing status and the relevant current expiry timestamp inside the UPDATE predicate after row-lock wait; publication unpublish/project draft changes are driven only by rows actually updated (plus missing billing rows that are still missing at recheck). This prevents a stale candidate from unpublishing a site after a successful payment changes it to active with a future period end. Static source contracts cover this ordering; transaction behavior still requires disposable PostgreSQL concurrency tests.


## Disposable pgTAP contract added — 25 November 2026

Added `supabase/tests/site_studio_public_entitlement_enforcement.test.sql` for an isolated local Supabase/Postgres run after applying the proposal. It checks the OFF-by-default rollout setting, RLS/policy predicate wiring, SECURITY DEFINER/empty-search-path contracts, trigger presence, and service-role-only expiry function privileges. It has **not** been executed; no disposable PostgreSQL environment is currently available.


## Public asset proxy abuse/cost gate — 25 November 2026

Because the public image proxy is intentionally callable without a visitor JWT, add an abuse/rate-control layer and basic request/egress monitoring before activation. The handler already validates UUID/opaque asset references, current publication, entitlement, current-document references, allowed MIME types and a 3 MiB maximum, and uses no-store responses; these controls do not replace rate limiting. Do not deploy the public proxy for customer traffic until this operational control is decided and tested.


## Asset proxy size-preflight hardening — 25 November 2026

- The public proxy now calls Supabase Storage info(path) and rejects missing, invalid, zero-byte or over-3-MiB metadata before downloading object bytes. It then verifies the downloaded Blob size still matches the preflight metadata and remains within the same limit.
- The private-bucket proposal now has a fail-safe preflight: it aborts if any existing bucket object has missing/invalid size metadata or exceeds 3 MiB, and sets the bucket's future upload limit to 3 MiB when making it private. No customer asset is deleted or rewritten.
- This closes the earlier issue where the 5 MiB check ran only after the full object had already been downloaded. It does not replace rate limiting or request/egress monitoring.
- Source-only changes. The bucket remains public, the proxy remains undeployed, the feature flag remains off, and no SQL was applied. Disposable PostgreSQL/Supabase validation is still unavailable in the current execution environment (no Docker/Podman/PostgreSQL/Supabase CLI binaries).


## Public asset pre-download guard — Preview verified 25 November 2026

- Source commit: e057720c3cb8e97f47a46d095d187ff30f534e95.
- Render Preview deployment: dep-dc381tgjo6nc73ecvulg — LIVE. The release pipeline completed the Node Site Studio suite, 6 Deno runtime tests, Deno type-check for the relevant Edge Functions, Vite production build and Render route preparation.
- The public image proxy checks Storage info(path) metadata before download, rejects unknown/invalid/zero/over-3-MiB objects, and confirms the downloaded Blob size matches the metadata. The private-storage proposal sets a 3 MiB upload limit and blocks if any existing object has missing/invalid or oversized size metadata.
- Rate limiting and request/egress monitoring remain required before exposing the unauthenticated public proxy to customer traffic.
- All database/storage changes remain proposals only. No SQL was applied; no Edge Function deployed; the bucket remains public; the entitlement flag remains off; checkout remains disabled; Testing001 and Production remain untouched.
- Disposable PostgreSQL/pgTAP validation remains blocked because no local PostgreSQL, Docker, Podman or Supabase CLI runtime is available in this execution environment.


## Private-delivery upload-limit alignment — 25 November 2026

- The editor now enforces the same 3 MiB image ceiling as the private asset proxy and proposed private bucket when `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`.
- Existing public-bucket mode retains its current 5 MiB upload limit, avoiding an unannounced restriction before the private-delivery rollout.
- Added a source contract to prevent the two modes' upload limits from drifting.
- Source-only Preview change. Private delivery remains off; no SQL, bucket setting, Edge Function deployment, Testing001 or Production change.


## Conditional upload cap Preview verification — 25 November 2026

- The first build exposed one stale test assertion expecting the previous hard-coded 5 MiB expression; that assertion was updated to verify the conditional limit. No application runtime failure was involved.
- Corrected checkpoint `832818a749b5819f3da448c5e11a769f7e829d0d` is LIVE on Render Preview as `dep-dc385q5g1s2s73e9bksg`.
- Build evidence: **995 Node tests passed, 0 failed**; Deno runtime suite **6 passed, 0 failed**; Deno type-check command ran for all three billing Edge Functions and the public asset proxy; Vite build and Render static route preparation succeeded.
- Upload validation is 5 MiB in the existing public-bucket compatibility mode and 3 MiB when private asset delivery is enabled, matching the proxy and private-bucket proposal.
- This remains Preview/source validation only. The private-delivery flag is off, the bucket remains public, no SQL was applied, no Edge Function deployed, checkout remains disabled, and Testing001/Production remain untouched.


## Missing paid/grace deadline fail-closed correction — 25 November 2026

Static review found that the public entitlement predicate denied active or grace records with a missing deadline, but the cleanup worker selected only non-null deadlines that had elapsed. Those malformed rows could remain marked published indefinitely even though public reads were denied. The proposal now selects active rows with a NULL or elapsed billing period end and grace rows with a NULL or elapsed grace end, then rechecks the same condition in the UPDATE after row-lock waits. The source-contract test requires both NULL cases. This remains a proposal/static test; no SQL execution or database change occurred.


## Synthetic PostgreSQL validation — selected-site trial and public expiry (25 November 2026)

- Added `tests/site-studio/entitlement-pglite.test.ts` and wired it into `test:billing-sql-runtime`. The test executes the account-keyed trial claim, first-publication integration, public entitlement/RLS/resolver, submission guards and bounded expiry worker SQL proposals against a fresh in-memory PGlite database with synthetic owners/sites only.
- Verified in the same fixture: exact 24-hour server-side claim window; same-site retry does not reset the clock; second-site claim and cross-owner claim are rejected; existing legacy publication is preserved; a valid paid entitlement survives first publication; expiry is denied at the resolver/RLS/submission boundary; the worker pauses/unpublishes expired sites and missing-billing sites while preserving drafts/version history; legacy_review remains untouched; worker retry is idempotent; privileged grants are restricted.
- Render Preview deployment `dep-dc3bsb9ia8rs73avuso0` is **LIVE** for commit `f554739cca7368c762959bee37aa25c6668cf5f6`. Build verified **1,015 Node tests passed / 0 failed**, **6 Deno runtime tests passed / 0 failed**, **2 PGlite SQL runtime tests passed / 0 failed** (one-time orders + trial/public expiry), all 7 theme-isolation checks passed, Supabase Edge Function origin/authorization contracts passed, and Vite/static route build succeeded.
- This is an isolated PostgreSQL-compatible, single-connection fixture. It is not a real multi-session concurrency test, full local Supabase stack, pgTAP execution, live Auth/RLS acceptance, asset-delivery test, or provider test. No SQL was applied, no Edge Function was deployed, no scheduler was enabled, and no Testing001 or Production records/settings were changed.
- Activation remains blocked: account-trial and entitlement SQL are still proposals; the trial claim is not integrated into the deployed publish transaction; public enforcement flag remains OFF; legacy/grandfathering policy remains unresolved; the asset bucket remains public and the private-asset proposal is unapplied; expiry worker is not scheduled; reminders are not implemented. Checkout remains disabled. BHAVISHYA admin data modules and customer Help/Feedback inbox remain placeholders.


## Public expiry status resolver and visitor screen — 25 November 2026

- Added public.get_public_site_availability(text) to the proposal SQL. It returns only expired or unavailable, uses an empty search_path, and does not return owner identity, billing details, draft content, or publication documents.
- The resolver retains first-publication billing timestamps, so it can identify an expired trial/paid/grace entitlement after the cleanup worker moves the project to draft and clears the publication pointer. Unknown slugs and other unavailable states share the generic result.
- The resolver checks the private billing enforcement switch first. With the switch OFF or missing, it returns unavailable; the visitor UI then continues through the existing get_published_site flow. Applying the proposal alone therefore does not change existing visitor access.
- Updated SiteStudioPublicPage to show “Publishing period ended” only after the server explicitly returns expired. Unknown, unpublished, disabled-rollout, and resolver-error cases retain the neutral unavailable/loading behavior. The owner recovery link goes to /studio; saved content is neither exposed nor deleted.
- Added the public expiry contract test and expanded the disposable PGlite entitlement test for disabled-rollout behavior, generic unknown-slug handling, and expired status after cleanup. Render Preview source commit 0f73393e255f3b6ebf6eb90a23a4637e8a28918b is LIVE as deployment dep-dc3c6rm0tbcc73d51qq0.
- Verified Render build: 1,022 Node tests passed / 0 failed, 6 Deno runtime tests passed / 0 failed, 3 PGlite SQL runtime tests passed / 0 failed, Vite production build completed, and the BHAVISHYA static dashboard route was prepared.
- Preview source validation only. The public entitlement SQL remains unapplied; no rollout flag is enabled; no scheduler, storage-bucket change, public asset proxy deployment, checkout, or payment function deployment was performed. Testing001 customer data and Production remain untouched. Real public expiry enforcement is not active until the approved entitlement proposal and private asset delivery are activated together.
- Remaining blockers: public asset-proxy abuse/rate controls and disposable multi-session PostgreSQL concurrency validation; legacy/grandfathering reconciliation and explicit approval before database activation. Customer Help/Feedback and the owner-only support inbox remain separate work items.


## 27 November 2026 — rollout preflight refresh

Testing001 read-only refresh confirms the entitlement lifecycle notification/expiry jobs are active, 9 prior trial rows are paused/unpublished, and 19 published `legacy_review` sites remain. The account claim ledger and enforcement settings table are still absent. The public asset bucket remains public with 4 objects and a maximum observed size of 737,546 bytes. The public asset proxy Edge Function is not deployed. Therefore the canonical public entitlement gate and private bucket migration remain unactivated; do not flip the enforcement flag or bucket visibility. The owner-scoped trial status RPC is source-only in the account claim proposal and reports no entitlement change.


## Expiry-worker migration compatibility correction — 27 November 2026

- Combined SQL review found that the public-entitlement proposal re-declared `public.expire_site_publication_entitlements(timestamptz, integer)` with `RETURNS TABLE`, while the already-applied/scheduled `20261126105145_site_studio_entitlement_expiry_idempotency.sql` defines the same signature as `RETURNS integer`. PostgreSQL cannot `CREATE OR REPLACE` a function with a changed return type. Applying the proposal in that order would fail; replacing it by dropping the function would also risk breaking the existing pg_cron contract.
- Removed the duplicate worker definition and grants from the public-entitlement proposal. The existing migration remains the single canonical, scheduled expiry worker; its integer return type, billing-row lock order, idempotent pause/unpublish behavior and service-role grants remain unchanged.
- Updated the Node source contract to assert that the proposal does not redefine the worker and that the migration retains the scheduled integer contract. Updated the PGlite fixture to load the actual worker function body from the migration, include its required `billing_plan_id` column, and test the real return shape. Missing-billing sites are now explicitly tested as immediately denied by the canonical public predicate while their publication row remains untouched for reconciliation.
- Updated the pgTAP contract to assert the integer return type. **No tests were executed in this turn**; these are source/test changes only. No database migration was applied, no cron job changed, no Edge Function deployed, and no hosted resource touched.


## Canonical expiry worker preservation — 27 November 2026

- The public-entitlement proposal no longer defines `public.expire_site_publication_entitlements(timestamptz, integer)`. The already-applied `20261126105145_site_studio_entitlement_expiry_idempotency.sql` remains the canonical scheduled worker and keeps its `RETURNS integer` contract. This avoids an invalid return-type replacement and protects the existing cron caller.
- The public predicate itself denies missing-billing projects immediately once the explicit enforcement flag is enabled. The scheduled cleanup worker does not automatically unpublish missing-billing rows; those remain an explicit reconciliation case rather than being silently mutated by a new duplicate worker.
- The PGlite source fixture now loads the exact worker function definition from the existing migration and includes the `billing_plan_id` field it reads. It verifies the worker's integer result and separately verifies that a missing-billing publication is still denied at the public entitlement predicate.
- The SQL proposal, contract tests, PGlite fixture and pgTAP assertion are source-updated. **No tests were executed in this turn.** No hosted SQL, cron, storage, Edge Function, payment or deployment action occurred.


## 27 November 2026 — public asset abuse-control review

- Current source: `supabase/functions/site-public-asset/index.ts` and `src/site-studio/site-asset-urls.js`. The proxy checks the canonical entitlement RPC, project published state, active publication/version, asset ID membership in the current published document, Storage metadata size before download, downloaded-size consistency, and an image MIME allowlist. Responses are no-store and nosniff. The effective proxy/object limit is 3 MiB; the legacy public-bucket upload path can still accept 5 MiB while private delivery is disabled.
- **No request-rate limiter, per-client quota, per-project egress budget, or abuse-monitoring/alert pipeline is implemented in the proxy.** The endpoint is unauthenticated at the gateway by design (`<img>` cannot attach a visitor JWT); its service-role checks authorize each object but do not prevent repeated expensive requests. Random IDs and no-store headers are not rate limiting.
- Do not implement a process-local in-memory limiter as a production control: Edge instances are distributed/restarted and attackers can bypass per-instance counters. Before activation, choose a shared atomic rate-control service and a documented trusted client-IP source (never trust arbitrary client-supplied forwarding headers); define privacy-safe keying/retention, per-IP and per-project limits, a global egress ceiling, bounded storage/DB calls, monitoring, alerting, and a safe failure mode. Verify the actual platform gateway header contract first. If a trusted client identity or shared limiter is unavailable, keep the public proxy disabled until an approved upstream WAF/gateway control exists.
- No rate-limit implementation, WAF rule, DB table/RPC, secret, Edge Function deployment, or bucket change was made in this review. This is an explicit activation blocker, not a completed feature.

## 27 November 2026 — frontend path and size alignment

- Confirmed the URL resolver has two modes. With private delivery disabled, both owner and public renderers continue to use public bucket URLs. With it enabled, owner previews use authenticated signed URLs and public pages use `/functions/v1/site-public-asset?projectId=...&assetId=...`.
- The private proposal makes the bucket private and adds authenticated owner SELECT access, but the browser rendering paths, signed URL expiry/refresh behavior, and public proxy must be validated together on disposable Preview before the flag is enabled. Do not flip the flag or change bucket visibility independently.
- The proxy and proposed private-bucket ceiling are 3 MiB. The existing public-bucket compatibility uploader may still accept 5 MiB while the flag is off; do not describe that legacy upload cap as the proxy's download cap.
- The frontend URL builder is source-inspected only in this checkpoint. No browser test, Deno test, deployment, SQL execution, or storage mutation was performed.


## 27 November 2026 — canonical public asset path correction

- The deployed-intent source is `supabase/functions/site-public-asset/index.ts`, not the earlier `site-public-asset-urls` signed-URL issuer. The old issuer was removed before deployment. The current public path is an unauthenticated GET image proxy (`verify_jwt = false` in config because browser image requests cannot attach a visitor JWT); it rechecks entitlement, published project, active publication/version and current-document asset membership, then checks Storage object metadata before downloading.
- The current proxy and proposed private-bucket upload ceiling are **3 MiB**, not 5 MiB. Legacy public-bucket compatibility uploads can still accept 5 MiB while private delivery is disabled. Owner previews in private-delivery mode use authenticated signed URLs; public visitor images use the no-store proxy.
- No distributed rate limiter, per-client quota, project/global egress ceiling or alerting pipeline exists yet. This remains a hard activation blocker. Do not trust arbitrary forwarding headers or use process-local counters as production rate limiting; first verify the platform's trusted client-IP contract and choose a shared atomic limiter or upstream WAF/gateway control.
- The current feature flag remains off, the bucket remains public, and the proxy remains undeployed. No browser/Deno test, SQL execution, storage mutation or deployment was performed in this checkpoint.
