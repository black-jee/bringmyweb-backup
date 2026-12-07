-- PRODUCTION COMPATIBILITY CANDIDATE / REVIEW ONLY. NOT VALIDATED ON PG17.
-- Do not execute against any hosted project or enable any Worker/feature flag.
-- Derived from r2-asset-quota-foundation.sql at 5093b37048b115877a7e20b7206e2d31b05ee45a; source blob ace3bf14614ba12991be2124905ffb523a9e618a.
-- Requires separate closed-install ACL review, shared quota allocation, and integrated release tests.
-- REVIEW PROPOSAL ONLY. Not a migration; do not install until integration and replay tests pass.
-- Reserve before every R2 PUT; retain reservations on ambiguous outcomes.
-- Never automatically release a reservation without confirming no object exists.
begin;
create table private.site_r2_asset_reservations (
  project_id uuid not null,
  asset_id text not null check (asset_id ~ '^ast_[A-Za-z0-9_-]{4,64}$'),
  owner_user_id uuid not null,
  reserved_bytes bigint not null check (reserved_bytes between 1 and 3145728),
  state text not null default 'reserved' check (state in ('reserved','stored','quarantined')),
  cleanup_claim uuid,
  created_at timestamptz not null default now(),
  primary key (project_id, asset_id)
);
-- Deliberately no cascading FK: deleting a project must not release budget
-- while an external R2 object still exists.
alter table private.site_r2_asset_reservations enable row level security;
revoke all on private.site_r2_asset_reservations from public, anon, authenticated;
grant select,insert,update,delete on private.site_r2_asset_reservations to service_role;

-- Permanent key tombstones prevent delayed requests from reusing deleted keys.
create table private.site_r2_retired_keys (
 project_id uuid not null,
 asset_id text not null,
 primary key(project_id,asset_id)
);
alter table private.site_r2_retired_keys enable row level security;
revoke all on private.site_r2_retired_keys from public,anon,authenticated;
grant select,insert on private.site_r2_retired_keys to service_role;

create table private.site_r2_monthly_operations (
  month_utc date primary key,
  class_a bigint not null default 0 check (class_a between 0 and 800000),
  class_b bigint not null default 0 check (class_b between 0 and 8000000)
);
alter table private.site_r2_monthly_operations enable row level security;
revoke all on private.site_r2_monthly_operations from public, anon, authenticated;
grant select,insert,update on private.site_r2_monthly_operations to service_role;

-- Narrow privileged predicate; no account records returned and no API role access.
create function private.site_r2_account_available(p_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select p_user_id is not null and exists(
   select 1 from auth.users u where u.id=p_user_id
    and (u.banned_until is null or u.banned_until <= pg_catalog.now())
    and coalesce(u.raw_app_meta_data->>'account_suspended','false') <> 'true'
    and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id)
 );
$$;
revoke all on function private.site_r2_account_available(uuid) from public,anon,authenticated;
grant execute on function private.site_r2_account_available(uuid) to service_role;

