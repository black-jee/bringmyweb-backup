# Production launch audit — 2026-12-05

Decision: NO-GO pending functional acceptance. This is an evidence checkpoint, not a completed release.

## Verified observations
- Testing001 `vctyqqzedytovfsayqae` and Production `gttcbcmwibafbvkebhhh` accessible and healthy.
- Production has 34 migration records and two deployed Edge Functions; Testing001 has 24 active functions.
- Core site tables have RLS enabled; inspected private payment and support tables deny direct client SELECT.
- Production private asset bucket exists. Testing001 also has a public legacy asset bucket; review usage before changes.
- Production lacks same-named Testing001 upgrade quotation, combined payment history, refund review and problem-report RPCs. Verify equivalent functionality before migrations.
- `create-site-publishing-order`, `verify-site-publishing-payment`, `reconcile-site-publishing-order`, and `razorpay-site-publishing-webhook` explicitly require test mode. Do not simply deploy with live credentials or remove merchant approval gates.
- Shared pricing matches ₹300/30 days, ₹700/90 days, ₹1200/180 days and 24-hour trial.
- Vercel build guard requires private assets, Production URL matching and disabled test payment lane in Production.
- Preview deployment `c69ae85231aab4c94fcc1561cbdffc857183adfd`; audited branch head `6d9c60cc31194175a072189b4409dc85f9cc68c6` differs by a test-only commit. No associated push, pull_request or workflow_dispatch runs returned for that head.
- README and UJJWAL.md contain stale branch/deployment references; confirm canonical target before deployment.

## Ordered acceptance gates (all open)
1. Confirm canonical deployment project, exact release commit and merchant authority, terms and tax approvals.
2. Review privileged RPC bodies, effective PostgREST exposure, Storage policies, cross-account denial and cron.
3. Implement isolated live checkout, verification, webhook and reconciliation with mode-bound credentials and evidence; retain test safeguards.
4. Review Production parity for account-wide trial, upgrades, payment history, refund review, support and account deletion. Prepare additive reviewed migrations only.
5. Validate disposable PG17/PGlite replay, concurrency, idempotency, late capture and payment recovery; run consolidated CI.
6. Verify Testing001 browser journey: signup, dashboard, editor, trial, paid checkout, cancellation, upgrade, renewal, republish, expiry, billing and support.
7. Deploy verified Preview; confirm environment isolation and smoke tests.
8. Apply validated Production migrations and functions, configure server secrets and verify merchant release gates; no data reset or deletion.
9. Deploy approved Production release and run authorized smoke tests, including live payment only after merchant readiness. Record rollback and monitoring evidence.

No runtime code or database changes are represented by this documentation checkpoint. Do not count these acceptance gates as passed until evidence is recorded.
