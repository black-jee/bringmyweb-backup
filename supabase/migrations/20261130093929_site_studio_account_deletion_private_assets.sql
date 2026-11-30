-- Include both legacy and Preview-private Site Studio buckets in retry-safe account deletion.
-- The private: prefix is consumed by _shared/account-deletion.ts to select the correct bucket.
begin;

create or replace function public.prepare_site_asset_deletion(p_user_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_paths text[];
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  if not exists (
    select 1
    from private.account_deletion_jobs job
    where job.user_id = p_user_id
  ) then
    raise exception 'account deletion job is not prepared' using errcode = '55000';
  end if;

  select coalesce(array_agg(paths.asset_path order by paths.asset_path), '{}'::text[])
    into v_paths
    from (
      select distinct so.name as asset_path
        from storage.objects so
        join public.site_projects sp
          on left(so.name, length(sp.id::text) + 1) = sp.id::text || '/'
       where so.bucket_id = 'site-studio-assets'
         and sp.owner_user_id = p_user_id
      union
      select distinct 'private:' || so.name as asset_path
        from storage.objects so
        join public.site_projects sp
          on left(so.name, length(sp.id::text) + 1) = sp.id::text || '/'
       where so.bucket_id = 'site-studio-assets-private'
         and sp.owner_user_id = p_user_id
    ) paths;

  update private.account_deletion_jobs
     set site_asset_paths = v_paths
   where user_id = p_user_id;

  return v_paths;
end;
$function$;

revoke all on function public.prepare_site_asset_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_site_asset_deletion(uuid) to service_role;

commit;
