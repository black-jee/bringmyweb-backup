# Site Studio deletion test-coverage and entrypoint gap — Nov 30

Branch: `fix/razorpay-testing001-preview-cors`.
Target database: Testing001 (`vctyqqzedytovfsayqae`).
This is a source/test review only. No tests were executed and no live changes were made.

## 1. Both deletion entrypoints use the same shared implementation

The branch contains two account-deletion entrypoints:
- Self-service: `supabase/functions/delete-account/index.ts`
- Platform-owner account management: `supabase/functions/manage-user-accounts/index.ts`

Both call `completeAccountDeletion(admin, userId)` from `supabase/functions/_shared/account-deletion.ts`.

The shared implementation prepares the organiser payment-evidence manifest, prepares the Site Studio public/private asset manifest, deletes Storage objects, deletes the Auth user, and then clears the deletion job. It has no step that archives or detaches Site Studio trial claims, Test payment orders, publishing orders, or the Test fixture owner/project references before Auth deletion.

Consequently, both self-service and owner-admin deletion share the same retained-FK blocker. A UI or caller-specific workaround would be incomplete; the shared deletion contract must be repaired once and both entrypoints must be tested against it.

## 2. Existing test coverage does not catch the live retained-FK blocker

Inspected tests:
- `supabase/functions/_shared/account-deletion.test.ts`
- `tests/site-studio/account-deletion-private-assets-migration-contract.test.js`
- `tests/site-studio/form-inbox-account-deletion-guard.test.js`
- `tests/site-studio/test-mode-payment-ledger-pglite.test.ts`
- `tests/site-studio/one-time-orders-pglite.test.ts`

Current coverage verifies:
- Storage manifest validation and batching.
- Both Site Studio buckets are removed before Auth deletion.
- Retry behavior after Storage or Auth deletion failures.
- The durable deletion job is retained on cleanup failure.
- Payment ledger finalization, idempotency, ownership and readiness checks.

Coverage gaps:
- The account-deletion unit test uses a mock admin client and does not model PostgreSQL foreign keys.
- The migration contract test checks asset manifest behavior, not Auth/project deletion with retained payment rows.
- The Test payment PGlite fixture builds order and project tables, but does not execute the account-deletion SQL/Edge workflow against a trial claim, paid order, pending order, webhook row and fixture reference together.
- No inspected deletion test asserts that a paid/verified Test order remains preserved while Auth deletion completes.
- No inspected deletion test asserts that trial claim uniqueness survives account deletion/re-registration.
- No inspected test covers deletion concurrent with payment finalization, order creation, webhook replay, trial claim or first-publication triggers.

The current tests can pass while the live account-deletion workflow remains blocked by real RESTRICT constraints.

## 3. Required integration tests before changing deletion behavior

Build a disposable PostgreSQL/PGlite fixture that reproduces the exact live FK actions and relevant check constraints. Do not simplify RESTRICT into default or CASCADE behavior.

Required cases:
1. Owner with only a trial claim.
2. Owner with only pending Test payment orders.
3. Owner with verified-paid Test payment orders.
4. Owner with both a trial claim and orders.
5. Fixture owner/project with singleton Test lane configuration.
6. Owner with a publishing order and/or billing agreement (synthetic fixtures even though current live counts are zero).
7. Owner with webhook event rows linked to orders.
8. Owner with a mix of retained payment rows and ordinary cascade-delete Site Studio content.
9. Retry after partial public/private Storage cleanup.
10. Self-service and admin deletion both invoke the same safe retained-record workflow.

Assertions:
- The account cannot authenticate or write once deletion begins.
- Storage manifests are persisted before Auth deletion and every object path is scoped to the owner project.
- Payment evidence is retained according to the approved policy, never silently cascaded.
- The retained audit subject no longer grants workspace/publication access.
- A deleted account cannot be restored by reusing an old JWT.
- Re-registration cannot claim a second one-time trial if policy treats the old claim as owner-continuity evidence.
- Pending provider orders are reconciled/canceled/retained distinctly from captured/verified-paid orders.
- Duplicate webhook deliveries remain idempotent.
- Fixture references are detached safely before fixture account/project removal.
- A failure leaves a retryable durable state and does not report deletion success.
- Concurrent deletion and payment finalization follow one documented lock order and do not deadlock or lose evidence.

## 4. Vercel preview status clarification

The Git combined status for the audit commit showed a success context, but the actual deployment lookup for that exact commit returned:
- deployment ID `dpl_FzU5gcccFQcrrBGDcXgr9b8MKTSA`
- target `preview`
- state `CANCELED`
- reason: the configured Ignored Build Step skipped the build.

The accessible Vercel project is `bringmyweb-backup`, not proof of the canonical Production project. No deployment was initiated by this audit and no project settings were changed. Do not treat the green Git status as a built or deployed preview.

## 5. Next safe action

Continue read-only inventory of the exact FK and lock dependencies, then implement the retention/tombstone design only in a disposable fixture. Add the integration tests above before proposing any live migration. Keep PR #2 draft/open/unmerged and obtain explicit approval before any Testing001 migration, Edge Function deployment, Vercel deployment, or Render deployment.
