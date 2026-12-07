-- REVIEW ONLY: durable bounded retry selection for Testing001.
-- Separate state: never update an existing fenced reservation to track retries.
begin;
create table private.site_r2_abandoned_retry (
 project_id uuid not null,
 asset_id text not null,
 last_attempt_at timestamptz not null,
 primary key(project_id,asset_id),
 foreign key(project_id,asset_id) references private.site_r2_asset_reservations(project_id,asset_id) on delete cascade
);
alter table private.site_r2_abandoned_retry enable row level security;
revoke all on private.site_r2_abandoned_retry from public,anon,authenticated;
grant select,insert,update on private.site_r2_abandoned_retry to service_role;

-- Discovery now leases a bounded selection for five minutes. No R2 call or
-- fence mutation occurs here. Unattempted rows are preferred over retries.
-- Existing reservation locks prevent duplicate selection by parallel invocations.
create or replace function public.list_site_r2_abandoned_reservations()
returns table(project_id uuid, asset_id text)
language sql volatile security invoker set search_path='' as $$
 with candidates as materialized (
  select r.project_id,r.asset_id,r.created_at,t.last_attempt_at
  from private.site_r2_asset_reservations r
  left join private.site_r2_abandoned_retry t using(project_id,asset_id)
  where r.state='reserved' and r.cleanup_claim is null
    and r.asset_id ~ '^ast_r2_[A-Za-z0-9_-]{8,58}$'
    and r.created_at <= statement_timestamp()-interval '24 hours'
    and (t.last_attempt_at is null or t.last_attempt_at <= statement_timestamp()-interval '5 minutes')
    and private.site_r2_account_available(r.owner_user_id)
  order by t.last_attempt_at nulls first,r.created_at,r.project_id,r.asset_id
  limit 8 for update of r skip locked
 ), leased as (
  insert into private.site_r2_abandoned_retry as retry(project_id,asset_id,last_attempt_at)
  select c.project_id,c.asset_id,statement_timestamp() from candidates c
  on conflict on constraint site_r2_abandoned_retry_pkey do update
  set last_attempt_at=excluded.last_attempt_at
  where retry.last_attempt_at<=statement_timestamp()-interval '5 minutes'
  returning retry.project_id,retry.asset_id
 )
 select l.project_id,l.asset_id from leased l join candidates c using(project_id,asset_id)
 order by c.last_attempt_at nulls first,c.created_at,c.project_id,c.asset_id
$$;
revoke all on function public.list_site_r2_abandoned_reservations() from public,anon,authenticated;
grant execute on function public.list_site_r2_abandoned_reservations() to service_role;
commit;
