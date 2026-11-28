-- PROPOSAL ONLY — do not apply to Testing001 or Production without separate approval.
-- Website subscription monitor, automatic in-app reminders and admin manual reminder.
-- Depends on the Site Studio billing foundation, one-time-order proposal (billing_plan_id),
-- and public entitlement/expiry proposal.
-- Notifications are website/in-app only. No email, SMS, WhatsApp or external message is sent.
--
-- Existing trial timestamps are read-only here. This proposal never resets, extends,
-- backfills or rewrites first_published_at / trial_ends_at. Incomplete legacy records
-- are surfaced as needs_review and must be reconciled by an administrator.

create table private.site_entitlement_notifications (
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
                         'paid_6h', 'paid_3h', 'paid_expired')
           or source = 'manual')
);

create unique index site_entitlement_notification_auto_once
  on private.site_entitlement_notifications(project_id, entitlement_expires_at, event_key)
  where source = 'automatic';

create index site_entitlement_notification_owner_feed
  on private.site_entitlement_notifications(owner_user_id, created_at desc);

alter table private.site_entitlement_notifications enable row level security;
revoke all on table private.site_entitlement_notifications
  from public, anon, authenticated, service_role;

comment on table private.site_entitlement_notifications is
  'Private in-app website owner notifications. No email or external delivery channel is used.';

create or replace function private.is_bhavishya_platform_owner()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select auth.uid() is not null
     and exists (
       select 1 from public.profiles profile
        where profile.id = auth.uid()
          and profile.platform_role = 'owner'
     );
$function$;

revoke all on function private.is_bhavishya_platform_owner() from public, anon, authenticated;
grant execute on function private.is_bhavishya_platform_owner() to authenticated, service_role;

-- Platform-owner-only inventory. Rows without billing data and all legacy_review
-- rows remain visible with needs_review=true; the function does not mutate them.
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
  if v_owner is null or not coalesce((select private.is_bhavishya_platform_owner()), false) then
    raise exception 'platform_owner_required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in
    ('all', 'trialing', 'active', 'paid', 'expiring', 'paused', 'review_required') then
    raise exception 'invalid_monitor_filter' using errcode = '22023';
  end if;

  return query
  select
    project.id,
    project.owner_user_id,
    account.email::text,
    project.name,
    project.slug,
    case when publication.is_published then 'published'
         when billing.billing_status = 'paused' then 'paused'
         else 'draft' end,
    coalesce(billing.billing_status, 'review_required'),
    billing.billing_plan_id,
    billing.amount_minor,
    coalesce(billing.first_published_at, billing.billing_period_start),
    case
      when billing.billing_status = 'trialing' then billing.trial_ends_at
      when billing.billing_status = 'grace' then billing.grace_ends_at
      when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
      when billing.billing_status in ('active', 'paused', 'cancelled', 'completed') then billing.billing_period_end
      else null
    end,
    billing.last_payment_at,
    (
      billing.project_id is null
      or billing.billing_status = 'legacy_review'
      or (billing.billing_status = 'trialing'
          and (billing.first_published_at is null or billing.trial_ends_at is null
               or billing.trial_ends_at <> billing.first_published_at + interval '24 hours'))
      or (billing.billing_status = 'active'
          and (billing.billing_period_end is null or billing.last_payment_at is null))
      or (billing.billing_status = 'grace' and billing.grace_ends_at is null)
      or (billing.billing_status = 'paused'
          and ((billing.billing_plan_id is null and billing.trial_ends_at is null)
            or (billing.billing_plan_id is not null and billing.billing_period_end is null)))
    ),
    coalesce(notice_history.notification_count, 0),
    notice_history.last_notification_at,
    notice_history.last_notification_event,
    v_now
  from public.site_projects project
  left join auth.users account on account.id = project.owner_user_id
  left join public.site_billing_accounts billing
    on billing.project_id = project.id and billing.owner_user_id = project.owner_user_id
  left join public.site_publications publication
    on publication.project_id = project.id
  left join lateral (
    select count(*)::bigint as notification_count,
           max(notice.created_at) as last_notification_at,
           (array_agg(notice.event_key order by notice.created_at desc))[1] as last_notification_event
      from private.site_entitlement_notifications notice
     where notice.project_id = project.id
  ) notice_history on true
  where (
    p_status = 'all'
    or (p_status = 'review_required' and (
      billing.project_id is null or billing.billing_status = 'legacy_review'
      or (billing.billing_status = 'trialing'
          and (billing.first_published_at is null or billing.trial_ends_at is null
               or billing.trial_ends_at <> billing.first_published_at + interval '24 hours'))
      or (billing.billing_status = 'active'
          and (billing.billing_period_end is null or billing.last_payment_at is null))
    ))
    or (p_status = 'paid' and (
      billing.billing_status in ('active', 'grace')
      or (billing.billing_status = 'paused' and billing.billing_plan_id is not null)
    ))
    or (p_status = 'expiring' and billing.billing_status in ('trialing','active','grace','paused')
        and (case when billing.billing_status = 'trialing' then billing.trial_ends_at
                  when billing.billing_status = 'grace' then billing.grace_ends_at
                  when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
                  else billing.billing_period_end end)
            between v_now and v_now + interval '6 hours')
    or (p_status = 'paid' and (
      billing.billing_status in ('active', 'grace')
      or (billing.billing_status = 'paused' and billing.billing_plan_id is not null)
    ))
    or billing.billing_status = p_status
  )
  order by
    case when billing.billing_status = 'trialing' then billing.trial_ends_at
         when billing.billing_status = 'grace' then billing.grace_ends_at
         when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
         else billing.billing_period_end end nulls last,
    project.created_at desc;
