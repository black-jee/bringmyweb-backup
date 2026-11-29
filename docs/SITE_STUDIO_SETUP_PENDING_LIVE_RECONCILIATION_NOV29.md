# Site Studio setup-pending: live Testing001 reconciliation

Date: 2026-11-29  
Repository: `black-jee/bringmyweb-backup`  
Branch: `fix/razorpay-testing001-preview-cors`  
Supabase target inspected: Testing001 (`vctyqqzedytovfsayqae`)  
Scope: read-only database inspection and source review; no schema or data writes.

## Executive result

The Production banner is accurate and must remain. Testing001 has the earlier Site Studio schema and security functions, but the Nov 29 canonical migration batch is not installed. The canonical source migration contains meaningful lock-order and privilege fixes, yet it also removes expired one-time paid renewal support. It is therefore **not ready to install as-is**.

No readiness flag should be changed to hide the banner. The correct next milestone is a reconciled, fully replay-tested forward migration set, including paid-renewal behavior, followed by explicit approval before any Testing001 application.

## 1. Live migration ledger

The Testing001 migration ledger currently ends at:

- `20261128205310 enable_site_public_entitlement_enforcement`

The Nov 29 migration versions are not present in the live ledger. This confirms the Nov 29 source migrations have not been applied to Testing001. The earlier Nov 28 migration `20261128191744 site_test_payment_expired_entitlement_renewal` is present.

This is a migration-history observation only; it does not prove every live object matches its migration body. Earlier audits found live-object drift, so schema reconciliation remains necessary.

## 2. Live database facts observed read-only

### Storage buckets

| Bucket | Public | Size limit | Allowed MIME |
|---|---:|---:|---|
| `site-studio-assets` | yes | 5 MiB | JPEG, PNG, WebP, AVIF |
| `site-studio-assets-private` | no | 3 MiB | JPEG, PNG, WebP, AVIF |

The legacy bucket is still public. This is a public-production release blocker because direct object URLs bypass the entitlement-aware asset proxy. The private bucket exists, but existence alone does not prove that all referenced objects have been copied and verified.



### Readiness gates and the setup-pending banner

The live readiness functions do not all represent the same release lane:

- `private.site_preview_publishing_release_ready()` currently returns **true**. Its definition checks the private bucket, the private-asset flag, and the Preview-publishing flag.
- `public.site_public_asset_delivery_is_enabled()` currently returns **true** for the same private-bucket delivery configuration.
- `private.site_publication_release_ready()` currently returns **false** because it checks the legacy `site-studio-assets` bucket, which remains public and has a 5 MiB limit instead of the required private/3 MiB configuration.
- The database Test Mode payment-lane setting currently returns **true**.
- The three billing-enforcement settings currently return true.

The active Test Mode Edge Functions are deployed with JWT verification enabled for checkout and browser verification, and disabled for the webhook. Their source independently requires `DIMW_TEST_PAYMENT_LANE_ENABLED=true`, `RAZORPAY_MODE=test`, and a Test Mode Razorpay key prefix. Secret values were not inspected, so actual Edge runtime readiness is **not confirmed**.

This is an important distinction: the Production Site Studio UI banner is not itself a database authorization boundary. If the Test Mode Edge runtime variables are configured, the current database Preview gate and Test Mode setting may permit authenticated Test Mode checkout/finalization writes even while the banner is visible. No test payment or publication was attempted. Before claiming that the banner guarantees zero Site Studio writes, verify the Edge environment gate names/status without revealing secret values, and add an explicit schema-ready check to every Site Studio write path or keep the Test Mode lane disabled until installation is approved.

The public-production entitlement gate remains false; the private Preview/Test Mode gate is a separate state. Do not treat one as proof of the other.

### Publication table privileges

The live `public.site_publications` grants include direct `INSERT`, `UPDATE`, and `DELETE` for `service_role`; authenticated has `SELECT` only. The pending canonical migration revokes all service-role table privileges and restores `SELECT` only, forcing publication writes through guarded SECURITY DEFINER RPCs.

That revocation is security-sensitive and must be tested against every legitimate privileged writer before application. Do not apply it until the writer inventory and disposable replay pass.

### Test payment functions and ACLs

The live Testing001 database still has the earlier implementation:

- `public.create_site_test_payment_order(uuid,text,uuid)` is executable by authenticated and service_role.
- `public.complete_site_test_payment_order(text,text,integer,text)` is executable by service_role only.
- `public.complete_site_test_payment_from_webhook(...)` is executable by service_role only.
- `public.expire_site_publication_entitlements(timestamptz,integer)` is executable by service_role only.
- The private renewal predicate is executable only by postgres.

The live finalizer takes the payment-order row lock and then project/billing locks, and the live expiry worker uses a data-modifying CTE chain. The pending canonical migration replaces these paths with explicit user/project advisory locks and publication -> billing -> project row-lock ordering.

