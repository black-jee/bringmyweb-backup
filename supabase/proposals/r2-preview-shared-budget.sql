-- REVIEW ONLY: Testing001 allocation; never apply to Production.
-- Keep Worker closed during installation. No historical counter reset.
begin;
set local lock_timeout='5s';
do $guard$
begin
 if to_regprocedure('public.is_account_active_for_user(uuid)') is null or to_regprocedure('private.site_project_has_preview_entitlement(uuid)') is null or to_regprocedure('private.site_project_has_public_entitlement_at(uuid,timestamptz)') is not null then raise exception 'r2_preview_budget_wrong_baseline';end if;
 if md5(pg_get_functiondef('public.reserve_site_r2_operation(text)'::regprocedure)) is distinct from '1ce44dc3370c49d26c9f8febbcdac548' or md5(pg_get_functiondef('public.reserve_site_r2_upload(uuid,uuid,text,bigint)'::regprocedure)) is distinct from 'fa905eafe2289c814b8c9852a77587a8' then raise exception 'r2_preview_budget_source_drift';end if;
end $guard$;
select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
do $quota$
begin
 if (select coalesce(sum(reserved_bytes),0) from private.site_r2_asset_reservations)>1000000000
 or exists(select 1 from private.site_r2_monthly_operations where month_utc=date_trunc('month',statement_timestamp() at time zone 'UTC')::date and (class_a>100000 or class_b>1000000))
 then raise exception 'r2_budget_existing_usage_exceeds_allocation'; end if;
end $quota$;

CREATE OR REPLACE FUNCTION public.reserve_site_r2_operation(p_class text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_month date:=date_trunc('month',statement_timestamp() at time zone 'UTC')::date;
begin
 if p_class is null or p_class not in ('A','B') then return false; end if; perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 insert into private.site_r2_monthly_operations(month_utc) values(v_month) on conflict do nothing;
 if p_class='A' then update private.site_r2_monthly_operations set class_a=class_a+1 where month_utc=v_month and class_a<100000; else update private.site_r2_monthly_operations set class_b=class_b+1 where month_utc=v_month and class_b<1000000; end if; return found;
end; $function$;

CREATE OR REPLACE FUNCTION public.reserve_site_r2_upload(p_owner_user_id uuid, p_project_id uuid, p_asset_id text, p_bytes bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_month date:=date_trunc('month',statement_timestamp() at time zone 'UTC')::date; v_used bigint; v_count bigint; v_project_bytes bigint;
begin
 if p_owner_user_id is null or p_project_id is null or p_asset_id is null or p_asset_id !~ '^ast_[A-Za-z0-9_-]{4,64}$' or p_bytes is null or p_bytes not between 1 and 3145728 then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_user_id::text,0));
 if not private.site_r2_account_available(p_owner_user_id) then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=p_owner_user_id) then return false; end if;
 if exists(select 1 from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id) or exists(select 1 from private.site_r2_retired_keys where project_id=p_project_id and asset_id=p_asset_id) then return false; end if;
 select coalesce(sum(reserved_bytes),0) into v_used from private.site_r2_asset_reservations;
 select count(*),coalesce(sum(reserved_bytes),0) into v_count,v_project_bytes from private.site_r2_asset_reservations where project_id=p_project_id;
 if v_used+p_bytes>1000000000 or v_count>=100 or v_project_bytes+p_bytes>30000000 then return false; end if;
 insert into private.site_r2_monthly_operations(month_utc) values(v_month) on conflict do nothing;
 update private.site_r2_monthly_operations set class_a=class_a+1 where month_utc=v_month and class_a<100000; if not found then return false; end if;
 insert into private.site_r2_asset_reservations(project_id,asset_id,owner_user_id,reserved_bytes) values(p_project_id,p_asset_id,p_owner_user_id,p_bytes); return true;
end; $function$;
revoke all on function public.reserve_site_r2_operation(text),public.reserve_site_r2_upload(uuid,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.reserve_site_r2_operation(text),public.reserve_site_r2_upload(uuid,uuid,text,bigint) to service_role;
commit;
