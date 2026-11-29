# Site Studio Render Test Failure — 30 Nov 2026

## Observed failure

Render deployment `dep-dc68pvmq1p3s73d59e50` checked out commit `37a0763cc45a23c4e33860601c35ad4e65c2cd5a` and failed in `tests/site-studio/test-mode-payment-ledger-pglite.test.ts`.

The SQL runtime suite reported 11 passed / 1 failed. The error was:

`duplicate key value violates unique constraint "site_test_payment_one_open_intent_uidx"`

The prior change isolated the lane-disabled fixture, but the remaining collision was elsewhere in the same test: the deliberately malformed created/pending order with a pre-populated provider payment ID remained open after the expected rejection, and the following Preview-readiness fixture inserted another open order for the same project.

## Source-only correction

Commit `07e727ae44cf4ea9c743fb097fc9221110fdf580` changes the artifact-guard fixture to use its own disposable project (`artifact-guard-site`). The readiness-gate fixture remains on the original project. The unique index and payment logic are unchanged.

## Verification status

- The source edit is committed to `fix/razorpay-testing001-preview-cors`.
- The correction has **not yet been executed** by Render or CI.
- No new Render deployment was triggered for this correction.
- No Supabase migration, live database write, Edge Function deployment, Storage change, Production setting change, or Production deployment was performed.
- PR #2 must remain draft/open/unmerged.

## Next validation

Run the existing Render free preview build only after explicit deployment approval. Confirm the SQL runtime suite, full build, and route smoke checks. Do not interpret a successful static-site build as proof that Testing001/Production schema, payment Edge Functions, Storage policies, or readiness gates are live and correct.