end;
$function$;

revoke all on function public.admin_list_site_entitlement_monitor(text)
  from public, anon, service_role;
grant execute on function public.admin_list_site_entitlement_monitor(text)
  to authenticated;

-- The scheduler calls this every minute. Each site/expiry/milestone is inserted
-- once even if the job overlaps or is retried. The owner sees the notice in-app.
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

  with expiring as (
    select billing.project_id, billing.owner_user_id,
           billing.billing_status, billing.trial_ends_at,
           billing.billing_period_end, billing.billing_plan_id,
           case when billing.billing_status = 'trialing' then billing.trial_ends_at
                when billing.billing_status = 'grace' then billing.grace_ends_at
                when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
                else billing.billing_period_end end as expires_at
      from public.site_billing_accounts billing
     where billing.billing_status in ('trialing', 'active', 'grace', 'paused')
       and (case
              when billing.billing_status = 'trialing' then billing.trial_ends_at
              when billing.billing_status = 'grace' then billing.grace_ends_at
              when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
              else billing.billing_period_end
            end) is not null
       and (case
              when billing.billing_status = 'trialing' then billing.trial_ends_at
              when billing.billing_status = 'grace' then billing.grace_ends_at
              when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
              else billing.billing_period_end
            end) <= p_now + interval '6 hours'
     order by case when billing.billing_status = 'trialing' then billing.trial_ends_at
                    when billing.billing_status = 'grace' then billing.grace_ends_at
                    when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
                    else billing.billing_period_end end
     limit p_limit
  ), due_events as (
    select project_id, owner_user_id, expires_at,
           case
             when expires_at <= p_now then
               case when billing_status = 'trialing' or (billing_status = 'paused' and billing_plan_id is null) then 'trial_expired' else 'paid_expired' end
             when expires_at <= p_now + interval '3 hours' then
               case when billing_status = 'trialing' or (billing_status = 'paused' and billing_plan_id is null) then 'trial_3h' else 'paid_3h' end
             else
               case when billing_status = 'trialing' or (billing_status = 'paused' and billing_plan_id is null) then 'trial_6h' else 'paid_6h' end
           end as event_key,
           case
             when expires_at <= p_now then 'Website access period ended'
             when expires_at <= p_now + interval '3 hours' then 'Website access expires in 3 hours'
             else 'Website access expires in 6 hours'
           end as title,
           case
             when expires_at <= p_now then 'Your website access period has ended. Your website is paused; your saved content remains in your account.'
             when expires_at <= p_now + interval '3 hours' then 'Your website access is due to expire in about 3 hours. Renew with a verified plan to keep it public.'
             else 'Your website access is due to expire in about 6 hours. Renew with a verified plan to keep it public.'
           end as message
      from expiring
  ), inserted as (
    insert into private.site_entitlement_notifications (
      owner_user_id, project_id, event_key, entitlement_expires_at,
      title, message, source
    )
    select owner_user_id, project_id, event_key, expires_at, title, message, 'automatic'
      from due_events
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

-- Authenticated site owner can read only their own in-app notices.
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
  v_status text;
begin
  if v_owner is null or not coalesce((select private.is_bhavishya_platform_owner()), false) then
    raise exception 'platform_owner_required' using errcode = '42501';
  end if;
  if p_project_id is null then
    raise exception 'project_required' using errcode = '22023';
  end if;

  select project.owner_user_id, project.name, billing.billing_status,
         case when billing.billing_status = 'trialing' then billing.trial_ends_at
              when billing.billing_status = 'grace' then billing.grace_ends_at
              when billing.billing_status = 'paused' and billing.billing_plan_id is null then billing.trial_ends_at
              else billing.billing_period_end end
    into v_site_owner, v_site_name, v_status, v_expiry
    from public.site_projects project
    left join public.site_billing_accounts billing
      on billing.project_id = project.id
     and billing.owner_user_id = project.owner_user_id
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

-- The existing entitlement expiry worker must be scheduled independently of
-- browser sessions. This proposal intentionally does not enable public enforcement.
-- After the dependency proposal has been reviewed and approved, schedule:
--   select cron.schedule('site-entitlement-monitor', '* * * * *',
--     $$select public.enqueue_site_entitlement_notifications();$$);
--   select cron.schedule('site-entitlement-expiry', '* * * * *',
--     $$select public.expire_site_publication_entitlements();$$);
-- These schedules are deliberately NOT created by this proposal.
