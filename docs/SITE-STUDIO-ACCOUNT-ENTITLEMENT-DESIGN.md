# Site Studio account-wide trial and entitlement design

**Date:** 25 November 2026  
**Branch:** `work/dimw-universal-business-template-20261123`  
**Status:** engineering design and source review only. Trial publication scope A is approved: one selected site per account. No database writes or migration application.

## Executive decision

Do not enable billing enforcement yet. The current billing foundation is per-project, while the product promise is one 24-hour trial per owner account. The existing data also contains published legacy projects and projects with no billing row. A safe rollout must first classify every project and preserve existing access until a reviewed grandfathering rule is approved.

## Verified live Testing001 facts

The read-only preflight recorded in `SITE-STUDIO-ONE-TIME-ORDER-BACKEND-PROPOSAL.md` found:

- 93 Site Studio projects and 25 billing rows; 68 projects have no billing row.
- 22 rows are `legacy_review`; 19 of those projects are currently published.
- Three rows are `trialing`, all currently published.
- Six owners have billing rows; four have multiple rows. One owner has more than one trial row; one owner has 16 billing rows.
- Public project/publication/version access currently follows publication state, not paid/trial entitlement.
- The current expiry task pauses expired `grace` records only; it does not unpublish websites.

These are aggregate findings. Do not infer which individual owner/project should be grandfathered from aggregate counts.

## Current implementation gap

The migration `20261124091448_site_studio_billing_trial_foundation.sql` inserts a `trialing` row on each project's first publication. Its primary key is `project_id`, so it prevents duplicate rows per project, not duplicate trials per owner. Republishing the same project does not reset timestamps, but publishing another project can create another trial for the same owner.

The public policies in `20261111014506_site_studio_publication_access_hardening.sql` permit anonymous reads when a publication is marked published. The public slug resolver is also publication-based. A billing check only in the dashboard would therefore be bypassable through direct anonymous reads. Public enquiry/form submission and asset delivery must be reviewed as separate access paths.

## Required account-level model

Introduce an owner-keyed trial claim record (one row per `owner_user_id`) in a non-exposed private schema. The claim operation must:

1. Require an authenticated owner and verify active account state.
2. Lock/serialize on the owner key (for example, by inserting/upserting the owner claim row under a unique owner constraint and using row-level locking).
3. Return the existing claim unchanged if one exists; never reset the start or expiry.
4. Create a single 24-hour claim only if the account is eligible and has no prior trial/grandfathered claim.
5. Be safe under simultaneous first publications across multiple projects.
6. Be inaccessible for direct client writes; all entitlement changes occur through narrowly granted, audited server-side routines.
7. Treat republishing the originally selected site as a read of the existing claim, not a new claim.
8. Reject a claim request for any different project under the same owner; the original site's trial must never transfer to or authorize a second site.

Do not implement the owner-keyed table by selecting an arbitrary existing per-project trial row. Multiple current trial rows exist for at least one owner, and choosing one without an explicit grandfathering policy could shorten or extend an existing site's access unexpectedly.

## Legacy and missing-row classification

Before enforcement, build a read-only reconciliation report keyed by project and owner. Classify at minimum:

- currently published + `legacy_review`;
- currently unpublished + `legacy_review`;
- existing `trialing` rows, including owners with multiple trial rows;
- paid/active or other historical states;
- projects with no billing row;
- orphan/mismatched owner/project billing references, if any.

The 19 published legacy-review sites must remain accessible until a policy is approved. The 68 projects without billing rows must not automatically be treated as expired, eligible for a fresh trial, or paid. They require classification. No bulk conversion, deletion, forced unpublish, or trial reset is acceptable as a preparatory shortcut.

## Entitlement enforcement surface

A future enforcement change must be consistent across all of these surfaces:

1. Public slug resolution (including `get_published_site`).
2. Direct anonymous RLS reads on projects, publications and versions.
3. Public enquiry/form submission RPCs and any public Edge Function path.
4. Storage/object delivery for site assets, including any public bucket or signed URL path.
5. Cached/static/publication delivery paths, ensuring a paused entitlement cannot remain publicly served from a stale cache.

The policy should use one canonical private entitlement predicate, with a narrow safe invocation model. Avoid duplicating subtly different expiry logic in every policy. Verify security-definer functions have a fixed empty search path, explicit ownership checks where relevant, and execute privileges restricted to the intended roles. Never rely on user-editable JWT metadata for authorization.

