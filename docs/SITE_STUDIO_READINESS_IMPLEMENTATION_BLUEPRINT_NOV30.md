# Site Studio readiness implementation blueprint — verified write boundaries

Date: 30 Nov 2026
Target: Testing001 only (`vctyqqzedytovfsayqae`)
Status: implementation blueprint, not SQL. All observations below came from read-only catalog/function inspection and branch source review.

## 1. Confirmed implementation boundaries

### Owner workspace mutation chain

| Exposed RPC | Internal mutation | Required check location |
|---|---|---|
| `public.create_site_draft(text,text,text,integer,jsonb)` | `private.create_site_draft_internal(text,text,text,integer,jsonb)` | private function before package lookup/insert; wrapper remains invoker |
| `public.save_site_draft(uuid,bigint,text,text,integer,jsonb)` | `private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb)` | private function before update |
| `public.save_site_privacy_config(uuid,text,text,jsonb)` | `private.save_site_privacy_config_internal(uuid,text,text,jsonb)` | private function before draft lock and upsert |
| `public.publish_site_version(uuid,bigint)` | `private.publish_site_version_internal(uuid,bigint)` | private function before draft lock/version/publication writes |
| `public.unpublish_site(uuid)` | `private.unpublish_site_internal(uuid)` | private function before publication/project writes |
| `public.rename_site_project(uuid,text)` | direct project UPDATE inside SECURITY DEFINER RPC | new guard must be added to this function too |

The five wrappers are SQL SECURITY INVOKER functions which delegate to private SECURITY DEFINER functions. The private internals currently enforce authentication and `private.is_active_account_for_write()`, but do not enforce schema readiness. The readiness predicate must be additive; do not replace the active-account helper because it serializes against deletion.

For create/save/publish/unpublish, place the readiness check after basic authentication validation but before any mutation and before taking row locks where practical. For operations that must acquire the user deletion lock first, preserve the established user-lock-before-project/order-lock hierarchy. The schema predicate itself must be read-only and must not acquire project/order locks.

The rename RPC committed in this branch currently checks authentication, active-account/deletion state, owner identity and name validation, but it does not yet check schema readiness. Add the same predicate to its eventual forward replacement before treating rename as complete.

## 2. Direct DML and Storage policy findings

### Direct table policies

Testing001 currently has:
- `site_projects` INSERT policy with `is_active_account_for_write()` and owner equality.
- `site_projects` UPDATE policy with active-account and owner checks in both USING and WITH CHECK. Authenticated does not have broad UPDATE privilege; keep that denial.
- `site_form_submissions` UPDATE policy `owners update inbox status only`, with owner/project checks in USING and WITH CHECK but no active-account/deletion predicate and no schema readiness predicate. Authenticated's UPDATE privilege is column-limited to `status`; preserve this exact narrow grant.
- Public read policies must remain governed by publication/entitlement logic, not owner write readiness.

Required eventual policy edits:
1. Add the shared readiness predicate to project INSERT's WITH CHECK (and retain owner + active-account).
2. Add readiness to project UPDATE USING and WITH CHECK even though broad authenticated UPDATE remains revoked; this prevents a future privilege mistake from bypassing the barrier.
3. Add both readiness and `is_active_account_for_write()` to form submission status UPDATE USING and WITH CHECK. Keep UPDATE on `status` only.
4. Audit every other Site Studio exposed table for authenticated INSERT/UPDATE/DELETE privileges; this three-table list is not the entire DML surface.

### Storage policies observed live

| Policy | Operation | Bucket | Current condition |
|---|---|---|---|
| `site studio owners upload assets for their own sites` | INSERT | `site-studio-assets` | active-account-for-write + project-folder owner |
| `site studio owners upload private assets for their own sites` | INSERT | `site-studio-assets-private` | active-account-for-write + project-folder owner |
| `site studio owners delete assets for their own sites` | DELETE | legacy public bucket | active-account (not write) + project owner |
| `site studio owners delete private assets for their own sites` | DELETE | private bucket | active-account (not write) + project owner |
| `site studio owners read private assets for their own sites` | SELECT | private bucket | active-account + project-folder owner |

