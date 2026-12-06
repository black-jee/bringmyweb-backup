-- REVIEW ONLY: Testing001; requires installed R2 quota foundation.
-- Durable job existence is mandatory even for empty manifests. The service
-- role already owns narrow reservation SELECT and deletion-pending predicate.
begin;
create function public.list_site_r2_account_cleanup(p_owner_user_id uuid)
returns jsonb language sql stable security invoker set search_path=''
as $manifest$
  select case when not private.site_r2_deletion_pending(p_owner_user_id) then null
    else coalesce((
      select jsonb_agg(to_jsonb(batch) order by batch.state='reserved',batch.project_id,batch.asset_id)
      from (
        select owner_user_id,project_id,asset_id,state
        from private.site_r2_asset_reservations
        where owner_user_id=p_owner_user_id
        order by state='reserved',project_id,asset_id
        limit 8
      ) batch
    ),'[]'::jsonb) end;
$manifest$;
revoke all on function public.list_site_r2_account_cleanup(uuid) from public,anon,authenticated;
grant execute on function public.list_site_r2_account_cleanup(uuid) to service_role;
commit;
