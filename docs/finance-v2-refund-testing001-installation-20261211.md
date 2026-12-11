# Testing001 refund installation — 2026-12-11

## Installed checkpoint
- Target Testing001 only: vctyqqzedytovfsayqae.
- Exact validated source: 30be8ee90740785586b7d7c2c04acc81cc9b6dc8.
- CI [48833746513](https://github.com/black-jee/bringmyweb-backup/actions/runs/48833746513): success.
- Supabase migration ledger: 20261211171501 / finance_v2_refund_closed_gate_testing001.
- The 19 modules from the source installation manifest were applied in one migration after a successful rollback-only rehearsal. The migration had baseline checks (5 orders, 2 reserved, 0 refunds, 0 open withdrawals), 3-second lock timeout, 45-second statement timeout, temporary before-state comparison of publishing entitlement and checkout state, and closed-release/ACL/history assertions. All readiness flags remain false.
- No automatic deployment or Production installation. The Testing001-only proposal files remain outside the generic production migration directory deliberately.
- Existing fulfillment function fingerprint after installation: 7b0aac32c49c3b0e2345a9a59c58088d (old: 3184a315836e788692f1e3b6fe35ae0f).

## Independently verified after installation
- 5 existing orders, 2 reserved, zero verified refunds, zero refund requests, zero policy acceptances, zero email attempts and zero net withdrawal receipts.
- All 18 scoped ledger tables (17 new and 1 pre-existing refund ledger) have RLS enabled; direct table-access checks found zero exposed tables.
- Anonymous execution denied for the nine sampled public entrypoints. Service-only recovery and email claim/result entrypoints denied to authenticated users. Intended authenticated entrypoints granted.
- Actual authenticated-role closed-gate calls for intake, owner queue and refund submission claim rejected with finance_v2_refund_release_closed (rollback-only synthetic probes).
- Security advisor: RLS enabled/no policies INFO (intentional private deny-direct-access model); authenticated security-definer executable WARN for authorized RPC entrypoints. These are not a blanket security clearance; retain role checks and actual authenticated acceptance as release requirements.
  - https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
  - https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable

## Still closed / not accepted
- No provider endpoint deployment or flags enabled, no Preview deployment, no actual refund, payout, or email sent.
- Two pre-existing reserved orders require reconciliation using the exact project's Razorpay Test Mode account. Do not cancel based on connector not-found.
- Provider payment/refund/recovery acceptance, owner and customer browser acceptance, legal policy and retention review, legacy payout cutover, and actual delivery verification remain prerequisites. No production changes permitted.
