# Bring My Web payment recovery audit — 27 November 2026

**Repository:** bhavishyacodz/bringmyweb  
**Pull request:** https://github.com/bhavishyacodz/bringmyweb/pull/314  
**Working branch:** feature/payment-mechanism-preview-20261127  
**Integration branch:** integration/main-plus-bravo-20261127  
**Audited PR head:** 0c541138c01d9a44f85d838efab82dce8fe5c430  
**Audit scope:** read-only GitHub, Vercel and Testing001 inventory. No database or deployment changes.

## Verified GitHub state

- PR #314 is open, draft, unmerged, and reports mergeable=false.
- The feature branch compares as 422 commits ahead and 0 behind the integration branch. This is a large integration surface; do not merge based on a green UI or build alone.
- The PR changes 35 files across Site Studio UI, payment Edge Functions, SQL proposals, tests and continuity documents.
- The latest PR-head GitHub status checks are failing because both Vercel projects return a team-invitation URL for the commit author. This is an authorization/integration blocker; it does not prove that the application build itself failed.
- PR description says the full Node, PGlite/SQL runtime, Deno and browser checkout suites were not executed at that checkpoint.

## Verified Vercel state

- Latest inspected READY deployment for the feature branch: dpl_HwLAnE8yPdQ6XHqpFbUhLz1zShGU.
- URL: https://bringmyweb-pus1jmynl-bhavishyacodzs-projects.vercel.app
- Deployed commit: a818ba681080a26e71d27a013b43b9fcc636bbc9.
- The deployed commit is older than the current PR head 0c541138c01d9a44f85d838efab82dce8fe5c430. Therefore the READY deployment does not validate the current PR head.
- Do not describe current PR head as deployed or build-green until a deployment of that exact SHA succeeds.

## Verified Testing001 state (read-only)

**Project:** Testing001 — vctyqqzedytovfsayqae  
**Status:** ACTIVE_HEALTHY

- Latest applied migration in the inspected history: 20261127050231_site_studio_one_time_publishing_orders.
- The one-time publishing-order migration is applied.
- private.site_account_trial_claims is absent.
- public.get_my_site_publishing_entitlement(uuid) is absent.
- public.site_project_has_public_entitlement(uuid) is absent.
- public.get_public_site_availability(text) is absent.
- public.get_published_site(text) exists, but the repository continuity audit says its deployed definition does not enforce current trial/paid entitlement.
- Billing aggregate remains 31 rows: 22 legacy_review, 9 paused, 0 trialing, 0 active. No owner identifiers were queried.
- Deployed one-time checkout Edge Functions are version 4: create-site-publishing-order and verify-site-publishing-payment. The webhook and reconciliation functions inspected are version 3. Earlier PR notes saying all four are v3 are stale and need correction.
- No secret values, merchant flags, customer records, payment details or owner identifiers were inspected.

## Root-cause assessment

1. The Publish chooser calls get_my_site_publishing_entitlement(uuid), but that RPC is absent in Testing001. This explains the eligibility-service failure; it does not prove the account already used a trial.
2. The account trial-claim table and selected-site first-publication integration are still proposal-only.
3. Public entitlement predicate and availability RPC are absent. Public delivery is not protected by the proposed canonical entitlement gate.
4. The READY Vercel deployment is stale relative to the current PR head.
5. Current PR-head Vercel checks are blocked by team authorization/invitation rather than a confirmed app build result.

## Safe next engineering steps

1. Review the complete entitlement, trial-claim, selected-site publication and public-enforcement SQL as one transactionally consistent design.
2. Check required helper dependencies, function grants, RLS and SECURITY DEFINER exposure. Keep client-callable functions narrowly owner-scoped; keep claim primitives private.
3. Add or refine isolated PGlite tests for eligible/ineligible owners, legacy records, cross-site claims, exact 24-hour timestamps, idempotency and failure rollback.
4. Obtain a legitimate free test runner or authorized Vercel Preview access to execute the full suites against the exact PR head. Do not evade team permissions or deployment protection.
5. Only after source/runtime validation, prepare a separately reviewed Testing001 migration and deployment plan. Do not apply it automatically.
6. Validate public resolver, forms, asset proxy, expiry and legacy behavior together before enabling any public-entitlement flag.
7. Keep Razorpay Test Mode gated until authorized adult merchant representative approvals and private test credentials are available.

## Explicit safety boundary

- No Testing001 SQL, migrations, data, Storage, secrets, feature flags or Edge Functions were changed.
- No Production resource was accessed or changed.
- No Razorpay order or payment was created.
- No Preview deployment was triggered.
- No paid runner, project, database branch or hosting resource was created.

**Audit result:** Phase 1 read-only audit is complete. The next task is Phase 2 source validation and entitlement implementation; it is not safe to activate the existing SQL proposals as-is or claim that checkout/trial publishing is released.
