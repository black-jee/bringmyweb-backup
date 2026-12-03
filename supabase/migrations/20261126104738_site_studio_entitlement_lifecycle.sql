-- HISTORICAL TESTING001 MIGRATION — DO NOT INSTALL UNCHANGED IN PRODUCTION.
-- Its expiry worker uses the pre-shared-lock implementation and its scheduling
-- block assumes pg_cron already exists. Production uses the reviewed corrected
-- worker proposal 20261204160000_serialized_expiry_and_unpublish_writer_protocol.sql
-- followed by the separate schedule proposal 20261204190000_schedule_site_publication_expiry.sql.

-- Site Studio entitlement lifecycle: private in-app reminders and timed auto-pause.
-- Applied only to the isolated Testing001 project during preview validation.
-- Does not reset trial timestamps, assign trials, or modify legacy_review rows.
-- Does not activate checkout or touch Razorpay payments.

alter table public.site_billing_accounts
  add column if not exists billing_plan_id text;

do $constraint$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'site_billing_accounts_plan_id_check'
       and conrelid = 'public.site_billing_accounts'::regclass
  ) then
    alter table public.site_billing_accounts
      add constraint site_billing_accounts_plan_id_check
      check (billing_plan_id is null or billing_plan_id in (
        'publish_1_month', 'publish_3_months', 'publish_6_months'
      ));
  end if;
end;
$constraint$;

create table if not exists private.site_entitlement_notifications (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.site_projects(id) on delete cascade,
  event_key text not null,
  entitlement_expires_at timestamptz,
  title text not null,
  message text not null,
  source text not null check (source in ('automatic', 'manual')),
  created_at timestamptz not null default statement_timestamp(),
  read_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  constraint site_entitlement_notification_event_key_check
    check (event_key in ('trial_6h', 'trial_3h', 'trial_expired',
                         'paid_6h', 'paid_3h', 'paid_expired',
                         'manual_expiry_reminder')
           and (event_key <> 'manual_expiry_reminder' or source = 'manual'))
);

create unique index if not exists site_entitlement_notification_auto_once
  on private.site_entitlement_notifications(project_id, entitlement_expires_at, event_key)
  where source = 'automatic';

create index if not exists site_entitlement_notification_owner_feed
  on private.site_entitlement_notifications(owner_user_id, created_at desc);

alter table private.site_entitlement_notifications enable row level security;
revoke all on table private.site_entitlement_notifications
  from public, anon, authenticated, service_role;

comment on table private.site_entitlement_notifications is
  'Private in-app website owner notifications. No email, SMS, WhatsApp or external delivery.';

create or replace function private.is_bhavishya_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and exists (
       select 1
         from public.profiles profile
        where profile.id = auth.uid()
          and profile.platform_role = 'owner'
     );
$function$;

revoke all on function private.is_bhavishya_platform_owner() from public, anon;
grant execute on function private.is_bhavishya_platform_owner() to authenticated, service_role;

