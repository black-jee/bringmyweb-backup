-- Add covering indexes for Site Studio foreign keys flagged by the live advisor.
-- This is an additive performance migration; it does not modify or remove rows.
begin;
create index if not exists platform_problem_report_events_actor_user_id_idx
  on private.platform_problem_report_events(actor_user_id);
create index if not exists site_customer_reviews_moderated_by_idx
  on private.site_customer_reviews(moderated_by);
create index if not exists site_customer_reviews_owner_user_id_idx
  on private.site_customer_reviews(owner_user_id);
create index if not exists site_customer_support_internal_notes_author_user_id_idx
  on private.site_customer_support_internal_notes(author_user_id);
create index if not exists site_customer_support_ticket_events_actor_user_id_idx
  on private.site_customer_support_ticket_events(actor_user_id);
create index if not exists site_test_payment_lane_settings_fixture_project_id_idx
  on private.site_test_payment_lane_settings(fixture_project_id);
create index if not exists site_test_payment_webhook_events_order_id_idx
  on private.site_test_payment_webhook_events(order_id);
commit;
