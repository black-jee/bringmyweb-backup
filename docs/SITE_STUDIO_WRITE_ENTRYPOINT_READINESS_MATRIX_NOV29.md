# Site Studio write-entrypoint readiness matrix — 29 Nov 2026

Status: source-only audit of branch `fix/razorpay-testing001-preview-cors`. No Edge Function was invoked or deployed. No secrets were read. No database or hosted configuration was changed.

## Scope and method

Inspected the current branch source for eight payment/order entrypoints and the public asset proxy. The review distinguishes:
- provider/payment-mode gates;
- caller authentication and reconciliation-token gates;
- business/entitlement RPC checks;
- an independent schema-installation readiness barrier.

A check in one category must not be treated as proof of another.

## Entry-point matrix

| Entry point | Existing relevant gates | Separate schema-installation readiness check |
|---|---|---|
| `create-site-test-payment-order` | Test lane env flag, Razorpay test mode, Bearer token validated with Supabase Auth, project/owner checks | Not present in inspected source |
| `verify-site-test-payment` | Test lane env flag, Razorpay test mode, Bearer token validated with Supabase Auth, payment/order verification | Not present in inspected source |
| `razorpay-test-order-webhook` | Test lane env flag, Razorpay test mode, webhook signature, service-role RPC caller | Not present in inspected source |
| `reconcile-site-test-payment-order` | Test lane env flag, Razorpay test mode, service-role + private reconciliation token for internal path or authenticated user path | Not present in inspected source |
| `create-site-publishing-order` | Five billing approval env flags, Razorpay test mode, Bearer token validated with Supabase Auth, project/owner checks | Not present in inspected source |
| `verify-site-publishing-payment` | Five billing approval env flags, Razorpay test mode, Bearer token validated with Supabase Auth, provider verification | Not present in inspected source |
| `razorpay-order-webhook` | Razorpay test mode, webhook signature, service-role RPC caller | Not present in inspected source |
| `reconcile-site-publishing-order` | Service-role + private reconciliation token, Razorpay test mode | Not present in inspected source |
| `site-public-asset` | Service-role proxy, entitlement/delivery and reservation RPCs, object-size and bucket checks | Separate schema-installation readiness check not present in inspected source |

The source audit found no use of the frontend build-time `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY` flag in these handlers. That is appropriate insofar as a Vite build variable is not a server authorization boundary, but it leaves the independent server-side readiness contract unimplemented in these handlers.

## Security implications

1. The payment-mode flags only constrain which payment lane is active; they do not prove that the schema, RPCs, constraints, grants, or policies required by that lane are installed.
2. Webhooks and internal reconciliation use service-role credentials. They must fail closed on schema-not-ready even though they do not have an end-user session.
3. The asset proxy can be called independently of the frontend workspace gate. Its existing delivery/entitlement checks are useful but are not equivalent to a complete installation barrier.
4. Do not disable Test Mode to make the banner disappear. Do not infer live Edge environment values from database settings or frontend variables.

## Recommended readiness contract (design only)

Implement a server-owned, fail-closed readiness predicate in the database, with a stable RPC contract such as `private.site_studio_server_write_ready()` exposed only through a narrowly scoped service-role-only wrapper (or an equivalent secure design). The contract should:
- return false when required schema version/object/grant invariants are absent;
- be independent from payment lane flags and public-entitlement activation;
- be checked before any payment/order mutation, webhook finalization, reconciliation mutation, asset reservation, or privileged publication write;
- remain available for account-deletion and safety/repair paths that must work while ordinary Site Studio writes are blocked;
- avoid exposing detailed schema inventory to anon/authenticated callers;
- fail closed on missing RPC, timeout, malformed response, or database error;
- have a tested allowlist of explicitly exempt recovery operations rather than a broad bypass.

The readiness predicate must not be a manually toggled boolean that can be set true while prerequisites are absent. Prefer derived checks against a reviewed schema-contract/version marker and required objects/privileges. Any marker installation must itself be part of the approved migration bundle.

