-- Resume an account deletion after Auth removal if the final job cleanup RPC failed.
-- Both Storage manifests were persisted before Auth deletion; never rebuild them from
-- cascaded project rows during a retry.
begin;

create or replace function public.resume_account_deletion_storage(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_manifest jsonb;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;
  if exists (
    select 1 from auth.users where id = p_user_id
  ) then
    raise exception 'target account still exists; normal preparation is required' using errcode = '55000';
  end if;

  select jsonb_build_object(
    'payment_evidence_paths', job.object_paths,
    'site_asset_paths', job.site_asset_paths
  )
  into v_manifest
  from private.account_deletion_jobs job
  where job.user_id = p_user_id;

  if not found then
    raise exception 'account deletion job not found' using errcode = 'P0002';
  end if;

  return v_manifest;
end;
$function$;

revoke all on function public.resume_account_deletion_storage(uuid) from public, anon, authenticated;
grant execute on function public.resume_account_deletion_storage(uuid) to service_role;

commit;
