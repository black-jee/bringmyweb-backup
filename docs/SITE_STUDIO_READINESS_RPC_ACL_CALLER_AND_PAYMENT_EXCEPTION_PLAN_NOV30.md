# Site Studio readiness barrier: exact live RPC ACL and caller-policy plan

Date: 30 Nov 2026
Target inspected: Testing001 Supabase project `vctyqqzedytovfsayqae`
Source branch: `fix/razorpay-testing001-preview-cors`

This is an implementation plan based on read-only live catalog inspection. It is not a migration and changes no live database state.

## 1. Live function execution ACL facts

The inspected function catalog showed the following exact signatures and effective explicit EXECUTE ACLs. All listed functions use an empty `search_path` unless noted.

### Owner write entry points

| Signature | Security | Explicit EXECUTE |
|---|---|---|
| `public.create_site_draft(text,text,text,integer,jsonb)` | INVOKER | authenticated, postgres, service_role |
| `private.create_site_draft_internal(text,text,text,integer,jsonb)` | DEFINER | authenticated, postgres |
| `public.save_site_draft(uuid,bigint,text,text,integer,jsonb)` | INVOKER | authenticated, postgres, service_role |
| `private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb)` | DEFINER | authenticated, postgres |
| `public.publish_site_version(uuid,bigint)` | INVOKER | authenticated, postgres, service_role |
| `private.publish_site_version_internal(uuid,bigint)` | DEFINER | authenticated, postgres |
| `public.unpublish_site(uuid)` | INVOKER | authenticated, postgres, service_role |
| `private.unpublish_site_internal(uuid)` | DEFINER | authenticated, postgres |
| `public.save_site_privacy_config(uuid,text,text,jsonb)` | INVOKER | authenticated, postgres, service_role |
| `private.save_site_privacy_config_internal(uuid,text,text,jsonb)` | DEFINER | authenticated, postgres |

**Plan:** enforce the private schema-ready predicate inside each internal owner-write function, and also enforce it at exposed public wrapper entry points where they can be invoked directly. Preserve owner identity, active-account/deletion checks, project lock order, optimistic revision checks, entitlement and package validation. Do not grant authenticated direct table UPDATE as a shortcut.

### Public submission entry points

| Signature | Security | Explicit EXECUTE |
|---|---|---|
| `public.submit_site_enquiry(text,text,text,text,text)` | INVOKER | anon, authenticated, postgres, service_role |
| `private.submit_site_enquiry_internal(text,text,text,text,text)` | DEFINER | anon, authenticated, postgres |
| `public.submit_site_form(text,jsonb)` | INVOKER | anon, authenticated, postgres, service_role |
| `private.submit_site_form_internal(text,jsonb)` | DEFINER | anon, authenticated, postgres |
| `public.submit_site_review(text,text,text,integer,text)` | INVOKER | anon, authenticated, postgres, service_role |
| `private.submit_site_customer_review(text,text,text,integer,text)` | DEFINER | anon, authenticated, postgres |

**Plan:** submissions are public-facing, so their gate should be tied to a published/active site and the appropriate public release state, not merely to an owner's logged-in schema flag. Keep anti-abuse/rate limits, privacy snapshots, entitlement checks and account-deletion checks. For schema-pending state, do not accept new writes into tables whose migration contract is not installed.

### Payment and provider-order lifecycle