-- Production deliberately denies direct service-role SELECT on site_projects.
-- Return only an ownership boolean; never widen table ACLs for the Worker.
create function private.site_r2_project_owned(p_project_id uuid,p_owner_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $owned$
 select p_project_id is not null and p_owner_user_id is not null and exists(
  select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=p_owner_user_id
 );
$owned$;
revoke all on function private.site_r2_project_owned(uuid,uuid) from public,anon,authenticated;
grant execute on function private.site_r2_project_owned(uuid,uuid) to service_role;

-- Service-only, transactional reservation. The calling server MUST obtain
-- p_owner_user_id from a verified Supabase session, never from request JSON.
create function public.reserve_site_r2_upload(
  p_owner_user_id uuid, p_project_id uuid, p_asset_id text, p_bytes bigint
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_month date := date_trunc('month', statement_timestamp() at time zone 'UTC')::date;
  v_used bigint;
  v_count bigint;
  v_project_bytes bigint;
begin
  if p_owner_user_id is null or p_project_id is null or p_asset_id is null
    or p_asset_id !~ '^ast_[A-Za-z0-9_-]{4,64}$'
    or p_bytes is null or p_bytes not between 1 and 3145728 then return false; end if;
  -- Match the existing account deletion mutex before taking the budget lock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_user_id::text,0));
  if not private.site_r2_account_available(p_owner_user_id)
    then return false; end if;
  -- A single shared lock serializes quota reservations and later cleanup.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
  if not private.site_r2_project_owned(p_project_id,p_owner_user_id) then return false; end if;
  if exists (select 1 from private.site_r2_asset_reservations
    where project_id=p_project_id and asset_id=p_asset_id) then return false; end if;
  if exists(select 1 from private.site_r2_retired_keys where project_id=p_project_id and asset_id=p_asset_id) then return false; end if;
  select coalesce(sum(reserved_bytes),0) into v_used from private.site_r2_asset_reservations;
  select count(*),coalesce(sum(reserved_bytes),0) into v_count,v_project_bytes
    from private.site_r2_asset_reservations where project_id=p_project_id;
  if v_used+p_bytes>8000000000 or v_count>=100 or v_project_bytes+p_bytes>30000000 then return false; end if;
  insert into private.site_r2_monthly_operations(month_utc) values(v_month) on conflict do nothing;
  update private.site_r2_monthly_operations set class_a=class_a+1
    where month_utc=v_month and class_a<800000;
  if not found then return false; end if;
  insert into private.site_r2_asset_reservations(project_id,asset_id,owner_user_id,reserved_bytes)
    values(p_project_id,p_asset_id,p_owner_user_id,p_bytes);
  return true;
