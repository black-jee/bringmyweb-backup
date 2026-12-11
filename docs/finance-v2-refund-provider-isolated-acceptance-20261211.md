# Isolated refund provider acceptance — decision record
2026-12-11. Testing001 only. Global release remains closed. No deploy or provider operation is authorized by this document.

## Avoid circular readiness
The current general release requires all readiness flags, including provider acceptance, before exposing refund intake or execution. Do not mark provider acceptance true simply to test it. Do not add a broad owner bypass to private.finance_v2_require_refund_release(): it also gates unrelated customer, affiliate and email operations.

## Smallest safe acceptance scope
Use a dedicated new disposable test customer, one newly captured and fulfilled Test Mode order, and an actual verified owner AAL2 session. Avoid the two historical unresolved orders. Use the project's own Test Mode credentials, never the unrelated connected account or Live Mode. Prefer an isolated disposable environment if an existing authorized one can be used; otherwise a reviewed temporary acceptance lane must be exact order/customer/owner scoped, time bounded, capped to the test capture, disabled by default and separately authorized. No global readiness flag changes. The lane is not a commercial customer feature.

If implementing a scoped lane on Testing001, use dedicated RPCs that call the same private request, decision, prepare and claim functions only after independently checking the exact scope. Every mutating RPC must recheck scope under the same account/project locks as the existing private writer. Do not change general release gating. Preserve the old payout fence after a test request exists; account for this before selecting an acceptance environment. Do not allow arbitrary refunds, payout, email or access to another customer's records. Recovery/finalization must remain possible for an already committed test attempt after expiry, based on its durable permit and provider evidence; do not resubmit. Do not install a second overlapping permanent refund workflow merely for testing.

## Acceptance evidence
- Preflight read-only owner readiness and historical order diagnostics with actual project's provider credentials. Reconcile both historical reserved orders separately; not-found from an unverified account is not cancellation evidence.
- With explicit deployment approval, deploy exact reviewed Testing001 Edge Function and Preview only. Retain JWT verification, existing functions and test credentials. Global execution and email flags remain closed until a reviewed isolated acceptance setup exists.
- Capture via genuine test checkout, then independently verify payment and provider order. Use actual checkout consent/terms in an isolated environment. Validate genuine customer and owner sessions, MFA rejection, partial approval, duplicate permit prevention, normal refund POST, independent GET recovery, partial retained access, final full refund, no second POST after ambiguity, notifications and retained records. Check mobile and desktop. Do not simulate actual provider acceptance using SQL claims.
- Test referral/commission hold/recovery through isolated synthetic or matured test acquisitions; never age real customer records to satisfy maturity. Test sink email delivery separately. Brevo acceptance is not proof of inbox delivery.
- Save provider evidence references, sanitized test results, exact source commit, environment and session boundaries. No secrets or raw sensitive provider/customer payloads in repo.
- Close acceptance scope and recheck global release remains disabled. Never assume rollback of database records reverses provider activity.

## Provider contract verification
Razorpay normal refund idempotency: https://hdfcbank-collectnow-docs.razorpay.com/api/refunds/normal-refunds-idempotent/ (X-Refund-Idempotency); normal refund API https://hdfcbank-collectnow-docs.razorpay.com/api/refunds/create-normal/ (receipt). Brevo transactional send https://developers.brevo.com/reference/send-transac-email (headers.IdempotencyKey and messageId). The implemented request shapes match these documented fields; this is documentation verification, not execution or account-specific validation.

## Explicit limitation
No isolated real-provider acceptance environment has been provisioned, and no scoped bypass has been installed. This is a reviewed decision record, not a readiness assertion. A safe deployment and genuine authenticated test session are the next dependencies. Production, real refunds and bank payouts are out of scope.
