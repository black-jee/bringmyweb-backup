-- REVIEW ONLY: Production allocation, included inside the closed atomic install.
-- Do not execute on a hosted database. No usage reset.
begin;
select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
do $quota$
begin
 if (select coalesce(sum(reserved_bytes),0) from private.site_r2_asset_reservations)>7000000000
 or exists(select 1 from private.site_r2_monthly_operations where month_utc=date_trunc('month',statement_timestamp() at time zone 'UTC')::date and (class_a>700000 or class_b>7000000))
 then raise exception 'r2_budget_existing_usage_exceeds_allocation'; end if;
end $quota$;

create or replace function public.reserve_site_r2_operation(p_class text)
returns boolean language plpgsql security invoker set search_path = ''
as $$
declare v_month date := date_trunc('month', statement_timestamp() at time zone 'UTC')::date;
begin
  if p_class is null or p_class not in ('A','B') then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
  insert into private.site_r2_monthly_operations(month_utc) values(v_month) on conflict do nothing;
  if p_class='A' then
    update private.site_r2_monthly_operations set class_a=class_a+1 where month_utc=v_month and class_a<700000;
  else
    update private.site_r2_monthly_operations set class_b=class_b+1 where month_utc=v_month and class_b<7000000;
  end if;
  return found;
end;
$$;

create or replace function public.reserve_site_r2_upload(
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
  if v_used+p_bytes>7000000000 or v_count>=100 or v_project_bytes+p_bytes>30000000 then return false; end if;
  insert into private.site_r2_monthly_operations(month_utc) values(v_month) on conflict do nothing;
  update private.site_r2_monthly_operations set class_a=class_a+1
    where month_utc=v_month and class_a<700000;
  if not found then return false; end if;
  insert into private.site_r2_asset_reservations(project_id,asset_id,owner_user_id,reserved_bytes)
    values(p_project_id,p_asset_id,p_owner_user_id,p_bytes);
  return true;
end;
$$;
commit;