Required changes:
- Upload INSERT checks add readiness but retain both existing account-write and project-folder owner checks.
- Both authenticated DELETE policies are to be removed only after confirming all UI deletion paths use the persisted server-side deletion manifest / trusted cleanup handler. Do not remove Storage DELETE grants until that caller proof is complete.
- Private asset SELECT remains a read path and should not be blocked solely by write readiness.
- Public legacy bucket delivery remains a separate release decision. Do not change bucket public/private status or object ACLs as part of this readiness barrier.
- Existing upload UI uses `upsert: false`; do not add UPDATE/SELECT grants merely to support upsert.

## 3. Additional database write classifications

| Function / path | Classification | Readiness treatment |
|---|---|---|
| `private.claim_site_account_trial(uuid)` | First-use entitlement mutation | Gate new claim creation; idempotent read-only retry of an existing matching claim may return existing state, but never create a new claim while pending |
| `private.create_site_billing_trial_on_first_publication()` trigger | Entitlement mutation triggered by publication | Publication gate must prevent entry; add defensive readiness assertion in trigger to prevent alternate publication writers bypassing it |
| `private.create_my_site_customer_support_ticket(uuid,text,text,text)` | Owner-created customer support data | Gate new ticket creation; preserve support-enabled, active-account, rate-limit and owner checks |
| `private.update_site_customer_support_ticket_status(uuid,text)` | Platform support operations | Keep available as control-plane moderation/operations, unless a specific affected table migration is incomplete; require platform-owner authorization |
| `private.add_site_customer_support_internal_note(uuid,text)` | Platform support operations | Same control-plane exception; preserve strict owner ACL |
| `private.moderate_site_customer_review(uuid,text)` | Platform review moderation | Keep moderation available as control-plane action; public review submission itself remains gated |
| `public.mark_my_site_entitlement_notification_read(bigint)` | Owner preference/notification acknowledgement | Gate while schema pending if notification table is part of incomplete schema; it is low risk but still a write |
| `public.record_site_billing_agreement(uuid,uuid,text,text,boolean)` | Billing/legal evidence mutation | Deny new agreement acceptance while pending; retain immutable evidence and do not silently rewrite existing acceptance |
| `public.process_razorpay_webhook_event(text)` | Existing subscription webhook reconciliation | Do not blindly block. Preserve durable event and billing-state reconciliation if the billing schema itself is installed and coherent; do not route it through Site Studio publication fulfillment. This is distinct from one-time publication order webhooks |
| `public.reserve_site_public_asset_bytes(...)` and `reserve_site_public_asset_request_budget(...)` | Public asset delivery accounting | Separate from owner writes; keep aligned with asset delivery enabled/disabled state and fail closed when delivery is disabled |
| `public.prune_site_public_asset_budget_windows(integer)` | Maintenance cleanup | Keep available to trusted maintenance principal |
| Entitlement expiry / grace-period workers | Billing lifecycle maintenance | Keep available; they must not be disabled by schema readiness, but must use canonical lock order and not publish new content |
| Account deletion / asset cleanup | Safety and cleanup | Always preserve; never gate deletion preparation or persisted-manifest cleanup behind ordinary Site Studio readiness |

The admin/control-plane exceptions above are not a blanket bypass for service_role. Each operation must retain narrow EXECUTE ACL, explicit admin identity checks, and the correct table/schema dependencies.

## 4. Payment recovery policy — precise separation

### New order creation (must be denied while pending)
- `public.create_site_test_payment_order(uuid,text,uuid)`
- `public.create_site_publishing_order(uuid,text,uuid)`
- Edge handlers that call these RPCs must preflight readiness before contacting Razorpay.
- New provider request claim/initiation must not happen when readiness is false.

### Existing provider order recovery (must remain narrowly available)
- Attach provider order ID to an already-created internal order only when the provider order is a response to that exact immutable internal order, request token/claim is valid, owner/project association is unchanged, and account deletion has not crossed the lock barrier.
- Mark provider outcome unknown / fail an order only after validating current order state and provider request identity.
- Reconciliation context reads remain available to the authenticated owner and must not expose another owner's order.

