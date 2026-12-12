-- Qualify ambiguous report_id column; preserve installed authorization and transition rules.
CREATE OR REPLACE FUNCTION private.update_platform_problem_report_status(p_report_id uuid, p_status text)
 RETURNS TABLE(report_id uuid, status text, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_report private.platform_problem_reports%rowtype;
  v_now timestamptz := clock_timestamp();
  v_expiry timestamptz;
begin
  perform private.require_platform_problem_report_owner();
  if p_status is null or p_status not in ('new','reviewing','resolved','closed') then
    raise exception 'Invalid report status' using errcode = '22023';
  end if;

  select * into v_report
    from private.platform_problem_reports
   where id = p_report_id
   for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  if v_report.status = p_status then
    return query select v_report.id, v_report.status, v_report.updated_at;
    return;
  end if;

  if v_report.status in ('resolved','closed') and p_status <> 'reviewing' then
    raise exception 'Resolved reports can only be reopened for review' using errcode = '22023';
  end if;
  if v_report.status = 'new' and p_status not in ('reviewing','resolved','closed') then
    raise exception 'Invalid report status transition' using errcode = '22023';
  end if;
  if v_report.status = 'reviewing' and p_status not in ('new','resolved','closed') then
    raise exception 'Invalid report status transition' using errcode = '22023';
  end if;

  v_expiry := case
    when p_status in ('resolved','closed') then v_now + interval '90 days'
    else v_report.created_at + interval '180 days'
  end;

  update private.platform_problem_reports as report
     set status = p_status,
         updated_at = v_now,
         resolved_at = case when p_status in ('resolved','closed') then v_now else null end,
         retention_expires_at = v_expiry
   where report.id = p_report_id;

  update private.platform_problem_report_events as event
     set expires_at = v_expiry
   where event.report_id = v_report.id;

  insert into private.platform_problem_report_events (
    report_id, site_project_id, published_version_id, event_type, previous_status, new_status,
    actor_user_id, created_at, expires_at
  ) values (
    v_report.id, v_report.site_project_id, v_report.published_version_id,
    'status_changed', v_report.status, p_status, auth.uid(), v_now, v_expiry
  );

  return query select v_report.id, p_status, v_now;
end;
$function$
;
