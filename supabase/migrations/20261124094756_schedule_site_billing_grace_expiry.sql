-- Testing001 only: schedule the existing fail-closed grace-expiry transition.
-- The RPC only changes expired billing_status='grace' rows to 'paused';
-- it does not unpublish sites or modify publication/content records.

create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

do $$
declare
  existing_job_id bigint;
begin
  select jobid
    into existing_job_id
    from cron.job
   where jobname = 'dimw-expire-site-billing-grace-periods';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'dimw-expire-site-billing-grace-periods',
    '*/5 * * * *',
    'select public.expire_site_billing_grace_periods();'
  );
end
$$;