## Expiry and preservation

The expiry worker must be idempotent and operate on a bounded set of expired trial/paid entitlements. It should unpublish the public pointer and mark the entitlement expired/paused in one transaction, while preserving drafts, versions, assets, enquiries and submissions according to an approved retention policy. It must not delete projects or customer content. The existing grace-period job is not an implementation of this requirement.

## Trial timestamp constraint clarification — proposal source

An earlier review incorrectly treated the paid-only `active` branch as if it excluded the final OR branch. The original expression already allowed an `active` trial-upgrade row with its original valid timestamp pair. The proposal was subsequently clarified so the `active` branch itself explicitly permits either both timestamps null for paid-only accounts or the original valid pair for trial upgrades. The immutable timestamp trigger is retained. This is a clarity/maintainability change, not a confirmed correction of a functional defect. A source-contract test covers both shapes; PostgreSQL/pgTAP validation is still pending.

The proposal also still lacks the account-wide claim and public entitlement enforcement described above. Passing its current order-ledger contract tests would not make billing safe to activate.

## Safe implementation sequence

1. Keep the current Testing001 and Production data unchanged; keep checkout and public intake disabled.
2. Build a complete read-only project/owner reconciliation query and save its aggregate and exception report in the project docs without exposing personal data.
3. Agree an explicit grandfathering rule for existing published legacy sites and current trial rows. This is a product/business decision; do not infer it in SQL.
4. Design the owner-keyed trial claim and idempotent concurrency tests.
5. Correct the order proposal's trial timestamp constraint and test both new paid-only inserts and conversion of existing trial rows without mutating immutable timestamps.
6. Design and test all public read, form submission, asset and cache enforcement paths.
7. Implement expiry unpublish with preservation tests.
8. Validate the complete migration sequence on a disposable local Supabase/Postgres stack with pgTAP and Edge Function tests.
9. Only after local validation, obtain explicit approval before any Testing001 migration or function deployment. Production remains out of scope.
10. Keep payment merchant, tax, legal, KYC and provider-account actions with an authorized adult representative. No live payment is needed for logic testing.

## Current status

- Latest Render Preview documentation deployment: `dep-dc2u1fgu5mnc73eeiap0`, commit `8fcb1b771cc22cd75d0f18e24fc57ec0142e92f3`, verified `live`.
- One-time-order SQL remains a proposal and has not been applied.
- No Supabase function deployed, no secrets configured, no checkout enabled, no payment initiated.
- No database write, production change, or main-branch change was performed during this review.


## Live constraint catalog confirmation — 25 November 2026

A second SELECT-only catalog check against Testing001 confirmed the currently installed `site_billing_trial_window_check` requires every non-`legacy_review` row to have a non-null `first_published_at` and `trial_ends_at = first_published_at + 24 hours`. The proposal's replacement changes this model by permitting paid-only rows with NULL trial timestamps. Its `active` branch then rejects an existing trial row whose immutable timestamps remain populated. The corrected proposal must explicitly support both valid paid-only rows with no trial claim and paid rows retaining an immutable historical trial claim; do not weaken the trigger or mutate timestamps to force a transition.

The live amount constraint remains `amount_minor = 30000`; the proposal's drop-and-replace step must be validated against all existing rows and every status transition on a disposable database. This inspection was SELECT-only; no writes occurred.


## Testing001 aggregate billing reconciliation — 25 November 2026

- Added `docs/SITE-STUDIO-TESTING001-BILLING-RECONCILIATION.md` from SELECT-only queries. Project matrix: 19 published + 3 unpublished `legacy_review`; 3 published `trialing`; 68 projects with no billing row, all currently unpublished. Total 93.
- Owner multiplicity: 4 owners with multiple billing rows; one owner has 3 trial rows; maximum 16 rows for one owner.
- Aggregate integrity checks: 0 billing rows without project, 0 owner mismatches, 0 billing projects without publication. Timestamp shapes valid for all 25 billing rows.
- Missing billing rows are not automatically trial-eligible. Grandfathering, multi-trial treatment and plan scope remain policy decisions. No rows were modified.
- Current work branch now has the aggregate reconciliation and account-entitlement design docs. Latest Render deployment status must be checked for the newest commit before claiming it live.


