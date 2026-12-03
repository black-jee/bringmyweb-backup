# Testing001 Site Studio database mutation-function inventory

Scope: read-only SQL inspection of live Testing001 project `vctyqqzedytovfsayqae`. The query inspected function definitions in `public` and `private` for Site Studio table mutation patterns and searched their definitions for a schema-readiness predicate. No database object was changed.

## Result

The lexical scan returned 39 candidate functions. None of the returned definitions contained a dedicated Site Studio schema-readiness predicate. This is a candidate inventory, not a determination that every function must be blocked: the set includes owner writes, public submissions, payments, triggers, admin functions, delivery accounting and maintenance.

### Owner and account-scoped operations

- `private.create_site_draft_internal`
- `private.save_site_draft_internal`
- `private.save_site_privacy_config_internal`
- `private.publish_site_version_internal`
- `private.unpublish_site_internal`
- `private.claim_site_account_trial`
- `private.create_my_site_customer_support_ticket`
- `private.update_site_customer_support_ticket_status`
- `private.add_site_customer_support_internal_note`
- `public.mark_my_site_entitlement_notification_read`
- `public.record_site_billing_agreement`

These require classification by user-visible business impact, account ownership, active-account/deletion locking, and whether the operation is a new write or a recovery/administrative action.

### Public submissions and review moderation

- `private.submit_site_enquiry_internal`
- `private.submit_site_form_internal`
- `private.submit_site_customer_review`
- `private.moderate_site_customer_review`

Public submissions should follow the approved public publication/readiness policy. Moderator operations are a separate control-plane path.

### Payment and provider-order lifecycle

- `public.create_site_test_payment_order`
- `public.complete_site_test_payment_order`
- `public.complete_site_test_payment_from_webhook`
- `public.create_site_publishing_order`
- `public.complete_site_publishing_order`
- `public.claim_site_test_payment_provider_request`
- `public.attach_site_test_payment_provider_order`
- `public.fail_site_test_payment_order`
- `public.mark_site_test_payment_order_provider_unknown`
- `public.claim_site_publishing_provider_request`
- `public.attach_site_publishing_provider_order`
- `public.fail_site_publishing_order`
- `public.mark_site_publishing_order_provider_unknown`
- `public.get_site_publishing_order_reconciliation_context`
- `public.process_razorpay_webhook_event`

New checkout/provider-order initiation must be denied while schema setup is pending. Verified existing-order recovery and webhook idempotency require a deliberately narrow exception design. The current canonical Test Mode finalizer already checks Preview release readiness and active-account/deletion state, but that is not a schema-install gate. Preserve its user → project → order lock hierarchy.

### Triggers and lifecycle maintenance

- `private.create_site_billing_trial_on_first_publication`
- `private.snapshot_site_form_privacy`
- `public.enqueue_site_entitlement_notifications`
- `public.expire_site_billing_grace_periods`
- `public.expire_site_publication_entitlements`
- `public.admin_send_site_expiry_reminder`

These require explicit classification. A global schema pause should not automatically disable expiry, notification delivery, or integrity-preserving triggers if doing so would create stale entitlements or inconsistent state.

### Public asset-delivery accounting and maintenance

- `public.reserve_site_public_asset_request_budget`
- `public.reserve_site_public_asset_bytes`
- `public.prune_site_public_asset_budget_windows`

These are not equivalent to owner content writes. Define whether public asset delivery remains available during schema-pending mode and preserve budget enforcement and pruning accordingly.

## Important limitations

- The scan is lexical and based on function body text. It can miss dynamic SQL, trigger effects, external writers, or writes hidden behind called functions.
- A function appearing in the list does not prove it is reachable by a browser role; exact EXECUTE grants and caller chains must be reviewed.
- Absence of a schema predicate in the function body does not prove that no called helper enforces a related restriction. The live design still lacks a dedicated schema-install readiness predicate.
- The 39 candidates must not be blanket-revoked or blanket-disabled. Classify exact signatures, ACLs, caller paths, data dependencies, lock order, and recovery semantics before authoring the barrier migration.

## Status

Read-only inventory only. No migration, function, grant, policy, setting, payment, Storage object, deployment, or merge was changed. PR #2 remains draft/open/unmerged.
