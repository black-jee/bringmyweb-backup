-- SUPERSEDED — do not apply this migration in the Production payment package.
-- It removed owner/project foreign keys but retained the raw customer UUIDs.
-- Replaced by proposal 20261204180000_anonymize_site_publishing_orders_on_account_deletion.sql,
-- which preserves order/evidence rows while clearing those associations on deletion.
begin;

do $preflight$
begin
  if to_regclass('private.site_publishing_orders') is null then
    raise exception 'site_publishing_orders_missing_before_history_retention';
  end if;
end;
$preflight$;

-- The order's owner/project UUIDs are historical attribution, not live
-- authorization. Keeping RESTRICT foreign keys here would prevent the existing
-- account-deletion workflow from removing the customer and project. Runtime
-- access remains protected by the private schema, RLS, zero table grants, and
-- owner-scoped SECURITY DEFINER RPCs.
alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_owner_user_id_fkey;

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_project_id_fkey;

comment on column private.site_publishing_orders.owner_user_id is
  'Historical owner UUID captured at order creation; intentionally not a foreign key so account deletion preserves payment evidence.';
comment on column private.site_publishing_orders.project_id is
  'Historical project UUID captured at order creation; intentionally not a foreign key so project deletion preserves payment evidence.';

do $verify$
begin
  if exists (
    select 1
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'private'
       and t.relname = 'site_publishing_orders'
       and c.contype = 'f'
       and (
         pg_get_constraintdef(c.oid) like '%REFERENCES auth.users%'
         or pg_get_constraintdef(c.oid) like '%REFERENCES public.site_projects%'
       )
  ) then
    raise exception 'site_publishing_order_history_foreign_key_remains';
  end if;
end;
$verify$;

commit;