| Signature | Security | Explicit EXECUTE |
|---|---|---|
| `public.create_site_test_payment_order(uuid,text,uuid)` | DEFINER | authenticated, postgres, service_role |
| `public.create_site_publishing_order(uuid,text,uuid)` | DEFINER | authenticated, postgres, service_role |
| `public.complete_site_test_payment_order(text,text,integer,text)` | DEFINER | postgres, service_role |
| `public.complete_site_test_payment_from_webhook(text,text,text,integer,text,timestamptz,text)` | DEFINER | postgres, service_role |
| `public.complete_site_publishing_order(text,text,integer,text)` | DEFINER | postgres, service_role |
| `public.complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)` | DEFINER | postgres, service_role |
| `public.attach_site_test_payment_provider_order(uuid,text)` | DEFINER | postgres, service_role |
| `public.claim_site_test_payment_provider_request(uuid)` | DEFINER | postgres, service_role |
| `public.mark_site_test_payment_order_provider_unknown(uuid)` | DEFINER | postgres, service_role |
| `public.fail_site_test_payment_order(uuid)` | DEFINER | postgres, service_role |
| `public.attach_site_publishing_provider_order(uuid,text)` | DEFINER | postgres, service_role |
| `public.claim_site_publishing_provider_request(uuid)` | DEFINER | postgres, service_role |
| `public.mark_site_publishing_order_provider_unknown(uuid)` | DEFINER | postgres, service_role |
| `public.fail_site_publishing_order(uuid)` | DEFINER | postgres, service_role |

**Plan and recovery exception policy:**

1. Deny *new* checkout/order creation while the schema is not ready. This prevents new provider liabilities from being created against a partially installed schema.
2. Keep provider-order attachment and claim/unknown/failure state transitions available only to service_role after signature/configuration checks and ownership/order-state validation. They are part of safely resolving an already-created order, not a way to create new purchases.
3. Do not blanket-block verified payment finalization. A provider-confirmed captured payment must be durably recorded idempotently even if the Site Studio schema is paused. Separate *ledger settlement* from *publication entitlement activation*: persist the payment/event and a pending-fulfillment state, then activate/publish only after readiness and owner eligibility checks pass. Never mark a captured payment failed solely because the application schema is paused.
4. For an existing paid order, preserve provider payment ID, amount, currency, receipt, event ID, payload hash, idempotency and all existing advisory/row lock order. Reject mismatches and duplicate events safely.
5. Webhook signature verification and durable event recording remain available. A webhook must not publish or mutate content unless the complete schema/release gate passes.
6. Reconciliation must be able to retry pending fulfillment after setup is complete. This requires a tested explicit pending-fulfillment state or equivalent existing state transition; do not invent one without checking current constraints and migration history.
7. Account deletion/suspension checks continue to prevent fulfillment to deleted or deletion-pending owners. Do not let a schema-pause exception bypass the user → project → order lock hierarchy.
8. This policy needs two-session PostgreSQL tests for webhook-vs-delete, reconciliation-vs-delete, duplicate webhook, delayed provider response, and readiness changing during fulfillment.

This policy is a design proposal, not yet implemented. Existing canonical finalizers currently gate on Preview release readiness and account/deletion state; their precise current bodies and state constraints must be reviewed before changing behavior.

### Read and operational functions

Public read helpers (e.g. `get_published_site`, `get_preview_published_site`, `get_public_site_availability`, public review listing) should retain their existing least-privilege read contracts. Public asset request/byte reservation and budget pruning are operational accounting, not owner content writes; keep them separately controlled and do not couple them to the owner write gate without a specific availability decision.

### Private helper ACLs

- `private.site_preview_publishing_release_ready()`: postgres only.
- `private.site_publication_release_ready()`: postgres only.
- `private.site_project_has_preview_entitlement(uuid)`: postgres only.
- `private.site_test_payment_entitlement_renewable(uuid,uuid,timestamptz)`: postgres only.
- `private.require_site_customer_support_owner()`: authenticated, postgres.
- `private.require_site_review_moderator()`: authenticated, postgres.
- `private.create_site_billing_trial_on_first_publication()` and other trigger functions: postgres only.

The readiness predicate should remain in the private schema, executable only by trusted database code, with no browser-callable setter. A separate narrowly scoped administrative installation procedure should require a deliberate operator action and record an auditable installation marker only after all required schema objects are verified.

## 2. Caller-chain map to implement and verify

