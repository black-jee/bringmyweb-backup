# Site Studio database write-boundary inventory — Testing001, 30 Nov 2026

## Scope and safety

Read-only catalog inspection of Testing001 (`vctyqqzedytovfsayqae`) against the live PostgreSQL catalogs. This document is an inventory, not a migration plan or authorization to change permissions.

No schema, table, data, grants, policies, Storage, payment state, release flag, Edge Function, deployment, or migration ledger was changed. PR #2 remains draft/open/unmerged.

## Key result

The database currently has several independent classes of Site Studio writes. Existing owner/account-deletion guards and publication-entitlement gates do not establish that the complete schema has been approved and installed. The schema-readiness barrier must cover each write class at the database boundary, with Edge preflight as defense in depth.

A text search of the inspected function definitions found no references to `schema_is_ready` or `site_studio_server_write_ready`. This is a catalog-text scan, not proof that no equivalent contract exists under an unrelated name; no such dedicated predicate was identified in the earlier function inventory either.

## Owner workspace and publication writes

| Public entry point | Live implementation shape | Existing guard observed | Readiness implication |
|---|---|---|---|
| `create_site_draft` | Invoker wrapper to `private.create_site_draft_internal` | Internal checks auth, active-account/deletion barrier, package availability, document/name bounds | Gate the private internal function; wrapper alone is not sufficient |
| `save_site_draft` | Invoker wrapper to `private.save_site_draft_internal` | Internal checks auth, owner/draft/revision and active-account barrier | Gate private internal function |
| `publish_site_version` | Invoker wrapper to `private.publish_site_version_internal` | Internal checks auth, active-account barrier, project lock and revision/owner | Gate private internal function; preserve lock ordering |
| `unpublish_site` | Invoker wrapper to `private.unpublish_site_internal` | Internal checks auth, active-account barrier and project lock | Gate private internal function |
| `save_site_privacy_config` | Invoker wrapper to `private.save_site_privacy_config_internal` | Internal checks auth, owner and active-account barrier | Gate private internal function |
| `rename_site_project` | New owner-scoped SECURITY DEFINER RPC in PR source; not installed in live DB | Authenticated caller, owner match, active-account barrier, name bounds | Include in the final readiness contract and install bundle after review |

The owner-facing write functions currently rely on the active-account helper to serialize against account deletion. Do not replace or bypass that helper when adding schema readiness. Both checks must remain.

## Public visitor writes

The live database exposes these public wrappers to anon/authenticated callers:

- `submit_site_enquiry` → `private.submit_site_enquiry_internal`
- `submit_site_form` → `private.submit_site_form_internal`
- `submit_site_review` → `private.submit_site_customer_review`

The private implementations are SECURITY DEFINER and are executable by anon/authenticated. Their table triggers currently enforce publication/entitlement rules, but the inspected function bodies and trigger definitions do not reference a schema-install readiness predicate.

These visitor writes are not owner-account writes. They cannot rely on `private.is_active_account_for_write()`. If the approved schema contract is not ready, the internal mutation functions or their table triggers must reject these writes without leaking internal schema details. Keep public read functions distinct from write functions.

## Test payment and publishing-payment writes

Testing001 catalog inspection confirms service-role-only mutation RPCs for both payment lanes:

- `claim_site_test_payment_provider_request`
- `attach_site_test_payment_provider_order`
- `fail_site_test_payment_order`
- `mark_site_test_payment_order_provider_unknown`
- `complete_site_test_payment_order`
- `complete_site_test_payment_from_webhook`
- Corresponding legacy publishing-order helpers and finalizers:
  `claim_site_publishing_provider_request`,
  `attach_site_publishing_provider_order`,
  `fail_site_publishing_order`,
  `mark_site_publishing_order_provider_unknown`,
  `complete_site_publishing_order`,
  `complete_site_publishing_order_from_webhook`.

Authenticated checkout entry points are:
- `create_site_test_payment_order`
- `create_site_publishing_order`

The catalog also exposes checkout/context and reconciliation-context read RPCs. Read-only context functions should not be indiscriminately blocked if the data they return is safe, but they must not disclose private order/payment data to the wrong owner.

Every payment/order state mutation above needs a common database-side readiness check. Edge checks do not protect direct RPC calls. When readiness is false, webhook handlers must return retryable failure before finalization and must not acknowledge an event as completed; provider retry and later idempotent reconciliation must be tested. Keep Razorpay Test Mode and its separate lane flags unchanged.

The legacy publishing lane and Test Mode lane remain separate. Do not use a payment-lane approval flag as schema readiness.

## Asset delivery and maintenance RPCs

The catalog exposes the following service-role-only write functions:

- `reserve_site_public_asset_request_budget`
- `reserve_site_public_asset_bytes`
- `prune_site_public_asset_budget_windows`

The first two mutate rate/byte budget state and should require readiness before reservation. The pruning function is maintenance-only; it does not authorize asset delivery and can be treated as a narrowly scoped maintenance operation if it is needed while normal traffic is blocked. Confirm its caller and table effects before classifying it as an exemption.

The `site-public-asset` Edge Function must check readiness before entitlement/budget/Storage side effects and before private object reads. It must retain the existing delivery-enabled, entitlement, object-size, and bucket checks.

## Support, moderation and administrative operations

Live private SECURITY DEFINER mutation functions include:

- `create_my_site_customer_support_ticket`
- `add_site_customer_support_internal_note`
- `update_site_customer_support_ticket_status`
- `moderate_site_customer_review`

