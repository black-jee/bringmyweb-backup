-- Review-only Production proposal; not installed by this commit.
begin;
create function public.is_account_active_for_user(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select coalesce((select auth.jwt()->>'role') = 'service_role',false) and p_user_id is not null and exists (
 select 1 from auth.users u where u.id=p_user_id
 and (u.banned_until is null or u.banned_until <= pg_catalog.now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false') <> 'true'
 and not exists (select 1 from private.account_deletion_jobs j where j.user_id=u.id)
 );
$$;
create function public.list_pending_account_deletion_recovery_jobs(p_limit integer default 100)
returns table(user_id uuid,created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
 if (select auth.jwt()->>'role') is distinct from 'service_role' then
 raise exception 'service role required' using errcode='42501'; end if;
 if p_limit is null or p_limit not between 1 and 500 then
 raise exception 'invalid_recovery_batch_size' using errcode='22023'; end if;
 return query select j.user_id,j.created_at from private.account_deletion_jobs j
 where not exists(select 1 from auth.users u where u.id=j.user_id)
 order by j.created_at,j.user_id limit p_limit;
end;
$$;
revoke all on function public.is_account_active_for_user(uuid), public.list_pending_account_deletion_recovery_jobs(integer) from public,anon,authenticated;
grant execute on function public.is_account_active_for_user(uuid), public.list_pending_account_deletion_recovery_jobs(integer) to service_role;
commit;
