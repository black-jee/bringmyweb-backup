# Site Studio catalog-scan correction and maintenance classification — 30 Nov 2026

This is a supplemental correction to `SITE_STUDIO_DATABASE_WRITE_BOUNDARY_INVENTORY_NOV30.md`. Read-only Testing001 inspection only; no live changes.

## Complete trigger scan correction

The earlier trigger query was scoped to `information_schema.triggers` rows whose table was in the public schema. A second scan across all schemas and trigger functions found two additional private-schema triggers:

- `private.site_customer_reviews_entitlement_gate` BEFORE INSERT on `private.site_customer_reviews` → `private.enforce_site_review_entitlement()`.
- `private.site_billing_agreements_immutable` BEFORE UPDATE OR DELETE on `private.site_billing_agreements` → `private.prevent_site_billing_agreement_mutation()`.

The complete Site Studio trigger inventory from the second scan is therefore:
- private.site_billing_agreements: immutable update/delete trigger;
- private.site_customer_reviews: review entitlement insert trigger;
- public.site_billing_accounts: immutable trial timestamp update trigger;
- public.site_enquiries: submission entitlement insert trigger;
- public.site_form_submissions: submission entitlement insert trigger;
- public.site_publications: first-publication billing/trial AFTER INSERT/UPDATE trigger;
- public.site_versions: privacy publish BEFORE INSERT and privacy snapshot AFTER INSERT triggers.

The review/submission entitlement triggers must retain their current entitlement checks if schema readiness is added. The billing-agreement immutability and trial timestamp guards are integrity controls, not substitutes for schema readiness.

## Function classification correction

Two functions whose names contain `site` are not Site Studio draft provisioners:

- `provision_business_starter_draft`
- `provision_organizer_template_draft`

Their live definitions create rows in `public.organizers`, `public.events`, and `public.audit_logs`. They are part of the organizer/event product flow, not Site Studio website project/draft/version storage. Do not gate them with the Site Studio readiness predicate solely because their names include “draft”.

## Maintenance and billing-state functions

Read-only live definitions confirm these service-role/admin/maintenance operations mutate Site Studio billing or notification state:

- `expire_site_publication_entitlements`: pauses due billing rows and unpublishes/drafts expired sites. The currently live implementation uses a materialized candidate set and data-modifying CTEs; a pending source migration in the PR changes lock sequencing. This operation must not be casually blocked or rewritten. Its concurrency and lock-order contract must be verified before changing it.
- `expire_site_billing_grace_periods`: changes due grace billing rows to paused.
- `enqueue_site_entitlement_notifications`: inserts idempotent automatic entitlement notifications.
- `admin_send_site_expiry_reminder`: platform-owner-authenticated manual notification insertion.
- `mark_my_site_entitlement_notification_read`: owner notification read-state mutation.
- `record_site_billing_agreement`: service-role-only immutable agreement acceptance insertion, with owner/project and billing-state checks.

These functions are not all equivalent. Expiry is an enforcement/safety operation that should continue protecting existing paid/trial entitlement state while new Site Studio writes are closed. Notification generation/read-state is ancillary and can be disabled during not-ready mode if necessary. Agreement acceptance is part of the paid checkout/business transaction and should be readiness-gated. No exemption should be inferred from the service-role ACL alone.

The two organizer provisioning functions above were inspected separately and excluded from this Site Studio classification.

## Remaining verification

- The function/trigger inventory is a live catalog snapshot, not a caller inventory.
- Exact cron schedules and service-role callers for expiry, grace expiry, notification enqueue, budget pruning, and agreement recording still need to be mapped.
- The current `expire_site_publication_entitlements` implementation and the pending PR migration are not yet proven equivalent under multi-session PostgreSQL concurrency.
- No migration, setting, grant, policy, data, payment, Storage, Edge deployment, CI, or website deployment was changed.