## Required tests before implementation is accepted

- Each of the nine handlers returns a closed response when readiness RPC is absent, false, errors, times out, or returns malformed data.
- Each handler continues only when readiness is true and its existing independent auth/provider/payment-mode gates also pass.
- Webhook signature validation remains mandatory; readiness must not replace signature validation.
- Reconciliation internal token validation remains mandatory; readiness must not replace operator authentication.
- Account deletion, deletion-job resumption, and required security repair remain available when ordinary write readiness is false.
- No secret or internal schema detail appears in responses/logs.
- A real disposable PostgreSQL replay verifies the readiness predicate's positive and negative cases; edge runtime tests verify every caller.
- A two-session test checks readiness during installation/partial rollout and proves no write slips through before the final contract is ready.

## Explicit non-actions

No source handler was changed by this audit. No readiness flag or secret was read. No SQL was applied. No Edge Function was invoked or deployed. No payment operation, CI run, deployment, or merge occurred.

## Next safe step

Inventory every DB RPC and direct table/storage write reached by these handlers, then design a single readiness wrapper and exhaustive fail-closed tests. Implement only in source after confirming the intended recovery-path exemptions; request explicit approval before applying any migration to Testing001.


## Database RPC and privileged access inventory

The same source pass mapped the functions called by each entrypoint. These are the critical points where the future readiness check must be enforced or where an already-enforced database-level guard must be proven.

### Test payment lane

- Checkout: `create_site_test_payment_order` (user JWT); service-role follow-ups `claim_site_test_payment_provider_request`, `fail_site_test_payment_order`, `mark_site_test_payment_order_provider_unknown`, `attach_site_test_payment_provider_order`.
- Browser verification: `get_site_test_payment_order_verification_context` (user JWT; exact source function name should be verified against the current full file during implementation), then `complete_site_test_payment_order` (service role).
- Webhook: `complete_site_test_payment_from_webhook` (service role).
- Reconciliation: `get_site_test_payment_order_reconciliation_context` (internal service role) or `get_my_site_test_payment_reconciliation_context` (user JWT); then `attach_site_test_payment_provider_order` and `complete_site_test_payment_order` (service role).

### Legacy publishing payment lane

- Checkout: `create_site_publishing_order` (user JWT); service-role follow-ups `claim_site_publishing_provider_request`, `fail_site_publishing_order`, `mark_site_publishing_order_provider_unknown`, `attach_site_publishing_provider_order`.
- Browser verification: `get_site_publishing_order_verification_context` (user JWT; verify exact name against source before coding), then `complete_site_publishing_order` (service role).
- Webhook: `complete_site_publishing_order_from_webhook` (service role).
- Reconciliation: `get_site_publishing_order_reconciliation_context`, then `attach_site_publishing_provider_order` and `complete_site_publishing_order` (service role).

### Public asset proxy

- Feature/delivery gate: `site_public_asset_delivery_is_enabled`.
- Preview entitlement: `site_project_has_preview_entitlement`.
- Budget writes: `reserve_site_public_asset_request_budget` and `reserve_site_public_asset_bytes`.
- Project/publication/version metadata is read through service-role table queries (`site_projects`, `site_publications`, `site_versions`); object metadata/download uses service-role Storage access in the private and legacy buckets.

### Enforcement design consequence

A single Edge-side preflight alone is insufficient: a direct caller with a valid JWT or service-role path could invoke a mutating SECURITY DEFINER RPC without passing through the Edge Function. The final invariant must therefore be enforced inside every relevant database write boundary (or through a common private guard called by those RPCs), with Edge preflight as defense in depth. For the service-role RPCs, do not assume RLS protects the mutation. Enumerate every direct writer and test its guard.

Do not add a blanket readiness guard to account deletion, deletion-job resumption, or narrowly scoped repair functions needed to restore security. Classify those exemptions individually and require explicit tests.
