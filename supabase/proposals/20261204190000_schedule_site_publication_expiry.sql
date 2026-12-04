-- PROPOSAL ONLY — install after the corrected expiry worker has been
-- independently replayed and installed. Requires managed pg_cron already enabled.
-- This schedules only expiry; notification scheduling is a separate release gate.

begin;

do $schedule$
declare
  v_job_id bigint;
begin
  if to_regclass('cron.job') is null then
    raise exception 'pg_cron_not_installed' using errcode = '55000';
  end if;
  if to_regprocedure('public.expire_site_publication_entitlements(timestamptz,integer)') is null then
    raise exception 'corrected_site_expiry_worker_missing' using errcode = '55000';
  end if;

  if coalesce(
    pg_catalog.obj_description(
      to_regprocedure('public.expire_site_publication_entitlements(timestamptz,integer)'),
      'pg_proc'
    ),
    ''
  ) not like '%site-studio-expiry-lock-protocol-v1%' then
    raise exception 'corrected_site_expiry_worker_version_required' using errcode = '55000';
  end if;

  for v_job_id in
    select job.jobid
      from cron.job job
     where job.jobname = 'site-entitlement-expiry'
       and job.database = current_database()
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'site-entitlement-expiry',
    '* * * * *',
    'select public.expire_site_publication_entitlements();'
  );
end;
$schedule$;

commit;