end;
$$;
revoke all on function public.reserve_site_r2_upload(uuid,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.reserve_site_r2_upload(uuid,uuid,text,bigint) to service_role;

-- Reserve every billable operation including retries, metadata checks and lists.
-- The API must call this BEFORE each external request (except the first PUT,
-- already reserved above). These counters are application ceilings, not a
-- guarantee against charges from other clients/buckets or provider accounting.
create function public.reserve_site_r2_operation(p_class text)
returns boolean language plpgsql security invoker set search_path = ''
as $$
declare v_month date := date_trunc('month', statement_timestamp() at time zone 'UTC')::date;
begin
  if p_class is null or p_class not in ('A','B') then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
  insert into private.site_r2_monthly_operations(month_utc) values(v_month) on conflict do nothing;
  if p_class='A' then
    update private.site_r2_monthly_operations set class_a=class_a+1 where month_utc=v_month and class_a<800000;
  else
    update private.site_r2_monthly_operations set class_b=class_b+1 where month_utc=v_month and class_b<8000000;
  end if;
  return found;
end;
$$;
revoke all on function public.reserve_site_r2_operation(text) from public,anon,authenticated;
grant execute on function public.reserve_site_r2_operation(text) to service_role;
-- Server-only confirmation. The adapter must verify a successful conditional PUT.
-- A deletion race leaves the reservation intact for reconciliation.
create function public.mark_site_r2_asset_stored(p_project_id uuid,p_asset_id text)
returns boolean language plpgsql security invoker set search_path=''
as $$
declare v_owner uuid;
begin
  select owner_user_id into v_owner from private.site_r2_asset_reservations
    where project_id=p_project_id and asset_id=p_asset_id;
  if v_owner is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
  if not private.site_r2_account_available(v_owner)
    or not private.site_r2_project_owned(p_project_id,v_owner)
    then return false; end if;
  update private.site_r2_asset_reservations set state='stored'
    where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner and state='reserved';
  return found;
end;
$$;
revoke all on function public.mark_site_r2_asset_stored(uuid,text) from public,anon,authenticated;
grant execute on function public.mark_site_r2_asset_stored(uuid,text) to service_role;

-- This metadata lookup is NOT a public delivery authorization decision.
-- The caller must independently verify exact publication reference or ownership.
create function public.get_site_r2_asset_metadata(p_project_id uuid,p_asset_id text)
returns table(state text,bytes bigint)
language sql stable security invoker set search_path=''
as $$
 select r.state,r.reserved_bytes
 from private.site_r2_asset_reservations r
 where r.project_id=p_project_id and r.asset_id=p_asset_id and r.state='stored'
 and private.site_r2_project_owned(r.project_id,r.owner_user_id)
 and private.site_r2_account_available(r.owner_user_id);
$$;
revoke all on function public.get_site_r2_asset_metadata(uuid,text) from public,anon,authenticated;
grant execute on function public.get_site_r2_asset_metadata(uuid,text) to service_role;

-- RELEASE BLOCKER: extend deletion jobs to enumerate R2 objects and safely
-- reconcile in-flight or uncertain PUT operations before final account removal.
-- Never release budget based solely on absence of the project or user.
-- Keep deletion recovery durable until every R2 reservation is reconciled.
-- This trigger is defense in depth, including direct job-completion RPC calls.
create function private.guard_r2_account_deletion_completion()
returns trigger language plpgsql security definer set search_path=''
as $r2guard$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.user_id::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
  if exists(select 1 from private.site_r2_asset_reservations r where r.owner_user_id=old.user_id) then
    raise exception 'R2 storage cleanup remains pending' using errcode='55000';
  end if;
  return old;
end;
$r2guard$;
revoke all on function private.guard_r2_account_deletion_completion() from public,anon,authenticated,service_role;
create trigger guard_r2_account_deletion_completion
before delete on private.account_deletion_jobs
for each row execute function private.guard_r2_account_deletion_completion();

create function private.site_r2_deletion_pending(p_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $cleanup$
 select exists(select 1 from private.account_deletion_jobs where user_id=p_user_id);
$cleanup$;
revoke all on function private.site_r2_deletion_pending(uuid) from public,anon,authenticated;
grant execute on function private.site_r2_deletion_pending(uuid) to service_role;

-- Only known-completed PUTs may enter cleanup. Reserved/uncertain PUTs
-- remain blocked until independently reconciled; time alone is insufficient.
-- Restrict initial cleanup to accounts already undergoing deletion.
create function public.claim_site_r2_account_cleanup(p_project_id uuid,p_asset_id text)
returns uuid language plpgsql security invoker set search_path=''
as $cleanup$
declare v_owner uuid; v_claim uuid;
begin
 select owner_user_id into v_owner from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if private.site_r2_account_available(v_owner) then return null; end if;
 -- Account ineligibility alone (e.g. suspension) must never authorize deletion.
 -- The privileged predicate below requires an actual persisted deletion job.
 if not private.site_r2_deletion_pending(v_owner) then return null; end if;
 update private.site_r2_asset_reservations set state='quarantined',cleanup_claim=gen_random_uuid()
 where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner and state='stored' and cleanup_claim is null
 returning cleanup_claim into v_claim;
 return v_claim;
end;
$cleanup$;
revoke all on function public.claim_site_r2_account_cleanup(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_site_r2_account_cleanup(uuid,text) to service_role;

-- The trusted caller must have confirmed DELETE and subsequent HEAD absence.
-- No quota release occurs for a missing or stale claim.
create function public.finalize_site_r2_cleanup(p_project_id uuid,p_asset_id text,p_claim uuid)
returns boolean language plpgsql security invoker set search_path=''
as $cleanup$
declare v_owner uuid;
begin
 if p_claim is null then return false; end if;
 select owner_user_id into v_owner from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if not exists(select 1 from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id and state='quarantined' and cleanup_claim=p_claim) then return false; end if;
 insert into private.site_r2_retired_keys values(p_project_id,p_asset_id) on conflict do nothing;
 delete from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id and cleanup_claim=p_claim;
 return found;
end;
$cleanup$;
revoke all on function public.finalize_site_r2_cleanup(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.finalize_site_r2_cleanup(uuid,text,uuid) to service_role;

-- Recovery is restricted to previously claimed immutable keys. Replaying a
-- DELETE is safe for a retired key because no new PUT can reserve that key.
-- Uncertain PUT reservations are deliberately excluded.
create function public.resume_site_r2_account_cleanup(p_project_id uuid,p_asset_id text)
returns uuid language plpgsql security invoker set search_path=''
as $recovery$
declare v_owner uuid; v_claim uuid;
begin
 select owner_user_id into v_owner from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if not private.site_r2_deletion_pending(v_owner) then return null; end if;
 select cleanup_claim into v_claim from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner
 and state='quarantined' and cleanup_claim is not null;
 return v_claim;
end;
$recovery$;
revoke all on function public.resume_site_r2_account_cleanup(uuid,text) from public,anon,authenticated;
grant execute on function public.resume_site_r2_account_cleanup(uuid,text) to service_role;

commit;