## Correction to earlier SQL constraint warning — 25 November 2026

An earlier note incorrectly described the proposed replacement `site_billing_trial_window_check` as rejecting an existing trial row when its status becomes `active`. Re-reading the full CHECK expression shows this was a false positive: the final non-`legacy_review` branch also accepts an `active` row whose immutable `first_published_at` and `trial_ends_at` remain populated and maintain the 24-hour relationship. The separate `active` branch permits a paid-only row with both trial timestamps NULL and a non-null `billing_period_end`. Thus both cases are accepted by the proposal's OR branches.

Do not treat this specific constraint as a confirmed blocker. It still requires disposable-local validation for every relevant status/row shape, but the static contradiction previously claimed does not exist. The major unresolved risks remain account-wide trial uniqueness, existing-customer classification, public entitlement enforcement, and safe expiry/unpublish behavior.

## Approved trial publication scope — Option A

The product decision is **one selected website per account** for the single 24-hour free trial. The account-keyed claim records the exact `claimed_project_id`; retries for that same project return the original timestamps, while any different project under the same owner is rejected with `account_trial_already_claimed_for_another_site`. A second site must not inherit the first site's trial. Paid periods remain project-specific one-time entitlements and do not become account-wide. This approval settles only trial scope; it does not approve grandfathering, SQL application, public enforcement, checkout, or deployment.

## Option A source hardening — 25 November 2026

The claim proposal now resolves an existing claim before checking current account activity or historical billing rows. This preserves idempotent retry behavior for the original selected site even if the account later becomes inactive. The existing claim is returned only when `p_project_id` matches `claimed_project_id`; a different site receives an explicit conflict and cannot inherit the trial. First-time claims still require an active account and fail closed on any historical billing row. Static source-contract coverage was updated. This remains an unexecuted SQL proposal and does not grant public entitlement.


## Public data and asset path verification — 25 November 2026

SELECT-only Testing001 inspection confirmed:

- `public.get_published_site(text)` is SECURITY INVOKER and selects the current published pointer/version by slug. Its live function definition does not reference `site_billing_accounts` or `billing_status`.
- `public.submit_site_enquiry(...)` and `public.submit_site_form(...)` are SECURITY INVOKER wrappers around private SECURITY DEFINER internal routines. Their live public wrapper definitions do not reference billing state. The internal enquiry routine selects a currently published project/publication/version before accepting an enquiry; the form routine likewise resolves the published project/version before validating the submitted form/privacy snapshot. Billing enforcement is not present in the inspected path.
- `storage.buckets` reports `site-studio-assets` as public, with 5 MiB upload limit and image MIME allowlist. There are currently 4 objects across 3 project-ID prefixes. The public app resolves site images through `getPublicUrl`.
- Supabase Storage documentation states that public buckets bypass access control for retrieval/serving; anyone with the asset URL can fetch the object. RLS still applies to write/delete operations, not public reads. A public bucket therefore cannot provide post-expiry or unpublished-asset confidentiality via object SELECT policies.

### Required safe asset strategy

Do not simply flip the existing bucket to private: current public websites use `getPublicUrl`, and that change could break their images. First design a backward-compatible transition: inventory referenced objects; introduce a private delivery path for newly uploaded/private assets; update renderer URL resolution; provide a controlled compatibility strategy for currently published assets; then migrate object visibility only after browser acceptance tests prove published assets continue working and unpublished/expired assets are not exposed. Consider cache behavior and existing immutable publication documents that store asset IDs rather than signed URLs.

### Public RPC entitlement strategy

The canonical entitlement predicate must be applied consistently inside the public slug resolver and both submission routines, not just client-side. The anonymous RLS policies on `site_projects`, `site_publications`, and `site_versions` also need the same publication-plus-entitlement condition because clients can query tables directly. Preserve owner dashboard reads and write access independently. Tests must cover anon direct table reads, slug resolver, enquiry submission, unified form submission, current published asset URLs, expired assets, and republish.

No bucket setting, object, policy, function, publication or customer record was changed.


## Account trial claim — source proposal and scope decision gate (25 November 2026)

