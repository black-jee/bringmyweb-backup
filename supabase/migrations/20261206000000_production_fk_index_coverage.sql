-- Production hardening: cover foreign-key lookups used by retention, billing,
-- publishing, privacy, support and live-payment workflows.  These indexes are
-- additive, idempotent, and do not alter application data or access rules.

create index if not exists site_trial_claims_project_idx on private.site_account_trial_claims (claimed_project_id);
create index if not exists site_reviews_moderated_by_idx on private.site_customer_reviews (moderated_by);
create index if not exists site_reviews_owner_idx on private.site_customer_reviews (owner_user_id);
create index if not exists site_reviews_project_owner_idx on private.site_customer_reviews (project_id, owner_user_id);
create index if not exists site_support_notes_author_idx on private.site_customer_support_internal_notes (author_user_id);
create index if not exists site_support_events_actor_idx on private.site_customer_support_ticket_events (actor_user_id);
create index if not exists site_entitlement_notifications_creator_idx on private.site_entitlement_notifications (created_by);
create index if not exists site_entitlement_notifications_project_owner_idx on private.site_entitlement_notifications (project_id, owner_user_id);
create index if not exists live_refund_reviews_owner_idx on private.site_live_payment_refund_reviews (owner_user_id);
create index if not exists live_refund_reviews_project_idx on private.site_live_payment_refund_reviews (project_id);
create index if not exists live_upgrade_orders_project_idx on private.site_live_payment_upgrade_orders (project_id);
create index if not exists live_upgrade_orders_version_idx on private.site_live_payment_upgrade_orders (published_version_id);
create index if not exists live_upgrade_events_order_idx on private.site_live_payment_upgrade_webhook_events (upgrade_order_id);
create index if not exists live_refund_events_actor_idx on private.site_live_refund_review_events (actor_user_id);
create index if not exists live_refund_events_review_idx on private.site_live_refund_review_events (review_id);
create index if not exists site_payment_evidence_order_mode_idx on private.site_publishing_payment_evidence (order_id, payment_mode);

create index if not exists site_billing_project_owner_idx on public.site_billing_accounts (project_id, owner_user_id);
create index if not exists site_drafts_package_release_idx on public.site_drafts (package_id, package_version, schema_version);
create index if not exists site_drafts_project_owner_idx on public.site_drafts (project_id, owner_user_id);
create index if not exists site_enquiries_project_owner_idx on public.site_enquiries (project_id, owner_user_id);
create index if not exists site_enquiries_project_version_owner_idx on public.site_enquiries (project_id, version_id, owner_user_id);
create index if not exists site_form_submissions_privacy_version_idx on public.site_form_submissions (privacy_config_version_id);
create index if not exists site_form_submissions_privacy_snapshot_idx on public.site_form_submissions (privacy_config_version_id, project_id, site_version_id, owner_user_id, form_id, form_version);
create index if not exists site_form_submissions_project_owner_idx on public.site_form_submissions (project_id, owner_user_id);
create index if not exists site_form_submissions_project_version_owner_idx on public.site_form_submissions (project_id, site_version_id, owner_user_id);
create index if not exists site_form_submissions_version_idx on public.site_form_submissions (site_version_id);
create index if not exists site_privacy_versions_project_idx on public.site_privacy_config_versions (project_id);
create index if not exists site_privacy_versions_project_owner_idx on public.site_privacy_config_versions (project_id, owner_user_id);
create index if not exists site_privacy_versions_project_site_version_owner_idx on public.site_privacy_config_versions (project_id, site_version_id, owner_user_id);
create index if not exists site_privacy_drafts_project_owner_idx on public.site_privacy_draft_configs (project_id, owner_user_id);
create index if not exists site_publications_project_owner_idx on public.site_publications (project_id, owner_user_id);
create index if not exists site_publications_project_version_owner_idx on public.site_publications (project_id, version_id, owner_user_id);
create index if not exists site_versions_package_release_idx on public.site_versions (package_id, package_version, schema_version);
create index if not exists site_versions_project_owner_idx on public.site_versions (project_id, owner_user_id);
