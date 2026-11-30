-- Keep the account-deletion barrier until the Auth identity is absent.
-- This is a forward replacement of the live RPC; CREATE OR REPLACE preserves
-- the existing function identity and its EXECUTE ACL.
create or replace function public.complete_account_deletion_storage(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private, auth
as $function$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  -- Match prepare_account_deletion's lock key so concurrent retries cannot
  -- race the final barrier removal.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- Storage cleanup alone is insufficient: the barrier must remain until
  -- Auth deletion has been independently confirmed by the caller.
  if exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Auth identity still exists; deletion barrier retained'
      using errcode = '55000';
  end if;

  delete from private.account_deletion_jobs
  where user_id = p_user_id;

  return found;
end;
$function$;

comment on function public.complete_account_deletion_storage(uuid) is
  'Service-role only. Clears the durable account-deletion job only after Auth identity absence is confirmed under the per-user deletion advisory lock.';
