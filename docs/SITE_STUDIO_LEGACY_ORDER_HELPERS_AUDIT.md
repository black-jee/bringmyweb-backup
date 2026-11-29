# Site Studio legacy publishing order helpers — Testing001 audit

**Audit date:** 2026-11-29  
**Environment:** Supabase Testing001 only (`vctyqqzedytovfsayqae`)  
**Method:** Read-only inspection of installed PostgreSQL function bodies, ACLs, and previously inspected active Edge callers. No database or configuration changes.

## Installed helper RPCs and ACLs

The following functions are SECURITY DEFINER with empty `search_path`. Their live EXECUTE grants are restricted to `service_role` and `postgres`; no `anon`, `authenticated`, or PUBLIC EXECUTE grant was present:

- `claim_site_publishing_provider_request(uuid)`
- `attach_site_publishing_provider_order(uuid,text)`
- `fail_site_publishing_order(uuid)`
- `mark_site_publishing_order_provider_unknown(uuid)`
- `get_site_publishing_order_reconciliation_context(uuid)`
- `complete_site_publishing_order(text,text,integer,text)`
- `complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)`

The user-facing `create_site_publishing_order(uuid,text,uuid)` is separately executable by `authenticated`, `service_role`, and `postgres`. It derives owner from `auth.uid()` and rejects a null user; a service-role-only invocation without an end-user JWT therefore fails closed at this guard.

## Helper behavior and gaps

- **Claim:** changes a `pending` row to `requesting` and stamps `provider_request_started_at`. It updates by order ID and state only; no owner lookup, per-user advisory lock, or project lock.
- **Attach:** changes a `requesting` or `provider_unknown` row with no provider ID to `created`, or accepts an exact provider-order replay for `created`/`paid`. It updates by order ID/state only; no user/project lock.
- **Fail:** only changes `requesting` to `failed` when provider ID and paid timestamp are null. This appropriately avoids treating an ambiguous provider request as a definite failure, but has no user/project lock.
- **Mark unknown:** changes `requesting` or `pending` to `provider_unknown`; no user/project lock.
- **Reconciliation context:** after a two-minute timeout changes stale `requesting` to `provider_unknown`, then returns `provider_unknown`/`created` rows. It does not acquire user/project locks or recheck Auth/deletion state.
- **Finalizer/webhook:** the finalizer locks the private order row and then upserts billing. The webhook RPC first inserts/locks its event row and then calls that finalizer. Neither participates in the shared user → project lock hierarchy documented for the newer Test Mode lane.

The restricted ACLs materially reduce exposure: these helper functions are not callable by ordinary browser roles. The active Edge Functions are the privileged callers, so their service-role credentials and reconciliation/webhook gates remain security boundaries. However, restricted ACLs do not make the mutation protocol concurrency-safe or deletion-aware.

## Active caller relationship

The active legacy publishing path consists of:

- `create-site-publishing-order` v13 — authenticated order creation and provider-order request workflow.
- `verify-site-publishing-payment` v14 — authenticated checkout verification, then service-role finalization.
- `razorpay-order-webhook` v10 — provider webhook, Test Mode gate, then webhook RPC/finalizer.
- `reconcile-site-publishing-order` v11 — service-role plus separate reconciliation-token gate, Test Mode gate, then reconciliation context/finalizer.

These are deployed Testing001 versions. Environment secret values were not inspected; the existence of the deployed functions does not prove the feature gates are open. No Razorpay API calls or payment operations were performed.

## Assessment

**The legacy publishing ledger has several privileged mutation entry points that bypass the proposed unified lock protocol.** The order-state helpers do not themselves mutate billing/publication rows, but their transitions can race with reconciliation and finalization; the finalizer is the direct billing writer. The webhook path serializes duplicate event IDs, but it still calls the order-first legacy finalizer and does not acquire owner/project serialization.

This reinforces the prior legacy-finalizer release blocker. The newer Test Mode migration cannot be treated as a complete lock-protocol migration while these legacy functions and callers remain active.

## Remediation before any legacy-lane activation

1. Keep the legacy lane's checkout/webhook/reconciliation release gates closed until its full state machine is reviewed and concurrency-tested.
2. If retaining the lane, make each privileged helper validate that the order, owner and project relationship is internally consistent. Ensure only the expected service workflow can mutate each transition.
3. Establish one lock contract for the full lifecycle: resolve immutable order owner/project, acquire the per-user deletion advisory lock, recheck Auth/deletion state, acquire the shared project advisory lock, then lock ledger/entitlement rows in a documented order.
4. Ensure webhook processing and reconciliation use the same finalization contract and idempotency rules. Preserve duplicate-event collision detection and do not convert ambiguous provider outcomes into failures.
5. Add disposable PostgreSQL state-transition tests and real two-session concurrency tests for claim/attach vs reconcile, duplicate webhook delivery vs reconcile, account deletion vs finalization, and finalization vs expiry.
6. Reinspect live function bodies, ACLs, and Edge versions after an explicitly approved migration/deployment. Do not apply SQL or deploy changes without explicit approval.

## Change record

- Read-only Testing001 SQL inspection only.
- No database rows, grants, functions, cron jobs, secrets, environment variables, or Edge Functions changed.
- No payment, webhook replay, CI, deployment, or merge initiated.
- PR #2 remains draft/open/unmerged.