### Verified captured payment
- Signature-verified webhook or provider verification for an existing order must be able to persist immutable evidence and a durable pending-fulfillment state even while schema readiness is false, provided the underlying payment ledger schema is verified installed.
- Do not mark a provider-captured payment as failed because publication fulfillment is paused.
- Finalization must be split conceptually into (a) idempotent payment evidence settlement and (b) schema-gated publication/entitlement fulfillment. If the current schema lacks a durable pending-fulfillment state, do not fake one with an existing unrelated status. Design the forward state/columns and constraints after inspecting exact order CHECK constraints and the missing migration bodies.
- Reconciliation must retry pending fulfillment after readiness returns.
- Webhook duplicate event ID with identical payment/order/amount/currency/hash is a no-op; same event ID with changed evidence is a hard collision.
- A paid order replay after a later renewal must never extend the current billing term or overwrite the newer payment identity.

### Critical live-code observation

The inspected current production publishing finalizer begins by selecting the order row `FOR UPDATE`, then writes the order and billing row. It does not currently implement the canonical owner advisory lock → project advisory lock → order-row lock protocol described in the Nov 29 design. The current Test Mode checkout path also selects/locks project and billing rows directly. This is a material discrepancy that must be resolved in the final canonical payment migration and tested with independent PostgreSQL sessions before any schema-ready activation.

Do not use a broad schema gate patch to these payment functions until the finalizer lock protocol and paid-order recovery state machine are settled.

## 5. Required exact catalog queries before authoring migration SQL

The following are still prerequisites, not optional cleanup:
1. Full table/column ACL inventory for all `public.site_*` tables and private Site Studio tables, including inherited role grants.
2. Full RLS policy inventory for every Site Studio table and both Storage buckets.
3. Full definitions for every candidate write function and all transitive helpers/triggers; the lexical 39-function scan is not a caller graph.
4. Constraint inventory for `private.site_test_payment_orders`, `private.site_publishing_orders`, webhook event rows, billing accounts, and publication tables. Record every CHECK/UNIQUE/FK and enum/status domain.
5. Full caller search across browser source, Edge Functions, cron, admin tooling, SQL scripts, tests, and migrations for each service-role-only RPC.
6. Confirm all Storage DELETE callers and account-deletion manifest cleanup semantics.
7. Reconcile the two missing applied migration bodies and duplicate version groups before choosing a forward migration sequence.

## 6. Proposed migration structure (not yet authored)

A single coherent additive forward migration bundle should be divided into ordered files only if dependency boundaries require it:

A. Installation control:
- private singleton state table with fail-closed default;
- read-only private predicate with strict owner/ACL/search_path;
- controlled installation verification function or migration-time assertion;
- no client or app service-role ability to set readiness true.

B. Owner write boundary:
- replace private create/save/privacy/publish/unpublish internals and rename RPC;
- gate trial claim and first-publication trigger;
- gate owner support ticket creation and owner notification acknowledgement;
- preserve all active-account, owner, revision, entitlement and lock checks.

C. Direct table and Storage boundary:
- update RLS policies in both USING and WITH CHECK;
- preserve narrow column grants;
- add readiness to both Storage upload policies;
- remove authenticated Storage DELETE only after caller proof;
- keep private asset reads and cleanup exceptions separate.

D. Public submission boundary:
- gate enquiry/form/review internal writers using the correct published-site/readiness predicate;
- preserve anti-abuse budgets, privacy snapshots, public entitlement and active-publication checks;
- keep public reads separate.

E. Payment and trusted operations:
- new checkout gate;
- explicit recovery/settlement/fulfillment state machine and lock order;
- service-role caller restrictions;
- maintenance, subscription webhooks, deletion and cleanup exceptions.

Do not combine these into one giant function replacement until tests show each boundary is independently covered. Migration files should be created only after the full dependency/migration-ledger reconciliation and disposable PostgreSQL fixture are available.

## 7. No changes performed

- No Testing001 or Production SQL/Storage/Auth change.
- No Edge Function deployment.
- No Render or Vercel deployment.
- No readiness flag change.
- No migration ledger change.
- PR #2 remains draft/open/unmerged.
