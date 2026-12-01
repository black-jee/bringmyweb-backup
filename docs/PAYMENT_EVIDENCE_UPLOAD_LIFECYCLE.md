# Payment evidence upload lifecycle

## Scope

This runbook describes the durable payment-screenshot upload path used by public eSports registration. It does not verify or capture a Razorpay payment; a screenshot remains evidence for organiser review, not proof of provider settlement.

## Upload state machine

- `pending`: durable intent committed before Storage I/O. Account deletion must wait while this state exists.
- `recorded`: Storage upload completed and `finish_payment_evidence_upload` committed the `payment_evidence` row.
- `cleanup_pending`: Storage returned a settled upload failure, a begin-intent response was uncertain but the endpoint confirmed Storage was never called, or an organiser removed a recorded screenshot. The cleanup worker checks for and removes any object before confirming the ledger transition.

If the begin-intent RPC response is lost, the endpoint calls `fail_payment_evidence_upload_before_storage` because Storage has not yet been invoked; this safely settles a possibly committed intent by its object path. A thrown/transport-uncertain Storage upload or an uncertain finalize RPC deliberately leaves the intent `pending`. Do not call the failure RPC merely because a finalize response was lost: the finalize transaction may already have committed. If the begin-intent RPC itself returns an uncertain error, `fail_payment_evidence_upload_before_storage` takes the same owner lock and only settles the intent because the endpoint has not yet issued any Storage request; it also removes the incomplete registration row. Settled upload failures remove the incomplete registration row while retaining the upload job until Storage cleanup is confirmed.

## Scheduled cleanup

The repository workflow `.github/workflows/payment-evidence-cleanup.yml` invokes the worker every six hours at minute 17 and supports manual dispatch. It has no push or pull-request trigger and serializes runs using a GitHub Actions concurrency group.

Required GitHub Actions repository secrets:

- `SUPABASE_URL`: the intended Testing001/target project URL.
- `SUPABASE_ANON_KEY`: public anon key used only as the Edge Function gateway `apikey` header.
- `PAYMENT_EVIDENCE_CLEANUP_TOKEN`: random secret with at least 32 characters, matching the worker's server-side Edge Function secret.

Never add `SUPABASE_SERVICE_ROLE_KEY` to GitHub Actions secrets for this workflow. The worker reads that key from its Edge Function environment only. The function must be deployed with `verify_jwt = false`; its independent high-entropy cleanup token is mandatory and compared in constant time.

The workflow will not execute on a draft PR branch merely because it exists there. The scheduled workflow becomes active only after it is present on the repository's default branch. Deployment, secret configuration, and live scheduling are separate release actions and require explicit approval.

## Stale pending upload recovery

Stale `pending` intents are never automatically converted to `cleanup_pending`. A request may have been accepted by Storage even when the caller lost its response.

To recover one:
1. Find the upload ID from the private upload-intent ledger and confirm it is older than the migration's 30-minute threshold.
2. Establish from request/worker telemetry or operator investigation that the Storage request has definitively finished and cannot still complete.
3. In the GitHub Actions UI, manually dispatch **Payment evidence cleanup**, supply that upload ID, and explicitly check `confirm_no_request_in_flight`.
4. The worker calls `resolve_abandoned_payment_evidence_upload`. The database rechecks age, state, and account-deletion coordination. It moves the intent to `cleanup_pending` and removes the incomplete registration row (the upload job retains the object path); after that step succeeds, the same workflow run invokes the ordinary cleanup worker to remove any object and confirm cleanup.

Each ordinary worker run also returns up to 25 stale intent IDs and creation timestamps as `stale_pending_intents`. The scheduled workflow prints this bounded inventory in its run log so an operator can investigate and, only after verifying the request is no longer in flight, dispatch an explicit recovery. It does not expose object paths or owner IDs in the workflow response and never auto-resolves these intents.

If step 2 cannot be established, do not confirm. Leave the intent pending and escalate for investigation. Account deletion intentionally remains blocked rather than risk losing an in-flight object.

## Organiser-initiated screenshot deletion

The delete endpoint removes the Storage object, then calls `mark_payment_evidence_upload_manually_deleted` before deleting the relational evidence row. The RPC takes the same per-owner advisory lock as upload and account-deletion operations. It moves a recorded ledger row to `cleanup_pending`, allowing the normal worker to remove any residual object and retire the ledger row. Legacy evidence without a lifecycle row remains deletable. If account deletion already owns the manifest, the endpoint preserves the relational record and returns a retryable response.

## Release checklist (not executed by this change)

- Apply reviewed migrations to Testing001 only after explicit approval:
  - `20261130094305_durable_payment_evidence_upload_lifecycle.sql`
  - `20261201090000_payment_evidence_manual_delete_lifecycle.sql`
- Deploy the updated `register-esports`, `delete-payment-evidence`, and `payment-evidence-cleanup-worker` Edge Functions to Testing001 only after explicit approval.
- Configure the three GitHub Actions secrets and the worker's `PAYMENT_EVIDENCE_CLEANUP_TOKEN` secret through approved secret-management steps.
- Confirm the worker function is deployed and protected by its token before enabling the workflow on the default branch.
- Run focused contract/PGlite tests only after separate approval.
- Inspect actual worker invocation and cron/workflow logs before claiming cleanup is operational.
- Do not use a real payment or modify Razorpay webhook configuration for these upload-lifecycle checks.
