-- PROPOSAL ONLY — Production-baseline-compatible account deletion payment barrier.
-- Replaces the live Production routine without referencing Testing001 legacy
-- organizer/event/payment-evidence tables or the legacy payment-evidence bucket.
-- Depends on the reviewed private.site_publishing_orders ledger being installed
-- first. Do not apply before the complete SQL package has passed replay/tests.

begin;

create or replace function public.prepare_account_deletion(p_user_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_paths text[];
begin
  if (auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  -- Serialize deletion with checkout/provider claim/fulfillment using the
  -- Production baseline's owner advisory-lock key.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  if not exists (
    select 1 from auth.users account where account.id = p_user_id
  ) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  -- A provider request may have succeeded even if its response was lost.
  -- Do not begin Auth removal while an order could still be payable.
  if exists (
    select 1
      from private.site_publishing_orders publishing_order
     where publishing_order.owner_user_id = p_user_id
       and publishing_order.status in ('requesting', 'provider_unknown', 'created')
  ) then
    raise exception 'site_publishing_payment_pending' using errcode = '55000';
  end if;

  insert into private.account_deletion_jobs(user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select job.object_paths
    into v_paths
    from private.account_deletion_jobs job
   where job.user_id = p_user_id
   for update;

  return coalesce(v_paths, '{}'::text[]);
end;
$function$;

commit;
