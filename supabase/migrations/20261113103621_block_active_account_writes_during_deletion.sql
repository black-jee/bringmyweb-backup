-- A pending account-deletion job is a write lock for that account.
-- Keep the lock until Auth deletion is confirmed and the job is explicitly cleared.
begin;

create or replace function private.is_active_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and (u.banned_until is null or u.banned_until <= now())
      and coalesce(u.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
      and not exists (
        select 1
        from private.account_deletion_jobs job
        where job.user_id = u.id
      )
  );
$function$;

revoke all on function private.is_active_account() from public, anon;
grant execute on function private.is_active_account() to authenticated;

commit;
