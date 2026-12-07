-- REVIEW ONLY: active-account abandoned reservation recovery, not stored image GC.
-- Install only after isolated PostgreSQL concurrency and reference-integrity tests.
begin;
create or replace function public.list_site_r2_abandoned_reservations()
returns table(project_id uuid, asset_id text)
language sql security invoker set search_path = '' as $$
 select r.project_id,r.asset_id
 from private.site_r2_asset_reservations r
 where r.state='reserved' and r.cleanup_claim is null
 and r.asset_id ~ '^ast_r2_[A-Za-z0-9_-]{8,58}$'
 and r.created_at <= statement_timestamp()-interval '24 hours'
 and private.site_r2_account_available(r.owner_user_id)
 order by r.created_at,r.project_id,r.asset_id limit 8
$$;
revoke all on function public.list_site_r2_abandoned_reservations() from public,anon,authenticated;
grant execute on function public.list_site_r2_abandoned_reservations() to service_role;
-- This discovery RPC deliberately cannot mutate assets. A separate atomic claim
-- and receipt interlock must be reviewed before any worker consumes the list.
commit;