## 3. Canonical payment migration: release blocker found

Source reviewed: `supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql`.

The canonical source improves several important protections:

- per-user deletion/suspension barrier before project-scoped payment serialization;
- project advisory lock shared by checkout and finalization;
- revalidation of immutable order/project/owner association after locking;
- explicit publication -> billing -> project row-lock order;
- exact payment-plan/amount/duration tuple checks;
- persisted `finalized_version_id` and `finalized_published_at` for replay identity;
- service-role direct publication DML revocation;
- an expiry worker that rechecks account deletion and locks in trigger-compatible order.

However, the canonical checkout and finalizer currently support first purchase and expired trial conversion, not expired paid one-time renewal:

- checkout requires a draft project and rejects existing billing/publication history;
- checkout rejects any prior paid ledger row;
- the finalizer's existing-billing branches accept only the exact trial-only conversion states;
- no branch validates a prior paid order and preserves/restores its retained publication/version during renewal.

The older Nov 28 renewal migration and the live helper do not solve this: the canonical function replacement supersedes the older checkout/finalizer behavior. The existing design document `docs/SITE_STUDIO_CANONICAL_RENEWAL_STATE_MACHINE.md` correctly describes the required three purchase classes and lock protocol, but it is design-only.

**Required before migration approval:** implement the expired paid one-time renewal path in the canonical source, validate the latest paid ledger row against the billing provider order/payment and supported plan tuple, block unresolved provider orders, preserve the exact retained publication/version without creating a new version, and make old-order replay after a later renewal non-mutating.

## 4. Expiry lock-order correction

The live `expire_site_publication_entitlements` still uses a candidate CTE with `FOR UPDATE SKIP LOCKED`, then updates billing, publication and project rows. The publication trigger can lock billing after the publication row is already held, creating a credible billing/publication lock inversion.

The pending canonical replacement uses:
1. non-locking candidate discovery;
2. per-user advisory lock and Auth/deletion recheck;
3. project advisory lock;
4. publication row;
5. billing row;
6. project row;
7. due-state revalidation before writes.

This is the correct direction, but it still requires disposable PostgreSQL replay and two-session concurrency tests against publish/unpublish, expiry, deletion, checkout, and payment finalization.

## 5. Asset deletion guard migration

Source reviewed: `supabase/migrations/20261129210000_site_studio_version_asset_delete_guard.sql`.

It drops two named browser Storage delete policies and verifies they are absent. It does not itself migrate legacy objects into the private bucket. Before application, verify the exact live policy definitions and prove that account-deletion cleanup remains able to remove manifest-owned objects through its privileged path.

## 6. Test inclusion and execution status

`package.json` defines `test:site-studio` as `node --test tests/site-studio/*.test.js`, so the new `canonical-finalizer-validation.test.js` file is included by that script. The release `prebuild` also invokes `test:site-studio`.

The latest observed Render deployment predates that new test file. Therefore its passing build cannot be cited as evidence that the new static test passed. No new CI run or deployment was started during this reconciliation.

Before installation approval, required test evidence still includes:
- full disposable ordered migration replay, including all Nov 29 repairs and canonical replacements;
- PGlite/runtime regression suite for payment, renewal, webhook idempotency and publication identity;
- real two-session PostgreSQL concurrency tests;
- RLS/grant/policy and Storage proxy/expiry/deletion tests;
- confirmation that every service-role publication writer uses an approved guarded RPC.



### Frontend gate versus server-side enforcement

The exact frontend implementation is now confirmed:

- `src/site-studio/SiteStudioApp.jsx` reads `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true"` and passes it to `getSiteStudioDeploymentAccess()`.
- `src/site-studio/deployment-environment.js` allows Production + Testing001 only when that build-time flag is true. Otherwise it returns `production-schema-pending`.
- The production Site Studio authenticated workspace does not mount while this gate is false. This is a strong normal-UI fail-closed gate.
- This flag is build-time frontend configuration, not a database/server-side readiness check.

The payment Edge Function sources were also inspected:

- `create-site-test-payment-order` requires `DIMW_TEST_PAYMENT_LANE_ENABLED=true` and `RAZORPAY_MODE=test`.
- `verify-site-test-payment` requires the same two environment settings.
- `razorpay-test-order-webhook` requires the same two environment settings plus its webhook signature validation.
- None of these three Edge Function entrypoints checks `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY` or an equivalent server-side schema-ready setting.

Consequently, the frontend banner blocks the normal Production UI, but it is not a universal server-side write barrier. Authenticated callers who can invoke the payment Edge Functions directly may reach their own independent Test Mode gates if the private runtime environment values permit it. Those secret values were not read. The database Test Mode lane setting is true, so the independent server-side setting also does not currently establish a schema-installation barrier.

