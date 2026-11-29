# Site Studio Edge write-entrypoint readiness audit — 29 Nov

Status: source inspection only. No Edge Function was deployed or invoked against a live project.

## Finding

The repository currently has no shared server-side Site Studio schema-readiness contract referenced by the Edge Functions inspected. In particular, none of the payment order, verification, webhook, or reconciliation entrypoints references a schema-installation readiness RPC or equivalent fail-closed environment contract. Existing gates are payment-lane/business-approval gates, not proof that the target database schema has been installed and reconciled.

This is a release blocker because frontend build gating is not a server-side authorization boundary. A direct authenticated or privileged Edge Function request can bypass the UI gate and reach the function's own existing gates.

## Entry-point inventory

| Edge Function | Current guard / behavior | Missing schema-ready check |
|---|---|---|
| `create-site-publishing-order` | Five legacy billing approval flags; `RAZORPAY_MODE=test`; user JWT; authenticated checkout RPC; service-role provider-order helper RPCs | Yes |
| `verify-site-publishing-payment` | Same five billing approval flags; Test Mode; user JWT; authenticated order-context RPC; service-role legacy finalizer | Yes |
| `razorpay-order-webhook` | POST, Test Mode, webhook signature; service-role legacy webhook finalizer | Yes |
| `reconcile-site-publishing-order` | Test Mode, service-role bearer + reconciliation token; privileged context/attach/finalize RPCs | Yes |
| `create-site-test-payment-order` | `DIMW_TEST_PAYMENT_LANE_ENABLED=true`; Test Mode; user JWT; authenticated checkout RPC; service-role provider-order helper RPCs | Yes |
| `verify-site-test-payment` | Test-lane flag; Test Mode; user JWT; authenticated order-context RPC; service-role canonical finalizer | Yes |
| `razorpay-test-order-webhook` | Test-lane flag; Test Mode; webhook signature; service-role canonical webhook finalizer | Yes |
| `reconcile-site-test-payment-order` | Test-lane flag; Test Mode; service-role internal bearer or user JWT plus reconciliation token; privileged context/attach/finalize RPCs | Yes |
| `site-public-asset` | Service role; DB delivery-enabled predicate; Preview entitlement predicate; atomic request and byte budget RPCs; then reads project/publication/version and Storage | It checks delivery and entitlement, but not the distinct schema-installation readiness contract |
| `delete-account` | Durable account-deletion workflow and service-role cleanup | Must remain available during schema-not-ready state; do not block account deletion cleanup |

The legacy public publishing lane is separately gated by the five billing approval flags and Test Mode. Those flags must not be repurposed as schema readiness.

The Test Mode lane is intentionally independent of live billing approval and public entitlement release. Keep `DIMW_TEST_PAYMENT_LANE_ENABLED` and the Testing001 database Test Mode setting unchanged. Schema readiness must be a separate gate, not a reason to disable Test Mode.

## Required server-side contract

Before any live schema setup is approved, design one private, fail-closed readiness predicate, e.g. `private.site_studio_schema_is_ready()`, backed by a private singleton release-control row that defaults to not ready. The record should identify the exact approved migration-set generation/fingerprint and approval evidence. Do not expose a public client-writable readiness flag.

Enforcement requirements:

1. **Authenticated DB RPCs:** every Site Studio write RPC must reject when readiness is false, including checkout/order creation, provider association/reconciliation, payment finalization, draft/version/publication mutations, enquiry/inbox updates, and privileged helper RPCs reachable by service-role Edge callers.
2. **Direct DML:** RLS and grants must not allow authenticated writes to bypass the readiness predicate. Service-role writers bypass RLS, so inventory each one and route through guarded SECURITY DEFINER RPCs or explicitly guarded service-role application entrypoints.
3. **Storage:** authenticated insert/update/delete policies must include readiness as well as the existing owner/project and account-deletion barriers. Keep cleanup deletion available where required for account deletion.
4. **Edge Functions:** check readiness before side effects in all Site Studio payment entrypoints listed above, including webhooks and reconciliation. The database RPC must independently enforce readiness because Edge checks alone are not sufficient.
5. **Public asset proxy:** check the same readiness predicate before delivery/budget/storage work, in addition to the current delivery-enabled and Preview entitlement checks.
6. **Frontend:** retain the current build-time production-schema gate as defense in depth, never as the sole enforcement point.

## Required behavior when not ready

- Return a generic fail-closed response (503 for Edge entrypoints) before creating provider orders, changing order state, finalizing payments, reserving asset budgets, or reading private Storage.
- Webhook events that arrive while not ready must not be falsely acknowledged as finalized; use the existing retry-safe event/reconciliation contract and test provider retry behavior.
- Keep account deletion and its cleanup path operable.
- Do not silently flip readiness on during migration installation. Schema installation and readiness activation are separate approvals.
- Do not change Test Mode or payment-lane configuration.

## Test requirements

- Test every authenticated and service-role RPC with readiness false and true.
- Test Edge direct calls (JWT, webhook signature, reconciliation bearer) with readiness false and assert zero provider calls, no DB mutation, no budget reservation, and no Storage read.
- Test webhook retries after readiness becomes true without duplicate finalization.
- Test account deletion while readiness is false.
- Test RLS direct DML and Storage operations under both readiness states.
- Test that no client role can mutate the readiness record or execute a setter.
- Verify exact migration-set fingerprint and approval evidence before activating readiness.
- Include concurrency tests with account deletion, expiry, checkout, and finalization.

## Explicit non-actions

- No environment variable or Edge secret was read or changed.
- No Edge Function was deployed or invoked.
- No database migration, RLS policy, grant, Storage operation, cron job, payment operation, or release flag was changed.
- Test Mode remains enabled.