Public wrappers exist for selected support functions. These operations mutate customer support/review state and should be classified as normal Site Studio writes, not cleanup exemptions. Keep existing owner/platform-owner authorization checks.

Other public functions include `admin_send_site_expiry_reminder`, `mark_my_site_entitlement_notification_read`, and `enqueue_site_entitlement_notifications`. These are not equivalent to customer content writes. Their precise state changes and cron/admin callers must be inspected before deciding whether readiness should block them. Do not blanket-gate all functions merely because their names include `site`.

## Account-deletion and cleanup exemptions

The live catalog exposes `prepare_site_asset_deletion(uuid)` as service-role-only and advisory-lock-aware. The Edge Function `delete-account` and its durable cleanup workflow are safety-critical.

Do not block:
- account-deletion initiation/preparation;
- durable deletion-job progress/resumption;
- owner-scoped asset cleanup using the persisted cleanup manifest;
- narrowly scoped security repair needed to restore access controls.

These paths must remain available while ordinary Site Studio readiness is false. Their own authorization, durable job, idempotency, and ownership controls must remain intact. Do not use a broad “bypass readiness” parameter exposed to clients.

## Trigger inventory

The live `public.site_*` trigger inventory returned:

- `site_billing_trial_timestamps_immutable` BEFORE UPDATE on `site_billing_accounts` → `private.prevent_site_billing_trial_reset()`
- `site_enquiries_entitlement_gate` BEFORE INSERT on `site_enquiries` → `private.enforce_site_submission_entitlement()`
- `site_form_submissions_entitlement_gate` BEFORE INSERT on `site_form_submissions` → `private.enforce_site_submission_entitlement()`
- `site_billing_trial_on_first_publication` AFTER INSERT/UPDATE on `site_publications` → `private.create_site_billing_trial_on_first_publication()`
- `site_versions_privacy_publish_gate` BEFORE INSERT on `site_versions` → `private.enforce_site_form_privacy_publish_gate()`
- `site_versions_privacy_snapshot` AFTER INSERT on `site_versions` → `private.snapshot_site_form_privacy()`

The publication trigger is part of the first-publication/trial transaction. Any readiness check added to publication paths must preserve its transaction semantics and the existing publication → billing → project row-lock order. Do not add a second lock hierarchy in a trigger.

The enquiry/form triggers are a possible final database-level enforcement point for public submissions, but they are also entitlement guards. Preserve their current checks and add schema readiness as an independent condition; do not replace entitlement logic.

## Service-role direct table privileges

The prior live grant inventory confirmed table-level INSERT, UPDATE, DELETE, TRUNCATE on six Site Studio tables for `service_role`:

- `site_drafts`
- `site_enquiries`
- `site_package_releases`
- `site_projects`
- `site_publications`
- `site_versions`

The prior Edge source scan found reads of `site_projects`, `site_publications`, and `site_versions` in `site-public-asset`, and reads of `site_projects` in `billing-subscription-preflight`; no direct mutating `.from("site_*")` calls were observed in the 35 inspected Edge source files. That does not establish that no other service-role writer exists: admin scripts, package registration, cron, database triggers, manual operations and CI callers remain to be traced.

Do not revoke service-role DML broadly until each table has an explicit writer inventory and a supported RPC replacement. The existing PR source proposes a service-role privilege reduction for `site_publications`; that change remains uninstalled and requires separate isolated testing and review.

## Important interpretation of catalog scan

The scan showed existing active-account checks on draft create/save, privacy-config save, publish/unpublish, and support-ticket creation. It did not find those checks in the public visitor submission functions, review moderation, support-note/status mutation, payment helper/finalizer RPCs, asset budget reservations, or the first-publication trigger.

This is expected for some service-role/public operations, but it means a readiness contract cannot be implemented only by adding a check to the active-account helper. A separate private readiness guard must be invoked at the correct internal write boundary for each mutation class.

## Next safe implementation sequence

1. Trace every caller of each service-role RPC, including Edge Functions, scheduled jobs, admin paths and any app source outside `supabase/functions`.
2. Inspect the full definitions of each public wrapper and private internal function to establish whether it writes data and which lock/idempotency/provider guards must remain.
3. Add a private fail-closed readiness predicate backed by a migration-installed contract marker/fingerprint and structural assertions. The marker must be inaccessible to client roles; do not create a client-writable boolean.
4. Add readiness checks to core private owner mutation internals, visitor mutation internals/triggers, payment order/finalizer RPCs, and asset budget RPCs. Keep cleanup exemptions narrowly enumerated.
5. Add matching fail-closed Edge preflight to all payment/webhook/reconciliation/asset entrypoints. Preserve signature, Test Mode, owner JWT, internal reconciliation token, idempotency, and lock checks.
6. Test readiness false/true and absent/error cases at both RPC and Edge layers; test webhook retry after readiness becomes true; test deletion/cleanup during false readiness.
7. Reconcile migration collisions and missing migration provenance before preparing a single reviewed Testing001 installation bundle.

## Verification status

- Live Testing001 catalog scans: function names/signatures/ACLs, guard-token presence, and Site Studio trigger list inspected read-only.
- No dedicated schema-readiness guard was found in the inspected function definitions.
- No code migration, SQL, privilege, policy, data, Storage, payment, environment, or deployment change was made.
- This is not a complete proof of all callers or all mutation behavior; source and cron/admin caller tracing remains pending.
- No PostgreSQL/PGlite or Edge runtime tests were run in this continuation.
