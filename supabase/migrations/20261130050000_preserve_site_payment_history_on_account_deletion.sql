begin;

-- These references are historical evidence, not live ownership relationships.
-- Preserve the original UUIDs and all provider/contract data after account or
-- project deletion; do not cascade-delete captured payment or trial history.
-- site_test_payment_webhook_events.order_id intentionally retains its RESTRICT
-- reference to site_test_payment_orders, preserving signed webhook evidence.
-- These drops are deliberately idempotent: earlier account-deletion
-- retention proposals may already have removed some of the same historical
-- attribution FKs. The complete package must replay in timestamp order.
alter table private.site_account_trial_claims
  drop constraint if exists site_account_trial_claims_owner_user_id_fkey,
  drop constraint if exists site_account_trial_claims_claimed_project_id_fkey;

alter table private.site_billing_agreements
  drop constraint if exists site_billing_agreements_project_id_fkey;

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_owner_user_id_fkey,
  drop constraint if exists site_publishing_orders_project_id_fkey;

alter table private.site_test_payment_orders
  drop constraint if exists site_test_payment_orders_owner_user_id_fkey,
  drop constraint if exists site_test_payment_orders_project_id_fkey,
  drop constraint if exists site_test_payment_orders_finalized_version_id_fkey;

-- Finance attribution remains a historical UUID. Deleting a user must not
-- delete or block preservation of a finance entry.
alter table public.platform_finance_entries
  drop constraint if exists platform_finance_entries_recorded_by_fkey;

-- The fixture owner is paired with the fixture project. The project FK remains
-- RESTRICT; a BEFORE DELETE trigger clears both pointers atomically first.
alter table private.site_test_payment_lane_settings
  drop constraint if exists site_test_payment_lane_settings_fixture_owner_user_id_fkey;

create or replace function private.detach_site_test_payment_fixture_before_project_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update private.site_test_payment_lane_settings
     set fixture_owner_user_id = null,
         fixture_project_id = null
   where fixture_project_id = old.id;

  return old;
end;
$function$;

revoke all on function private.detach_site_test_payment_fixture_before_project_delete()
  from public, anon, authenticated, service_role;

drop trigger if exists detach_site_test_payment_fixture_before_project_delete
  on public.site_projects;

create trigger detach_site_test_payment_fixture_before_project_delete
before delete on public.site_projects
for each row
execute function private.detach_site_test_payment_fixture_before_project_delete();

comment on function private.detach_site_test_payment_fixture_before_project_delete() is
  'Clears the paired Test Mode fixture pointers before their referenced project is deleted; does not change the Test Mode enabled flag.';

-- Preserve historical finance attribution after user deletion, while keeping
-- new/changed attribution constrained to a real Auth identity.
create or replace function private.require_existing_platform_finance_recorder()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.recorded_by is null
     or not exists (
       select 1 from auth.users account where account.id = new.recorded_by
     ) then
    raise exception 'finance_recorder_not_found' using errcode = '23503';
  end if;
  return new;
end;
$function$;

revoke all on function private.require_existing_platform_finance_recorder()
  from public, anon, authenticated, service_role;

drop trigger if exists platform_finance_entries_recorder_exists
  on public.platform_finance_entries;

create trigger platform_finance_entries_recorder_exists
before insert or update of recorded_by
on public.platform_finance_entries
for each row
execute function private.require_existing_platform_finance_recorder();

comment on function private.require_existing_platform_finance_recorder() is
  'Requires a live Auth identity for new or changed finance attribution while allowing historical recorded_by UUIDs to survive account deletion.';

commit;
