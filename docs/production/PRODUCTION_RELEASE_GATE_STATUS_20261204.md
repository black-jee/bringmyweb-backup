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