Required source remediation before claiming complete isolation: add a server-side schema-installation readiness contract that is checked by every Site Studio write entrypoint, including payment checkout/verification/reconciliation and all authenticated RPC write boundaries. The gate must be separate from the Test Mode setting; it must not require disabling Test Mode, and it must fail closed until the reviewed schema is installed. The Production build-time UI flag should be derived from the same approved release record or remain false until all server-side checks pass. This remediation has not yet been implemented or deployed.



### Authenticated write-surface inventory and account-deletion guard gap

The Production frontend gate prevents the normal authenticated workspace from mounting, but once the schema is enabled the workspace has several independent write paths:

- owner draft creation through `create_site_draft`;
- draft saves through `save_site_draft`;
- direct owner updates to `site_projects` (project name);
- direct owner updates to `site_form_submissions.status`;
- direct Storage uploads to the selected asset bucket;
- publish/unpublish through guarded RPCs;
- support-ticket creation and entitlement-notification acknowledgement through RPCs;
- payment checkout, verification, reconciliation and webhook through Edge Functions and privileged RPCs.

Read-only workspace paths include billing status, transaction history, site lists, draft loads, enquiries and structured-form inboxes. Public paths include published-site and enquiry/form submission endpoints.

Live RLS policy review found a specific account-deletion consistency issue:
- `site_projects`, `site_drafts`, and `site_publications` authenticated INSERT/UPDATE policies call `private.is_active_account_for_write()`, which takes the per-user deletion advisory lock and rejects inactive/deletion-pending accounts.
- `site_versions` INSERT does the same.
- `site_form_submissions` has an authenticated UPDATE policy named `owners update inbox status only` that checks owner/project association but does **not** call `private.is_active_account_for_write()`.
- The workspace directly updates `site_form_submissions.status` from the inbox.

Therefore the direct form-submission status update does not currently share the account-deletion write barrier used by the other owner write policies. Before release, this policy should be changed in a reviewed forward migration to include the same active-account/deletion barrier (or the UI should route the update through a guarded SECURITY DEFINER RPC). Verify that only the intended status column remains writable; do not broaden column privileges.

The current table ACL inventory also shows service_role retains broad direct DML on `site_projects`, `site_drafts`, `site_versions`, `site_enquiries`, and `site_publications`; `site_form_submissions` has no service_role table grant in the reported ACL. The canonical publication migration only addresses `site_publications`; a separate privileged-writer inventory is still required for the other tables. RLS being enabled does not constrain a BYPASSRLS service_role caller.

This is an additional release blocker. No policy or grant was changed during this review.

## 9. Current decision and safety boundary

**Decision: NOT READY for Testing001 installation or Production Site Studio activation.**

Outstanding release blockers:
1. paid one-time renewal support missing from the canonical replacement;
2. Nov 29 migration version/name collisions and duplicate/reused migration bodies need reconciliation;
3. live-to-source drift must be reconciled without replaying already-applied object definitions;
4. public legacy Storage bucket and unverified object-copy state;
5. service-role publication DML revocation requires privileged-writer compatibility proof;
6. expiry/payment/deletion concurrency has not been demonstrated in real PostgreSQL.

No SQL was applied. No readiness flag, Storage visibility, Auth state, payment, trial, publication, cron, or customer data was changed. No CI, deployment, or merge was triggered. The PR remains draft/open/unmerged.


## 10. Source-only correction added after the live policy inspection

A new forward migration was authored at
`supabase/migrations/20261129230000_site_form_submission_account_deletion_write_guard.sql`.

It recreates the exact live policy name `owners update inbox status only`, retains the owner and project association predicates, and adds `private.is_active_account_for_write()` to both `USING` and `WITH CHECK`. A post-create assertion fails the migration if either expression lacks the helper. The migration does not grant any new table or column privileges; the existing authenticated UPDATE(status)-only grant is intentionally untouched.

A source contract test was added at
`tests/site-studio/form-inbox-account-deletion-guard.test.js` to check the owner/project scope, both account-barrier expressions, migration assertion, and absence of broader UPDATE grants.

**Important:** this is source-only work. The migration was not applied to Testing001 or Production. I ran the two Node contract assertions in an isolated temporary harness using source-equivalent copies; both passed (2/2). The full repository Site Studio suite and SQL migration replay were not run. The migration's new `20261129230000` version is unique within the current source tree, but it does not resolve the pre-existing duplicate 13:00, 14:00, 15:00, and 16:00 version prefixes or the dependency-order issue in the 16:00 migration. Full ordered replay remains required before any installation approval.

The follow-up privilege check confirmed that Testing001 grants EXECUTE on `private.is_active_account_for_write()` to `authenticated` (and not to `anon`). The migration now asserts that authenticated EXECUTE privilege as part of its fail-closed post-create verification, so an otherwise-correct policy cannot be installed with a helper that the owner role cannot invoke.