- Added supabase/validation/site_studio_account_trial_claim_proposal.sql as an inert validation proposal, not a migration. It defines an owner-primary-key claim ledger, exact 24-hour immutable window, authenticated project-owner verification, fixed empty search path, and conflict-safe insert so simultaneous claims for separate projects cannot create two owner rows.
- The claim primitive refuses to auto-adopt any existing per-project billing row and raises account_trial_reconciliation_required when no owner claim already exists. It first returns an existing owner claim unchanged, so retries still work after the first publication creates a billing row. It requires an active account, does not choose among the existing three trial rows, rewrite billing rows, replace the publication trigger, or grant public access.
- Added source-contract tests in tests/site-studio/account-trial-claim-contract.test.js. These are static source tests only; they do not prove Postgres locking, transaction behavior, or pgTAP execution.
- **Scope decision remains not approved.** Option A: one selected site receives the 24-hour publication entitlement; this limits free public exposure and matches the existing per-site paid model, and is the safer/simpler recommendation. Option B: all sites owned by the account can publish during the same 24-hour account window; this is more generous but requires an account-wide public entitlement predicate, careful treatment of every owned site's public data/assets/submissions, and explicit abuse/caching controls. Both options still use exactly one account claim and one clock. No scope has been activated.
- Before integration, replace the per-project first-publication trial path atomically, add disposable-Postgres concurrency tests, and keep all existing legacy_review, multiple-trial and missing-row records untouched until individually classified.
- Public enforcement must remain end-to-end: slug resolver, anonymous RLS on projects/publications/versions, enquiry/form routines, asset delivery, and caches/static copies. The public asset bucket remains unchanged; no signed/private delivery is active.
- Expiry must atomically stop public access and unpublish only the affected site(s), while preserving drafts, versions, assets, enquiries and submissions. The existing grace-only scheduler is not sufficient.
- No database writes, migrations, function deployments, secrets, checkout, payment actions, Storage changes, or Production changes occurred.


## One-time payment finalizer hardening — 25 November 2026

- Static review found that the finalizer's currency guard used `p_currency <> 'INR'`. In PostgreSQL, a NULL comparison yields NULL, which does not make a PL/pgSQL `IF` condition true; a NULL currency could therefore pass that guard if the RPC were called directly by its privileged caller.
- Hardened the proposal to use `p_currency IS DISTINCT FROM 'INR'`, which rejects both NULL and non-INR values.
- Added a focused Node source-contract test for the currency guard, expiry extension from the later of the current entitlement end/trial end/now, and service-role-only finalization.
- The customer flow supports choosing a paid plan at publishing rather than being forced to take the free trial. If an eligible trial is already running for that same site, the proposal extends paid access from the later of the trial end or current time, so paid days are not consumed during the remaining trial.
- This remains source-only. It has not been applied to Testing001 or Production; local Postgres/pgTAP validation and full integration testing remain required.


## Billing period boundary correction — 25 November 2026

- Corrected the proposed paid-period start as well as its end. Both now use the later of the existing paid expiry, the existing trial expiry, or the verified payment time.
- This prevents the Billing screen from retaining an old period-start date when a site buys an extension, and prevents an inconsistent row with both a paid expiry and trial expiry from shortening the queued entitlement.
- Added a regression contract test for the matching start/end boundary calculations.
- Source-only proposal; no database migration or live billing update was applied. PostgreSQL integration validation remains required.


## Follow-up correction — 25 November 2026

The one-time-order SQL proposal now permits a paid `active` row to retain either (a) both trial timestamps null for a paid-only account, or (b) the original valid first-publication/trial-expiry pair for an account that upgrades from trial. The immutable timestamp trigger remains intact; the proposal does not clear either timestamp. The contract test asserts both allowed active-row shapes and guards against dropping the trigger or nulling the timestamps.

This is a source-level correction only. It has not been executed against PostgreSQL, and it does not resolve the separate account-wide trial claim, legacy grandfathering, or public entitlement enforcement decisions.


## Account trial claim retry correction — 25 November 2026

Static review found that the first draft checked existing per-project billing history before looking up an existing owner claim. After a successful first publication created its normal per-project billing row, a retry would therefore be rejected instead of returning the original claim. The proposal now looks up and returns the existing owner claim first, preserving its original timestamps and returning `created_now=false`. Only a first-time claim proceeds to the historical-billing check. The first-time path also verifies that the account is active and fails closed when any existing billing row requires reconciliation. New source-contract tests cover ordering and the idempotent retry response.

