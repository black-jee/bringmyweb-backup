-- DEPRECATED VALIDATION ARTIFACT — intentionally non-executable.
-- The old validation copy diverged from the canonical proposal migration and
-- referenced the legacy subscription webhook ledger, which is absent from the
-- Production baseline. Tests must execute the actual migration file:
-- supabase/migrations/20261127050231_site_studio_one_time_publishing_orders.sql
--
-- Keep this guard so an operator cannot accidentally replay the stale copy.
do $deprecated$
begin
  raise exception 'deprecated_one_time_orders_validation_copy_use_canonical_migration';
end;
$deprecated$;
