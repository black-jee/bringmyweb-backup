-- Operator-only recovery discovery for account deletions whose Auth identity
-- was removed but whose durable Storage cleanup barrier could not be cleared.
-- The RPC exposes only UUIDs and timestamps, never object paths or account data.
begin;

create or replace function public.list_pending_account_deletion_recovery_jobs(
  p_limit integer default 100
)
returns table(user_id uuid, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 500 then
    raise exception 'invalid_recovery_batch_size' using errcode = '22023';
  end if;

  return query
  select job.user_id, job.created_at
    from private.account_deletion_jobs job
   where not exists (
     select 1 from auth.users account where account.id = job.user_id
   )
   order by job.created_at, job.user_id
   limit p_limit;
end;
$function$;

revoke all on function public.list_pending_account_deletion_recovery_jobs(integer)
  from public, anon, authenticated;
grant execute on function public.list_pending_account_deletion_recovery_jobs(integer)
  to service_role;

do $verify$
begin
  if not has_function_privilege(
       'service_role',
       'public.list_pending_account_deletion_recovery_jobs(integer)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.list_pending_account_deletion_recovery_jobs(integer)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.list_pending_account_deletion_recovery_jobs(integer)',
       'EXECUTE'
     ) then
    raise exception 'account_deletion_recovery_discovery_acl_invalid';
  end if;
end;
$verify$;

commit;
