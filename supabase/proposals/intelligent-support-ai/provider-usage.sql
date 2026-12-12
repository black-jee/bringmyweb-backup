-- Real-provider quota proposal; uninstalled. Requires independent free-tier and privacy approval.
begin;
create table private.support_ai_provider_settings(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 eligibility_reviewed boolean not null default false,
 privacy_reviewed boolean not null default false,
 free_project_verified boolean not null default false,
 paid_authorized boolean not null default false check(not paid_authorized),
 account_daily integer not null default 20 check(account_daily between 1 and 20),
 global_daily integer not null default 100 check(global_daily between 1 and 100),
 global_minute integer not null default 5 check(global_minute between 1 and 5)
);
insert into private.support_ai_provider_settings(singleton) values(true);
create table private.support_ai_provider_account_usage(
 actor_id uuid references auth.users(id) on delete cascade,
 usage_day date not null,
 attempts integer not null check(attempts between 1 and 20),
 primary key(actor_id,usage_day)
);
create table private.support_ai_provider_global_usage(
 bucket_kind text not null check(bucket_kind in ('day','minute')),
 bucket timestamptz not null,
 attempts integer not null check(attempts between 1 and 100),
 primary key(bucket_kind,bucket)
);
alter table private.support_ai_provider_settings enable row level security;
alter table private.support_ai_provider_account_usage enable row level security;
alter table private.support_ai_provider_global_usage enable row level security;
revoke all on private.support_ai_provider_settings,private.support_ai_provider_account_usage,private.support_ai_provider_global_usage from public,anon,authenticated,service_role;
-- Private privileged core, only reachable via explicitly service-role-granted wrapper.
create function private.reserve_support_ai_provider_usage(p_actor uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare cfg private.support_ai_provider_settings%rowtype; d date; day_bucket timestamptz; min_bucket timestamptz; t timestamptz; a integer; g integer; m integer;
begin
 if p_actor is null then return false;end if;
 -- Match existing account-deletion serialization. Global settings row serializes cap reservation.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,0));
 if not exists(select 1 from auth.users u where u.id=p_actor and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then return false;end if;
 select * into cfg from private.support_ai_provider_settings where singleton for update;
 if not found or not cfg.enabled or not cfg.eligibility_reviewed or not cfg.privacy_reviewed or not cfg.free_project_verified or cfg.paid_authorized then return false;end if;
 t:=clock_timestamp();d:=(t at time zone 'UTC')::date;day_bucket:=d::timestamp at time zone 'UTC';min_bucket:=date_trunc('minute',t);
 select attempts into a from private.support_ai_provider_account_usage where actor_id=p_actor and usage_day=d;
 select attempts into g from private.support_ai_provider_global_usage where bucket_kind='day' and bucket=day_bucket;
 select attempts into m from private.support_ai_provider_global_usage where bucket_kind='minute' and bucket=min_bucket;
 if coalesce(a,0)>=cfg.account_daily or coalesce(g,0)>=cfg.global_daily or coalesce(m,0)>=cfg.global_minute then return false;end if;
 insert into private.support_ai_provider_account_usage as x values(p_actor,d,1) on conflict(actor_id,usage_day) do update set attempts=x.attempts+1;
 insert into private.support_ai_provider_global_usage as x values('day',day_bucket,1),('minute',min_bucket,1) on conflict(bucket_kind,bucket) do update set attempts=x.attempts+1;
 return true;
end $$;
revoke all on function private.reserve_support_ai_provider_usage(uuid) from public,anon,authenticated,service_role;
grant usage on schema private to service_role;
grant execute on function private.reserve_support_ai_provider_usage(uuid) to service_role;
create function public.reserve_support_ai_provider_usage(p_actor uuid) returns boolean language sql security invoker set search_path='' as $$select private.reserve_support_ai_provider_usage(p_actor)$$;
revoke all on function public.reserve_support_ai_provider_usage(uuid) from public,anon,authenticated,service_role;
grant execute on function public.reserve_support_ai_provider_usage(uuid) to service_role;
commit;
