-- VALIDATION PROPOSAL ONLY.
-- Run only against a disposable local PostgreSQL/Supabase database.
-- Creates candidate FK-supporting indexes inside a transaction, verifies them,
-- then rolls back. This is not a migration and has not been applied remotely.
begin;

create index if not exists site_customer_reviews_moderated_by_idx
  on private.site_customer_reviews (moderated_by);
create index if not exists site_customer_reviews_owner_user_id_idx
  on private.site_customer_reviews (owner_user_id);
create index if not exists site_customer_support_notes_author_user_id_idx
  on private.site_customer_support_internal_notes (author_user_id);
create index if not exists site_customer_support_events_actor_user_id_idx
  on private.site_customer_support_ticket_events (actor_user_id);
create index if not exists site_test_payment_orders_project_id_idx
  on private.site_test_payment_orders (project_id);
create index if not exists site_test_payment_webhook_events_order_id_idx
  on private.site_test_payment_webhook_events (order_id);
create index if not exists platform_finance_entries_organizer_id_idx
  on public.platform_finance_entries (organizer_id);
create index if not exists platform_finance_entries_recorded_by_idx
  on public.platform_finance_entries (recorded_by);

do $test$
declare
  v_index text;
begin
  foreach v_index in array array[
    'site_customer_reviews_moderated_by_idx',
    'site_customer_reviews_owner_user_id_idx',
    'site_customer_support_notes_author_user_id_idx',
    'site_customer_support_events_actor_user_id_idx',
    'site_test_payment_orders_project_id_idx',
    'site_test_payment_webhook_events_order_id_idx',
    'platform_finance_entries_organizer_id_idx',
    'platform_finance_entries_recorded_by_idx'
  ] loop
    if to_regclass(v_index) is null then
      raise exception 'Expected candidate index was not created: %', v_index;
    end if;
  end loop;
end;
$test$;

rollback;