| Browser/API caller | Exposed RPC/handler | Internal mutation / downstream |
|---|---|---|
| Workspace create | `public.create_site_draft` | `private.create_site_draft_internal` |
| Workspace save | `public.save_site_draft` | `private.save_site_draft_internal` |
| Publish action | `public.publish_site_version` | `private.publish_site_version_internal` and publication/billing trigger |
| Unpublish action | `public.unpublish_site` | `private.unpublish_site_internal` |
| Privacy editor | `public.save_site_privacy_config` | `private.save_site_privacy_config_internal` |
| Public enquiry form | `public.submit_site_enquiry` | `private.submit_site_enquiry_internal` |
| Public site form | `public.submit_site_form` | `private.submit_site_form_internal` and privacy snapshot |
| Public reviews | `public.submit_site_review` | `private.submit_site_customer_review` |
| Test checkout Edge Function | `public.create_site_test_payment_order` | private test payment order ledger |
| Test checkout verification/webhook | `public.complete_site_test_payment_order` / `public.complete_site_test_payment_from_webhook` | payment ledger + publication fulfillment |
| Production checkout Edge Function | `public.create_site_publishing_order` | private publishing order ledger |
| Production verification/webhook | `public.complete_site_publishing_order` / `public.complete_site_publishing_order_from_webhook` | payment ledger + entitlement fulfillment |
| Public asset handler | budget reservation RPCs | request/byte accounting tables and Storage object read |
| Account deletion handler | `public.prepare_site_asset_deletion` plus storage cleanup | persisted deletion manifest and Storage cleanup |

This is the verified high-level mapping from live signatures and inspected current branch Edge handlers. Before implementation, enumerate all client call sites, triggers, scheduled jobs, SQL scripts and service-role callers for each signature. Confirm deployed Edge Function versions/source hashes separately; live active versions are not proof of source equivalence.

## 3. Readiness gate design

- Store an installation record in a private schema with immutable version/checksum metadata, installer identity, timestamp, and verified object-set marker.
- Predicate is fail-closed: missing row, unexpected version, checksum mismatch, incomplete required object set, or revoked/unknown state => not ready.
- The application cannot write this marker. Only the migration/controlled operator path can do so after schema checks succeed.
- Owner writes call the predicate at the lowest shared internal boundary. Exposed wrappers also reject before doing side effects.
- RLS/Storage policies call the same private predicate through a safe helper where PostgreSQL policy permissions permit; avoid duplicating independent boolean flags.
- Storage uploads require readiness plus owner/project/path binding. Remove browser DELETE access if server-managed cleanup is the intended lifecycle; preserve account-deletion manifest cleanup and trusted cleanup worker.
- Public form writes use published-site and schema-compatible submission gates.
- Edge Functions fail closed for new owner writes/new checkout. Existing payment recovery follows the exception policy above.
- UI flag is presentation only and must be derived from server readiness state; it is never the security boundary.

## 4. Release and migration safety

- Do not reconstruct either missing historical migration body as if original. Preserve the applied ledger; any reconstruction is explicitly labeled and additive.
- Do not replay the 15 duplicate-version Nov 29 source migrations against Testing001.
- Reconcile exact migration filenames, versions, SQL bodies, constraints, grants and triggers before constructing a new additive migration.
- Test the migration against a disposable database restored from a schema-only snapshot and run negative/positive tests for every role.
- Verify function EXECUTE ACLs, PUBLIC inheritance, table/column grants, RLS and Storage policy behavior after migration.
- Test real provider recovery, duplicate events and account-deletion concurrency.
- Apply to Testing001 only after review/explicit approval. Production requires its own explicit approval and separate verification.

## 5. Render temporary hosting

Render workspace discovered: `My Workspace` (`tea-dc5s0bmi0phs73ett3k0`). Existing static service `bringmyweb-backup` is configured for the same GitHub repository and branch, with auto-deploy disabled, free plan, and URL `https://bringmyweb-backup.onrender.com`. No deployment was triggered. This provides a temporary hosting fallback while Vercel build limits recover. Before deploying, verify required environment variables and build output; do not assume a successful build means the database schema is ready. User's per-deployment approval requirement remains in force.

## 6. Current state

- This plan is committed as documentation only.
- No live database or Storage changes.
- No Edge Function deployment.
- No Render or Vercel deployment.
- PR #2 remains draft/open/unmerged.
