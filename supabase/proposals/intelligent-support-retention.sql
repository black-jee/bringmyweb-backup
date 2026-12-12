-- Phase 07 proposal only. Apply after threads, AI usage and intelligence proposals.
-- Does not touch tickets, replies, financial history, internal notes or knowledge approval records.
begin;
create index support_intelligence_confirmations_retention on private.support_intelligence_confirmations(confirmed_at);
create index support_thread_limits_retention on private.site_support_thread_limits(window_started_at);
create index support_mock_usage_retention on private.support_ai_mock_account_usage(usage_day);
create function private.purge_support_telemetry(p_batch integer default 500)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q integer; c integer; l integer; a integer; g integer; cutoff timestamptz:=statement_timestamp(); utc_day date;
begin
 if p_batch is null or p_batch not between 1 and 1000 then raise exception 'support_retention_invalid' using errcode='22023';end if;
 utc_day:=(cutoff at time zone 'UTC')::date;
 with selected as (select x.ctid from private.support_intelligence_questions x where x.created_at<cutoff-interval '30 days' order by x.created_at limit p_batch for update skip locked)
 delete from private.support_intelligence_questions x using selected s where x.ctid=s.ctid;
 get diagnostics q=row_count;
 with selected as (select x.ctid from private.support_intelligence_confirmations x join private.site_customer_support_tickets t on t.id=x.ticket_id where x.confirmed_at<cutoff-interval '30 days' and (t.status not in ('resolved','closed') or t.resolved_at is distinct from x.resolution_at) order by x.confirmed_at limit p_batch for update of x skip locked)
 delete from private.support_intelligence_confirmations x using selected s where x.ctid=s.ctid;
 get diagnostics c=row_count;
 with selected as (select x.ctid from private.site_support_thread_limits x where x.window_started_at<cutoff-interval '2 days' order by x.window_started_at limit p_batch for update skip locked)
 delete from private.site_support_thread_limits x using selected s where x.ctid=s.ctid;
 get diagnostics l=row_count;
 with selected as (select x.ctid from private.support_ai_mock_account_usage x where x.usage_day<utc_day-1 order by x.usage_day limit p_batch for update skip locked)
 delete from private.support_ai_mock_account_usage x using selected s where x.ctid=s.ctid;
 get diagnostics a=row_count;
 with selected as (select x.ctid from private.support_ai_mock_global_usage x where x.bucket<cutoff-interval '2 days' order by x.bucket limit p_batch for update skip locked)
 delete from private.support_ai_mock_global_usage x using selected s where x.ctid=s.ctid;
 get diagnostics g=row_count;
 return jsonb_build_object('questions',q,'stale_confirmations',c,'thread_limits',l,'account_usage',a,'global_usage',g);
end $$;
revoke all on function private.purge_support_telemetry(integer) from public,anon,authenticated,service_role;
grant usage on schema private to service_role;
grant execute on function private.purge_support_telemetry(integer) to service_role;
create function public.purge_support_telemetry(p_batch integer default 500) returns jsonb language sql security invoker set search_path='' as $$select private.purge_support_telemetry(p_batch)$$;
revoke all on function public.purge_support_telemetry(integer) from public,anon,authenticated,service_role;
grant execute on function public.purge_support_telemetry(integer) to service_role;
commit;