The proposal remains unintegrated and unexecuted. The unresolved A/B publication-scope decision still controls whether a claim for one project can authorize another project; this claim primitive alone does not grant publication access.


### Disposable pgTAP contract added — 25 November 2026

Added `supabase/tests/site_studio_account_trial_claim.test.sql` to verify the owner-primary-key ledger, exact 24-hour constraint, RLS, SECURITY DEFINER/empty-search-path routine, and denial of direct table/function access to anon, authenticated and service-role clients. This test is intended only for a disposable local Supabase stack after applying the proposal. It has not been executed.


## Billing Edge Function static validation — 25 November 2026

The Preview pipeline now Deno-checks the create-order, order-webhook and reconciliation Edge Functions together. A new source contract asserts the webhook's security sequence: Test Mode, bounded raw request bytes, HMAC verification before payload parsing, and service-role finalization only after validation. Render Preview `dep-dc30660429is73foetk0` is LIVE; build logs show 966 Node tests passed and the Vite build completed. No Edge Function deployment, SQL execution, pgTAP run, secrets setup or payment activity occurred.


## Concurrent different-site claim race closure — 25 November 2026

A further concurrency review found that the `ON CONFLICT DO NOTHING` loser must re-check the selected project after it rereads the winning owner claim. Without this second comparison, simultaneous first-time claims for two different sites could cause the losing request to return the winning site's claim as if it were its own. The proposal now checks `claimed_project_id` both before a retry returns and after the insert/conflict reread; a mismatched project raises `account_trial_already_claimed_for_another_site`. The Node source-contract test asserts both guards. This is static source coverage only; transaction/concurrency behavior still requires disposable PostgreSQL and pgTAP validation.

## Canonical active-account guard alignment — 25 November 2026

Static cross-file review found the initial claim proposal referenced `public.is_account_active_for_user(uuid)`, which is not defined by the Site Studio migrations. The proposal now calls the existing `private.is_active_account_for_write()` helper from `20261113100000_site_studio_active_account_write_guards.sql`. That helper checks the authenticated user's active state and takes the existing per-user transaction advisory lock used by Site Studio writes/account-deletion preparation. The Node contract test now reads the canonical migration and verifies the helper exists and retains its advisory lock. This remains static source validation; it does not prove SQL execution or nested SECURITY DEFINER behavior on PostgreSQL.


## Selected-site publication trigger integration proposal — 25 November 2026

Added `supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql` as an inert proposal. It replaces the existing first-publication trigger function so a newly inserted publication calls the private owner-keyed claim primitive and inserts the per-site `trialing` row using the immutable claim timestamps. It verifies the publication owner matches `auth.uid()` and never overwrites a pre-existing billing row. The existing publish RPC already checks active-account state and uses an upsert on the publication primary key; because the billing trigger is `AFTER INSERT`, republishing an existing publication does not reset the claim. Added `tests/site-studio/selected-site-trial-publication-integration.test.js` to cover these source contracts and explicitly assert the current public slug/RLS path and public asset bucket are not entitlement-gated. This proposal must not be activated until public read, form, direct-RLS, asset delivery and expiry/unpublish enforcement are implemented and validated on disposable PostgreSQL.


## Public entitlement and expiry proposal — 25 November 2026

Added `docs/SITE-STUDIO-PUBLIC-ENTITLEMENT-AND-EXPIRY.md` and inert SQL proposal `supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql`. The proposal uses one canonical public entitlement predicate across anonymous RLS reads, `get_published_site`, public privacy snapshots, and database BEFORE INSERT guards for both legacy enquiries and unified form submissions. It adds a private rollout flag defaulting OFF; `legacy_review` remains readable pending explicit grandfathering approval; missing billing rows fail closed only after activation. A bounded service-role-only expiry worker uses `FOR UPDATE SKIP LOCKED`, pauses expired trial/paid/grace records, unpublishes the site, and preserves all customer content. Static tests were added. This is not a migration and has not been executed.

**Critical activation blocker remains:** the `site-studio-assets` storage bucket is public and both public/editor frontends use `getPublicUrl()`. Public assets bypass RLS. Private-bucket migration, editor signed URLs, and a server-side public asset URL issuer that validates the active published document are required before the enforcement flag can be enabled. Legacy grandfathering, disposable PostgreSQL/pgTAP, and scheduler design also remain open. No SQL, storage, Supabase, Testing001 or Production changes occurred.