create or replace function public.admin_list_site_entitlement_monitor(p_status text default 'all')
returns table (
  project_id uuid,
  owner_user_id uuid,
  owner_email text,
  site_name text,
  site_slug text,
  public_status text,
  billing_status text,
  billing_plan_id text,
  amount_minor integer,
  started_at timestamptz,
  expires_at timestamptz,
  last_payment_at timestamptz,
  needs_review boolean,
  notification_count bigint,
  last_notification_at timestamptz,
  last_notification_event text,
  server_now timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_now timestamptz := statement_timestamp();
begin
  if v_owner is null or not coalesce(private.is_bhavishya_platform_owner(), false) then
    raise exception 'platform_owner_required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in
    ('all', 'trialing', 'active', 'paid', 'expiring', 'paused', 'review_required') then
    raise exception 'invalid_monitor_filter' using errcode = '22023';
  end if;

  return query
  with inventory as (
    select
      project.id as project_id,
      project.owner_user_id,
      account.email::text as owner_email,
      project.name as site_name,
      project.slug as site_slug,
      case when publication.is_published then 'published'
           when billing.billing_status = 'paused' then 'paused'
           else 'draft' end as public_status,
      coalesce(billing.billing_status, 'review_required') as billing_status,
      billing.billing_plan_id,
      billing.amount_minor,
      coalesce(billing.first_published_at, billing.billing_period_start) as started_at,
      case
        when billing.billing_status = 'trialing' then billing.trial_ends_at
        when billing.billing_status = 'grace' then billing.grace_ends_at
        when billing.billing_status = 'paused' and billing.grace_ends_at is not null then billing.grace_ends_at
        when billing.billing_status = 'paused'
          and billing.billing_plan_id is null
          and billing.razorpay_subscription_id is null then billing.trial_ends_at
        when billing.billing_status in ('active', 'paused', 'cancelled', 'completed')
          then billing.billing_period_end
        else null
      end as expires_at,
      billing.last_payment_at,
      (
        billing.project_id is null
        or billing.billing_status = 'legacy_review'
        or (billing.billing_status = 'trialing'
            and (billing.first_published_at is null or billing.trial_ends_at is null
                 or billing.trial_ends_at <> billing.first_published_at + interval '24 hours'))
        or (billing.billing_status in ('active', 'cancelled', 'completed')
            and (billing.billing_period_end is null or billing.last_payment_at is null))
        or (billing.billing_status = 'grace'
            and (billing.grace_ends_at is null or billing.last_payment_at is null))
        or (billing.billing_status = 'paused'
            and (billing.grace_ends_at is null and billing.trial_ends_at is null
                 and billing.billing_period_end is null))
      ) as needs_review,
      coalesce(notice_history.notification_count, 0)::bigint as notification_count,
      notice_history.last_notification_at,
      notice_history.last_notification_event,
      v_now as server_now
    from public.site_projects project
    left join auth.users account on account.id = project.owner_user_id
    left join public.site_billing_accounts billing
      on billing.project_id = project.id and billing.owner_user_id = project.owner_user_id
    left join public.site_publications publication on publication.project_id = project.id
    left join lateral (
      select count(*)::bigint as notification_count,
             max(notice.created_at) as last_notification_at,
             (array_agg(notice.event_key order by notice.created_at desc))[1] as last_notification_event
        from private.site_entitlement_notifications notice
       where notice.project_id = project.id
    ) notice_history on true
  )
  select * from inventory i
  where p_status = 'all'
     or (p_status = 'trialing' and i.billing_status = 'trialing')
     or (p_status = 'active' and i.billing_status = 'active')
     or (p_status = 'paid' and (
        i.billing_status in ('active', 'grace', 'cancelled', 'completed')
        or (i.billing_status = 'paused' and (i.billing_plan_id is not null))
      ))
     or (p_status = 'paused' and (i.billing_status = 'paused' or i.public_status = 'paused'))
     or (p_status = 'review_required' and i.needs_review)
     or (p_status = 'expiring' and i.expires_at between v_now and v_now + interval '6 hours')
  order by i.expires_at nulls last, i.site_name;
end;
$function$;

revoke all on function public.admin_list_site_entitlement_monitor(text)
  from public, anon, service_role;
grant execute on function public.admin_list_site_entitlement_monitor(text) to authenticated;

create or replace function public.enqueue_site_entitlement_notifications(
  p_now timestamptz default statement_timestamp(),
  p_limit integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_inserted integer := 0;
begin
  if p_now is null or p_limit is null or p_limit not between 1 and 2000 then
    raise exception 'invalid_notification_batch' using errcode = '22023';
  end if;

  with eligible as (
    select billing.project_id, billing.owner_user_id,
      case
        when billing.billing_status = 'trialing' then billing.trial_ends_at
        when billing.billing_status = 'grace' then billing.grace_ends_at
        when billing.billing_status = 'paused' and billing.grace_ends_at is not null then billing.grace_ends_at
        when billing.billing_status = 'paused'
          and billing.billing_plan_id is null
          and billing.razorpay_subscription_id is null then billing.trial_ends_at
        else billing.billing_period_end
      end as expires_at,
      case
        when billing.billing_status = 'trialing'
          or (billing.billing_status = 'paused'
              and billing.billing_plan_id is null
              and billing.razorpay_subscription_id is null
              and billing.grace_ends_at is null) then 'trial'
        else 'paid'
      end as entitlement_type
    from public.site_billing_accounts billing
    where (
      (billing.billing_status = 'trialing'
       and billing.first_published_at is not null
       and billing.trial_ends_at = billing.first_published_at + interval '24 hours')
      or (billing.billing_status in ('active', 'cancelled', 'completed')
          and billing.last_payment_at is not null)
      or (billing.billing_status = 'grace'
          and billing.last_payment_at is not null)
      or (billing.billing_status = 'paused'
          and (billing.trial_ends_at is not null
               or billing.billing_period_end is not null
               or billing.grace_ends_at is not null))
    )
  ), milestones as (
    select e.project_id, e.owner_user_id, e.expires_at,
      case when e.entitlement_type = 'trial' then 'trial_6h' else 'paid_6h' end as event_key,
      'Website access expires in 6 hours'::text as title,
      'Your website access is due to expire in about 6 hours. Renew with a verified plan to keep it public.'::text as message
    from eligible e
    where e.expires_at > p_now + interval '3 hours'
      and e.expires_at <= p_now + interval '6 hours'
    union all
    select e.project_id, e.owner_user_id, e.expires_at,
      case when e.entitlement_type = 'trial' then 'trial_3h' else 'paid_3h' end,
      'Website access expires in 3 hours',
      'Your website access is due to expire in about 3 hours. Renew with a verified plan to keep it public.'
    from eligible e
    where e.expires_at > p_now
      and e.expires_at <= p_now + interval '3 hours'
    union all
    select e.project_id, e.owner_user_id, e.expires_at,
      case when e.entitlement_type = 'trial' then 'trial_expired' else 'paid_expired' end,
      'Website access period ended',
      'Your website access period has ended. Your website is paused; your saved content remains in your account.'
    from eligible e
    where e.expires_at <= p_now
    order by expires_at
    limit p_limit
  ), inserted as (
    insert into private.site_entitlement_notifications (
      owner_user_id, project_id, event_key, entitlement_expires_at,
      title, message, source
    )
    select owner_user_id, project_id, event_key, expires_at, title, message, 'automatic'
      from milestones
    on conflict (project_id, entitlement_expires_at, event_key)
      where source = 'automatic'
    do nothing
    returning id
  )
  select count(*)::integer into v_inserted from inserted;

  return v_inserted;
end;
$function$;

revoke all on function public.enqueue_site_entitlement_notifications(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.enqueue_site_entitlement_notifications(timestamptz, integer)
  to service_role;

create or replace function public.get_my_site_entitlement_notifications(p_limit integer default 30)
returns table (
  notification_id bigint,
  project_id uuid,
  title text,
  message text,
  event_key text,
  entitlement_expires_at timestamptz,
  created_at timestamptz,
  read_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null or p_limit is null or p_limit not between 1 and 100 then
    raise exception 'invalid_notification_request' using errcode = '22023';
  end if;
  return query
  select notice.id, notice.project_id, notice.title, notice.message,
         notice.event_key, notice.entitlement_expires_at, notice.created_at, notice.read_at
    from private.site_entitlement_notifications notice
   where notice.owner_user_id = v_owner
     and notice.read_at is null
   order by notice.created_at desc
   limit p_limit;
end;
$function$;

revoke all on function public.get_my_site_entitlement_notifications(integer)
  from public, anon, service_role;
grant execute on function public.get_my_site_entitlement_notifications(integer)
  to authenticated;

create or replace function public.mark_my_site_entitlement_notification_read(p_notification_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_rows integer := 0;
begin
  if v_owner is null or p_notification_id is null then
    raise exception 'notification_request_invalid' using errcode = '22023';
  end if;
  update private.site_entitlement_notifications notice
     set read_at = statement_timestamp()
   where notice.id = p_notification_id
     and notice.owner_user_id = v_owner
     and notice.read_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.mark_my_site_entitlement_notification_read(bigint)
  from public, anon, service_role;
grant execute on function public.mark_my_site_entitlement_notification_read(bigint)
  to authenticated;

create or replace function public.admin_send_site_expiry_reminder(p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_site_owner uuid;
  v_site_name text;
  v_expiry timestamptz;
begin
  if v_owner is null or not coalesce(private.is_bhavishya_platform_owner(), false) then
    raise exception 'platform_owner_required' using errcode = '42501';
  end if;
  if p_project_id is null then
    raise exception 'project_required' using errcode = '22023';
  end if;

  select project.owner_user_id, project.name,
    case
      when billing.billing_status = 'trialing' then billing.trial_ends_at
      when billing.billing_status = 'grace' then billing.grace_ends_at
      when billing.billing_status = 'paused' and billing.grace_ends_at is not null then billing.grace_ends_at
      when billing.billing_status = 'paused'
        and billing.billing_plan_id is null
        and billing.razorpay_subscription_id is null then billing.trial_ends_at
      else billing.billing_period_end
    end
    into v_site_owner, v_site_name, v_expiry
    from public.site_projects project
    left join public.site_billing_accounts billing
      on billing.project_id = project.id and billing.owner_user_id = project.owner_user_id
   where project.id = p_project_id;

  if not found or v_site_owner is null then
    return false;
  end if;

  insert into private.site_entitlement_notifications (
    owner_user_id, project_id, event_key, entitlement_expires_at,
    title, message, source, created_by
  ) values (
    v_site_owner, p_project_id, 'manual_expiry_reminder', v_expiry,
    case when v_expiry is not null and v_expiry <= statement_timestamp()
      then 'Website access has ended'
      when v_expiry is null then 'Please review your website access status'
      else 'Reminder about your website access' end,
    case when v_expiry is not null and v_expiry <= statement_timestamp()
      then 'Your website access period has ended. Your website may be paused; your saved content remains in your account.'
      when v_expiry is null then 'Bring My Web is reviewing this website access record. Please check your website dashboard for updates; no trial date has been assumed.'
      else 'A reminder from Bring My Web: please check your website plan and expiry time in your dashboard.' end,
    'manual', v_owner
  );
  return true;
end;
$function$;

revoke all on function public.admin_send_site_expiry_reminder(uuid)
  from public, anon, service_role;
grant execute on function public.admin_send_site_expiry_reminder(uuid)
  to authenticated;

create or replace function public.expire_site_publication_entitlements(
  p_now timestamptz default statement_timestamp(),
  p_limit integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_paused integer := 0;
begin
  if p_now is null or p_limit is null or p_limit not between 1 and 2000 then
    raise exception 'invalid_expiry_batch' using errcode = '22023';
  end if;

  with candidates as materialized (
    select billing.project_id
      from public.site_billing_accounts billing
     where (
       (billing.billing_status = 'trialing'
        and billing.first_published_at is not null
        and billing.trial_ends_at = billing.first_published_at + interval '24 hours'
        and billing.trial_ends_at <= p_now)
       or (billing.billing_status in ('active', 'cancelled', 'completed')
           and billing.last_payment_at is not null
           and billing.billing_period_end is not null
           and billing.billing_period_end <= p_now)
       or (billing.billing_status = 'grace'
           and billing.last_payment_at is not null
           and billing.grace_ends_at is not null
           and billing.grace_ends_at <= p_now)
       or (billing.billing_status = 'paused'
           and (
             (billing.grace_ends_at is not null and billing.grace_ends_at <= p_now)
             or (billing.billing_plan_id is null
                 and billing.razorpay_subscription_id is null
                 and billing.trial_ends_at is not null
                 and billing.trial_ends_at <= p_now)
             or ((billing.billing_plan_id is not null or billing.razorpay_subscription_id is not null)
                 and billing.billing_period_end is not null
                 and billing.billing_period_end <= p_now)
           ))
     )
     order by coalesce(billing.grace_ends_at, billing.trial_ends_at, billing.billing_period_end)
     limit p_limit
     for update skip locked
  ), paused as (
    update public.site_billing_accounts billing
       set billing_status = 'paused',
           updated_at = p_now
      from candidates
     where billing.project_id = candidates.project_id
    returning billing.project_id
  ), unpublished as (
    update public.site_publications publication
       set is_published = false,
           updated_at = p_now
      from paused
     where publication.project_id = paused.project_id
       and publication.is_published = true
    returning publication.project_id
  ), drafted as (
    update public.site_projects project
       set status = 'draft',
           updated_at = p_now
      from paused
     where project.id = paused.project_id
       and project.status <> 'draft'
    returning project.id
  )
  select count(*)::integer into v_paused from paused;

  return v_paused;
end;
$function$;

revoke all on function public.expire_site_publication_entitlements(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.expire_site_publication_entitlements(timestamptz, integer)
  to service_role;

-- Supabase Cron runs inside Postgres. Both jobs are idempotent and safe to retry.
do $schedule$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job
     where jobname in ('site-entitlement-notifications', 'site-entitlement-expiry')
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'site-entitlement-notifications',
    '* * * * *',
    'select public.enqueue_site_entitlement_notifications();'
  );
  perform cron.schedule(
    'site-entitlement-expiry',
    '* * * * *',
    'select public.expire_site_publication_entitlements();'
  );
end;
$schedule$;

comment on function public.expire_site_publication_entitlements(timestamptz, integer) is
  'Pauses only verified expired trial/paid entitlements, unpublishes the public site, and preserves all site content and submissions. Legacy-review records are never modified.';
