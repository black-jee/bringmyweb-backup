# Local Supabase payment validation workflow

**Scope:** disposable local database only. This workflow must not link to or push to Testing001 or Production.

## 1. Prerequisites

- Node.js/npm
- Docker Desktop or Docker Engine running
- Supabase CLI (run with `npx supabase` if not installed globally)
- PostgreSQL client (`psql`) for rollback-only validation files

Do not run this local workflow from a project folder linked to a remote Supabase project. Do not use `supabase db push`, `supabase migration up --linked`, or any command that targets a remote project.

## 2. Start a disposable local Supabase stack

From the repository root:

```sh
npx supabase start
npx supabase status
npx supabase db reset
```

- `supabase start` creates the local Docker-backed Supabase stack.
- `supabase db reset` rebuilds only the local database and replays repository migrations.
- If reset fails because a migration is missing from the current branch/base, stop and resolve the migration history. Do not compensate by applying SQL to Testing001.

## 3. Run payment-focused source and database tests

```sh
npm ci
npm run test:payment-validation
```

The command runs:
- Deno type-checking for the payment Edge Functions, including Test Mode order creation and verification.
- PGlite ledger tests, including the one-time order and Test Mode ledger proposal fixtures.
- Razorpay signature, captured-payment and reconciliation parser tests.
- The publish-flow source contract, including the inactive-account Test Mode guard.

For the full repository suite, use `npm run test:site-studio` and the normal release checks after the focused payment suite passes.

## 4. Execute rollback-only database privilege/index proposals locally

Read the SQL header first. These two files contain their own transaction and explicit rollback:

```sh
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/validation/platform_table_ddl_privilege_review_proposal.sql
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/validation/unindexed_foreign_key_review_proposal.sql
```

Use the local database URL shown by `supabase status` if the default port/credentials differ. The SQL should finish successfully and roll back its changes. Confirm the command exits successfully; do not remove the `rollback;` statements.

The generic one-time order and Test Mode ledger SQL proposals are exercised by the PGlite tests in `test:payment-validation`; do not manually apply them to Testing001 or Production.

## 5. Validate the new active-account migration

The migration `20261128201500_site_test_payment_active_account_guard.sql` is applied by the local `supabase db reset`. The Test Mode PGlite test also loads it and checks that an inactive account receives `account_unavailable` before an order can be created.

After local validation:
- Review the migration diff and test output.
- Confirm the current applied migration history before any remote rollout.
- Only an authorized adult project administrator may approve/apply the reviewed migration to Testing001.
- Production requires a separate release review and is not part of this workflow.

## 6. Current execution limitation

This ChatGPT work session has GitHub/Supabase/Vercel connectors but no checked-out repository, local Supabase CLI, Docker daemon, or local PostgreSQL runtime. The workflow and npm test command are now recorded in the repository, but the commands above have **not** been executed from this session. Do not describe the new migration or tests as passing until their actual output is recorded.

## Safety boundary

Never paste Supabase service-role keys, reconciliation tokens, Razorpay API secrets, or webhook secrets into chat or source files. Merchant dashboard changes and privileged reconciliation of an existing captured payment must be handled privately by an authorized adult merchant/project administrator. Do not create another payment while an earlier order is unresolved.
