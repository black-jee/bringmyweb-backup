-- Bounded, deletion-serialized cleanup for submissions whose approved
-- submitted_at retention deadline has elapsed. Manual-anchor rows are retained.
create or replace function public.purge_expired_site_form_submissions(
  p_now timestamptz default null,
  p_limit integer default 100
) returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := coalesce(p_now, statement_timestamp());
  v_owner_id uuid;
  v_remaining integer;
  v_removed integer;
  v_total integer := 0;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'p_limit must be between 1 and 500' using errcode = '22023';
  end if;

  -- Candidate discovery is deliberately unlocked. The authoritative delete
  -- happens only after taking the same per-user lock as account deletion.
  for v_owner_id in
    select distinct submission.owner_user_id
    from public.site_form_submissions as submission
    where submission.expires_at is not null
      and submission.expires_at <= v_now
      and submission.retention_anchor_pending = false
      and not exists (
        select 1
        from private.account_deletion_jobs as pending_deletion
        where pending_deletion.user_id = submission.owner_user_id
      )
    order by submission.owner_user_id
    limit p_limit
  loop
    exit when v_total >= p_limit;

    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_owner_id::text, 0)
    );

    -- Account deletion owns this user until its Storage/Auth phase completes.
    -- Never race its durable manifest or cascade deletion.
    if exists (
      select 1
      from private.account_deletion_jobs as deletion_job
      where deletion_job.user_id = v_owner_id
    ) then
      continue;
    end if;

    v_remaining := p_limit - v_total;
    delete from public.site_form_submissions as submission
    where submission.id in (
      select eligible.id
      from public.site_form_submissions as eligible
      where eligible.owner_user_id = v_owner_id
        and eligible.expires_at is not null
        and eligible.expires_at <= v_now
        and eligible.retention_anchor_pending = false
      order by eligible.expires_at, eligible.id
      limit v_remaining
    );

    get diagnostics v_removed = row_count;
    v_total := v_total + v_removed;
  end loop;

  return v_total;
end;
$function$;

revoke all on function public.purge_expired_site_form_submissions(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.purge_expired_site_form_submissions(timestamptz, integer)
  to service_role;

comment on function public.purge_expired_site_form_submissions(timestamptz, integer) is
  'Deletes at most 500 expired, non-pending form submissions; serializes per owner with account deletion.';