## Public asset delivery implementation preparation — 25 November 2026

The signed-asset path is now source-prepared. A JWT-protected `site-public-asset-urls` Edge Function validates the active publication and canonical entitlement RPC, confirms each requested asset ID is present in the current published document (including imported `treeJson`), and issues 60-second signed URLs with no-store response headers. (Historical design; superseded before deployment.) The private-bucket proposal changes the bucket to private and grants authenticated owners SELECT access only for their own project folder. Public and owner frontend resolvers are implemented behind `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`; the flag remains false/unset. No Edge Function deployment, bucket change or SQL application occurred. The complete signed asset flow still needs disposable database testing and Preview integration verification.


## Public asset proxy revision — 25 November 2026

The initial signed-URL issuer design was replaced before deployment by a no-store image proxy. `supabase/functions/site-public-asset/index.ts` handles public GET requests without visitor JWT (browser `<img>` requests cannot attach authorization headers), checks the canonical entitlement RPC and active publication/version on every request, verifies the asset ID occurs in the current published document (including imported `treeJson`), downloads only that private object, enforces the 3 MiB pre-download/download size limit and image MIME limits, and responds with `Cache-Control: private, no-store`. Owner/editor previews continue to use authenticated owner-signed URLs. This avoids exposing reusable public signed-URL bearer tokens and avoids caching image bytes beyond the entitlement check. Function is source-only and undeployed.


### Public entitlement and expiry proposal hardening — 25 November 2026

The canonical entitlement predicate now also requires the project itself to be in `published` state before considering the rollout flag or billing row. The expiry worker is gated behind the enforcement flag, processes missing billing rows as well as expired trial/paid/grace and paused/cancelled states, locks publication rows with `FOR UPDATE ... SKIP LOCKED`, and never deletes content. Private asset owner-read policy requires an active account. All remain proposals/static tests only.


## Expiry/payment race hardening — 25 November 2026

The expiry proposal now rechecks current billing status and expiry timestamps inside the billing UPDATE after lock waits. It only unpublishes/drafts projects for rows actually transitioned or still missing a billing row, avoiding a stale expiry candidate overriding a concurrent successful payment/renewal. Static tests were added; PostgreSQL concurrency validation remains outstanding.

## Paid-before-first-publication and expired-trial publish guards — 25 November 2026

The selected-site publication trigger now distinguishes three cases before creating a trial row:
- A verified one-time paid entitlement for this same project (active, future billing period, payment timestamp present, and no legacy subscription ID) is preserved and can publish without claiming a free trial.
- An existing legacy, subscription-backed, expired, or otherwise ambiguous billing row is rejected for explicit reconciliation; it is never overwritten.
- A new eligible project with no billing row must claim the account's single selected-site trial.

After a claim is returned, the trigger also rejects a trial whose immutable 24-hour deadline has already passed. This prevents a republish from reporting success while the public entitlement gate would deny visitors. Added source-contract tests for the paid-before-first-publish branch, owner binding, ambiguous billing rejection and expired-trial rejection. These are proposal/test changes only; PostgreSQL transaction validation remains pending.


## 27 November 2026 — canonical public asset path correction

- The deployed-intent source is `supabase/functions/site-public-asset/index.ts`, not the earlier `site-public-asset-urls` signed-URL issuer. The old issuer was removed before deployment. The current public path is an unauthenticated GET image proxy (`verify_jwt = false` in config because browser image requests cannot attach a visitor JWT); it rechecks entitlement, published project, active publication/version and current-document asset membership, then checks Storage object metadata before downloading.
- The current proxy and proposed private-bucket upload ceiling are **3 MiB**, not 5 MiB. Legacy public-bucket compatibility uploads can still accept 5 MiB while private delivery is disabled. Owner previews in private-delivery mode use authenticated signed URLs; public visitor images use the no-store proxy.
- No distributed rate limiter, per-client quota, project/global egress ceiling or alerting pipeline exists yet. This remains a hard activation blocker. Do not trust arbitrary forwarding headers or use process-local counters as production rate limiting; first verify the platform's trusted client-IP contract and choose a shared atomic limiter or upstream WAF/gateway control.
- The current feature flag remains off, the bucket remains public, and the proxy remains undeployed. No browser/Deno test, SQL execution, storage mutation or deployment was performed in this checkpoint.
