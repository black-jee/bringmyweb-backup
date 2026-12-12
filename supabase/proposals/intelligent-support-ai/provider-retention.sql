-- Uninstalled. Run only after provider-usage.sql; no scheduler registered.
begin;
create index support_ai_provider_account_usage_retention on private.support_ai_provider_account_usage(usage_day);
create function private.purge_support_provider_usage(p_batch integer default 500)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a integer; g integer; cutoff timestamptz:=statement_timestamp(); utc_day date;
begin
 if p_batch is null or p_batch not between 1 and 1000 then raise exception 'support_retention_invalid' using errcode='22023';end if;
 utc_day:=(cutoff at time zone 'UTC')::date;
 with selected as (select x.ctid from private.support_ai_provider_account_usage x where x.usage_day<utc_day-1 order by x.usage_day limit p_batch for update skip locked)
 delete from private.support_ai_provider_account_usage x using selected s where x.ctid=s.ctid;
 get diagnostics a=row_count;
 with selected as (select x.ctid from private.support_ai_provider_global_usage x where x.bucket<cutoff-interval '2 days' order by x.bucket limit p_batch for update skip locked)
 delete from private.support_ai_provider_global_usage x using selected s where x.ctid=s.ctid;
 get diagnostics g=row_count;
 return jsonb_build_object('account_usage',a,'global_usage',g);
end $$;
revoke all on function private.purge_support_provider_usage(integer) from public,anon,authenticated,service_role;
grant execute on function private.purge_support_provider_usage(integer) to service_role;
create function public.purge_support_provider_usage(p_batch integer default 500) returns jsonb language sql security invoker set search_path='' as $$select private.purge_support_provider_usage(p_batch)$$;
revoke all on function public.purge_support_provider_usage(integer) from public,anon,authenticated,service_role;
grant execute on function public.purge_support_provider_usage(integer) to service_role;
commit;
