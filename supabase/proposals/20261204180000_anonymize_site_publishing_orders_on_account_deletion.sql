-- PROPOSAL ONLY — preserve the financial order/evidence ledger while allowing
-- a completed account deletion to remove Auth/project associations.
-- Depends on the reviewed private.site_publishing_orders and
-- private.site_publishing_payment_evidence tables.
--
-- Unresolved provider orders remain blocked by
-- 20261203160000_block_account_deletion_with_open_site_orders.sql.
-- Settled/failed/pending order rows remain as non-customer-linked financial
-- history after Auth/project cascades set their optional association FKs NULL.

begin;

alter table private.site_publishing_orders
  alter column project_id drop not null,
  alter column owner_user_id drop not null;

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_project_id_fkey,
  drop constraint if exists site_publishing_orders_owner_user_id_fkey;

alter table private.site_publishing_orders
  add constraint site_publishing_orders_project_id_fkey
    foreign key (project_id) references public.site_projects(id) on delete set null,
  add constraint site_publishing_orders_owner_user_id_fkey
    foreign key (owner_user_id) references auth.users(id) on delete set null;

create or replace function private.guard_site_publishing_order_anonymization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  -- Auth and project cascades can SET NULL their two FKs in separate internal
  -- updates. Permit either association to be cleared, but never restore a
  -- cleared association or rewrite a non-null identity to another one.
  if old.owner_user_id is null and new.owner_user_id is not null then
    raise exception 'site_publishing_order_owner_identity_is_immutable'
      using errcode = '23514';
  end if;
  if old.project_id is null and new.project_id is not null then
    raise exception 'site_publishing_order_project_identity_is_immutable'
      using errcode = '23514';
  end if;
  if old.owner_user_id is not null
     and new.owner_user_id is not null
     and new.owner_user_id is distinct from old.owner_user_id then
    raise exception 'site_publishing_order_owner_identity_is_immutable'
      using errcode = '23514';
  end if;
  if old.project_id is not null
     and new.project_id is not null
     and new.project_id is distinct from old.project_id then
    raise exception 'site_publishing_order_project_identity_is_immutable'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_site_publishing_order_anonymization()
  from public, anon, authenticated, service_role;

drop trigger if exists site_publishing_orders_anonymization_guard
  on private.site_publishing_orders;
create trigger site_publishing_orders_anonymization_guard
before update of owner_user_id, project_id
on private.site_publishing_orders
for each row
execute function private.guard_site_publishing_order_anonymization();

commit;
