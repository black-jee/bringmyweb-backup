## Testing001 deletion Edge deployment verified

- Continued after owner approval in context; target vctyqqzedytovfsayqae only. Preflight confirmed migration 20261207042854 installed, zero R2 reservations and zero deletion jobs. Both prior hosted packages inspected, versions delete-account 21 and manage-user-accounts 19, JWT required. Deployed exact pinned source from full green build 47750622553 / ef81365, using b9788ae documentation checkpoint. No payment function changed.
- delete-account v22 ACTIVE, JWT true, all 6 uploaded files matched retrieved hosted contents. Bundle SHA256 9fe9e656563b339db4aa75c94c3873d8299527aa909697735848235310b400dc. manage-user-accounts v20 ACTIVE, JWT true, all 4 uploaded files matched retrieved hosted contents. Bundle SHA256 e68aac7aec8a5a3e8f612a00beba59923dd79f228bce2745b46728e6a48e2883.
- Post-deploy database check: zero R2 reservations, zero deletion jobs, migration prerequisite present. No account deletion invoked, no new hosted HTTP invocation or authenticated disposable-account acceptance performed. Old hosted source inspected before change, but no separate persistent rollback bundle created in this checkpoint. Existing CI account-deletion and Deno entrypoint results remain verified. Missing/invalid token HTTP smoke still needed.
- No Worker configuration or secrets changed, no R2 release flags enabled, no Vercel deployment, no Production changes. Next gates: non-destructive post-deploy HTTP smoke, real isolated R2 provider race and retention checks, secure Worker setup, full browser acceptance, Preview release. Vercel Hobby commercial eligibility unresolved.


---

# Testing001 deletion-gate release checklist — 2026-12-07

## Evidence
- Build candidate ef81365ff1e2c111bf27d3a09de38982c71d222d, successful full validation run https://github.com/black-jee/bringmyweb-backup/actions/runs/47750622553.
- Actual logs: Site Studio 1455/1455; focused R2 Node 130/130; R2 Deno 39/39; account deletion 25/25; other Deno stages 8/8, 5/5, 3/3, 16/16. Vite build succeeded. Manifest checks and six hosted anonymous HTTP checks passed. Previous isolated PG17 replay run 47749265204 passed all six stages. Browser acceptance and real R2 race tests are not covered by these results.
- Testing001 only: vctyqqzedytovfsayqae. SQL prerequisite 20261207042854_r2_preview_validated_read_cleanup_session_receipts is installed and verified at prior checkpoint.
- Cloudflare live settings read-only confirmed ASSETS binding to bringmyweb-assets-preview; R2_UPLOAD_ENABLED=false; no secret bindings; public workers.dev and preview URLs disabled. Current Worker is not the full release candidate. Do not activate uploads.

## Exact pending Edge packages
### delete-account
- Observed current hosted version: 21 (recheck before deploy); JWT required.
- Entry: supabase/functions/delete-account/index.ts
- `supabase/functions/delete-account/index.ts` — `b33bf1b6f911d890f10aea93b56b6222177ecf26`
- `supabase/functions/_shared/request-body.ts` — `4862b00c0026e4031589e7eef62107e2305bb718`
- `supabase/functions/_shared/site-publishing-cors.js` — `08b01f398e2a4cdd85a80cc65b74190e07328813`
- `supabase/functions/_shared/account-deletion.ts` — `e03ff1a246bd76850c2882cd46d8494d43b53bd4`
- `supabase/functions/_shared/recent-sign-in.ts` — `95170309255eaad19c125d0b6a5eec6f67d5e247`
- `supabase/functions/_shared/r2-deletion-gate.mjs` — `8555b77689d9cce6030e36789988e4d9e7fa22cd`

### manage-user-accounts
- Observed current hosted version: 19 (recheck before deploy); JWT required.
- Entry: supabase/functions/manage-user-accounts/index.ts
- `supabase/functions/manage-user-accounts/index.ts` — `752ac3e99f79d039e2e0660b2927c9424876b352`
- `supabase/functions/_shared/request-body.ts` — `4862b00c0026e4031589e7eef62107e2305bb718`
- `supabase/functions/_shared/account-deletion.ts` — `e03ff1a246bd76850c2882cd46d8494d43b53bd4`
- `supabase/functions/_shared/r2-deletion-gate.mjs` — `8555b77689d9cce6030e36789988e4d9e7fa22cd`

## Release order
1. Obtain deployment authorization; verify target project, current hosted versions, installed migration and no R2 uploads/reservations. Capture current hosted source bundles for rollback (no account deletion or data reset).
2. Deploy only the two pinned deletion packages, preserving JWT verification and exact relative import layout. No payment function change. Retrieve deployed files and verify content against pinned candidate and verify JWT settings.
3. Check missing-token / invalid-input HTTP rejection with non-destructive synthetic requests. Do not delete existing accounts to test. Empty-manifest behavior is covered by the CI mocks; hosted authenticated account deletion requires an explicitly approved disposable test identity.
4. Keep Worker URL, uploads, owner/public reads, cleanup and permanent fencing disabled pending actual storage concurrency and retention validation, exact secure secret configuration and browser acceptance. No production changes.
5. Preview release is separate from these Edge updates; use the verified application candidate with R2 feature flags off until those prerequisites pass. Commercial hosting eligibility remains a public-launch blocker (Vercel Hobby).
