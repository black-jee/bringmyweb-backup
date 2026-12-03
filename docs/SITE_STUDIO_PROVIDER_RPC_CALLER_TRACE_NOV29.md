# Site Studio provider RPC caller and source-trace supplement — 29 Nov 2026

## Scope and safety

Read-only source review on branch `fix/razorpay-testing001-preview-cors`. This supplement follows the earlier RPC source-trace and write-entrypoint reports. It inspects the exact Test Mode migration that defines provider-order attachment and internal reconciliation context, plus the current Edge callers for both Test Mode and legacy publishing orders.

No SQL was applied, no live database was queried or changed in this pass, no Storage objects or policies were changed, no provider/payment request was made, no Edge Function was deployed, no CI was started, and no Vercel/Render deployment or merge was performed. Testing001 remains the only authorized inspection target; Supabase Primary remains off-limits. Test Mode remains enabled. PR #2 remains draft/open/unmerged.

## Exact source confirmed

### Test Mode attachment and internal reconciliation context

Source: `supabase/migrations/20261128115000_site_test_payment_paid_order_reconciliation.sql`.

- `public.attach_site_test_payment_provider_order(uuid,text)` is SECURITY DEFINER with an empty search_path. It validates the provider order ID format, changes only rows in `requesting` or `provider_unknown` to `created`, and only attaches when the provider ID is absent or identical. For a legacy `paid` row, it returns true only if the existing provider order ID is identical; it does not downgrade the paid status or replace the reference.
- ACL: EXECUTE is revoked from PUBLIC, anon, and authenticated; granted only to service_role.
- `public.get_site_test_payment_order_reconciliation_context(uuid)` is SECURITY DEFINER, STABLE, empty search_path, and returns the internal receipt/provider-order/amount/currency/status tuple for `requesting`, `provider_unknown`, `created`, or `paid` rows.
- ACL: EXECUTE is revoked from PUBLIC, anon, and authenticated; granted only to service_role.
- This internal context routine is not owner-scoped by itself. Its service-role-only ACL is therefore a critical boundary; the Edge reconciliation handler must authenticate/authorize the owner-facing request separately.
- The later `20261129140000_owner_scoped_test_payment_reconciliation.sql` adds a distinct authenticated owner-scoped read context. It is read-only and does not replace the service-role internal context used for provider reconciliation.

### Edge caller map confirmed from current branch

| Edge handler | Database RPC calls observed |
|---|---|
| `create-site-test-payment-order` | authenticated `create_site_test_payment_order`; service-role `claim_site_test_payment_provider_request`, `fail_site_test_payment_order`, `mark_site_test_payment_order_provider_unknown`, `attach_site_test_payment_provider_order` |
| `reconcile-site-test-payment-order` | service-role internal reconciliation context, authenticated owner-scoped reconciliation context, service-role attachment and canonical finalizer |
| `verify-site-test-payment` | authenticated owner-scoped order context; service-role canonical payment finalizer |
| `razorpay-test-order-webhook` | service-role Test Mode webhook finalizer |
| `create-site-publishing-order` | authenticated `create_site_publishing_order`; service-role publishing claim/fail/unknown/attach helpers |
| `reconcile-site-publishing-order` | service-role publishing reconciliation context, attachment helper and legacy finalizer |
| `verify-site-publishing-payment` | authenticated publishing order context; service-role legacy finalizer |
| `razorpay-order-webhook` | service-role legacy publishing webhook finalizer |

The source files were read directly from the current branch. This map is a call-site inventory, not evidence that each RPC's current live definition or ACL is correct.

## Remaining source-definition gap

The following provider-state helper names are called by current Edge source, but their exact defining migration/source body was not located in the focused payment/Site Studio migration set inspected in this pass:

- Test Mode: `claim_site_test_payment_provider_request`, `fail_site_test_payment_order`, `mark_site_test_payment_order_provider_unknown`.
- Legacy publishing: `claim_site_publishing_provider_request`, `attach_site_publishing_provider_order`, `fail_site_publishing_order`, `mark_site_publishing_order_provider_unknown`, and the internal publishing reconciliation-context RPC.

Do not infer their behavior, lock order, active-account/deletion checks, or grants from the caller names or the previous read-only live ACL report. The previous report records live ACL/definition observations for legacy publishing helpers, but that does not substitute for locating their authoritative migration source and reconciling it with the live catalog. This is now a specific source-provenance task, not a reason to change the Edge callers speculatively.

## Mutation-boundary implications

1. Provider request claim/fail/unknown/attach operations are state transitions, not harmless metadata. Each must be idempotent and use the same owner/project/order serialization protocol as the canonical finalizer.
2. Provider network calls occur outside a database transaction. Claim must commit before the provider request; an uncertain provider response must move the order to an explicit unknown/reconciliation state, never trigger a blind second create.
3. Attachment must be immutable once a provider reference is established, including legacy paid rows. The Test Mode attachment migration above already enforces same-reference behavior for paid rows.
4. Reconciliation context reads should be split into owner-scoped UI context and service-role internal provider context. Do not grant the internal context to authenticated clients merely to simplify the Edge flow.
5. Schema-readiness enforcement cannot be added only to Edge handlers. The state-transition RPCs and any direct table DML must enforce the DB-side invariant; account deletion, webhook safety, and bounded maintenance cleanup need separately classified exceptions.

## Next safe work

- Identify the exact migration source for the unresolved provider-state helper functions by scanning the complete migration history and any SQL bootstrap/validation files, then compare definitions/ACLs with the previously inspected Testing001 catalog.
- Trace the legacy publishing equivalents and verify they use the same canonical lock hierarchy; keep the legacy lane closed until that is proven.
- Inventory authenticated direct table writes and Storage policy paths before proposing a schema-readiness guard.
- Build disposable ordered PostgreSQL replay plus two-session race tests for claim → provider timeout → retry/reconcile → attach → finalize, account deletion overlap, duplicate webhook delivery, and conflicting provider IDs.
- Do not apply migrations, change readiness flags, deploy, or merge without the separate approvals already required.
