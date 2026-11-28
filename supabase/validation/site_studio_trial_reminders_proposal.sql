-- PROPOSAL ONLY — do not apply to Testing001 or Production.
-- In-app trial reminders with a server-time clock and one delivery per milestone.
-- Depends on site_studio_billing_trial_foundation.sql and the existing
-- private.is_active_account_for_write() helper.
--
-- This creates in-app dashboard reminders only. It sends no email, SMS or WhatsApp.

create table private.site_trial_reminder_deliveries (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.site_billing_accounts(project_id) on delete cascade,
  entitlement_expires_at timestamptz not null,
  threshold_minutes integer not null
    check (threshold_minutes in (720, 180, 60)),
  created_at timestamptz not null default statement_timestamp(),
  dismissed_at timestamptz,
  constraint site_trial_reminder_delivery_once
    unique (project_id, entitlement_expires_at, threshold_minutes)
);

create index site_trial_reminder_owner_created_idx
  on private.site_trial_reminder_deliveries(owner_user_id, created_at desc);

alter table private.site_trial_reminder_deliveries enable row level security;
revoke all on table private.site_trial_reminder_deliveries
  from public, anon, authenticated, service_role;

comment on table private.site_trial_reminder_deliveries is
  'Private, deduplicated in-app trial reminders. Each site/expiry/milestone is delivered once.';

create or replace function public.get_my_site_trial_reminders()
returns table (
  reminder_id bigint,
  project_id uuid,
  site_name text,
  expires_at timestamptz,
  threshold_minutes integer,
  remaining_seconds integer,
  created_at timestamptz,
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
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  -- Record only the most relevant current milestone for each active trial.
  -- If a user misses an earlier window, do not later show a stale "12 hours"
  -- notification when only 2 hours remain.
  insert into private.site_trial_reminder_deliveries (
    owner_user_id, project_id, entitlement_expires_at, threshold_minutes
  )
  select
    billing.owner_user_id,
    billing.project_id,
    billing.trial_ends_at,
    case
      when billing.trial_ends_at <= v_now + interval '1 hour' then 60
      when billing.trial_ends_at <= v_now + interval '3 hours' then 180
      else 720
    end
  from public.site_billing_accounts billing
  where billing.owner_user_id = v_owner
    and billing.billing_status = 'trialing'
    and billing.trial_ends_at > v_now
    and billing.trial_ends_at <= v_now + interval '12 hours'
  on conflict on constraint site_trial_reminder_delivery_once do nothing;

  return query
  select
    reminder.id,
    reminder.project_id,
    project.name,
    reminder.entitlement_expires_at,
    reminder.threshold_minutes,
    greatest(1, ceil(extract(epoch from (reminder.entitlement_expires_at - v_now)))::integer),
    reminder.created_at,
    v_now
  from private.site_trial_reminder_deliveries reminder
  join public.site_billing_accounts billing
    on billing.project_id = reminder.project_id
   and billing.owner_user_id = reminder.owner_user_id
   and billing.billing_status = 'trialing'
   and billing.trial_ends_at = reminder.entitlement_expires_at
  join public.site_projects project
    on project.id = reminder.project_id
   and project.owner_user_id = v_owner
  where reminder.owner_user_id = v_owner
    and reminder.dismissed_at is null
    and reminder.entitlement_expires_at > v_now
    and reminder.threshold_minutes = case
      when reminder.entitlement_expires_at <= v_now + interval '1 hour' then 60
      when reminder.entitlement_expires_at <= v_now + interval '3 hours' then 180
      when reminder.entitlement_expires_at <= v_now + interval '12 hours' then 720
      else null
    end
  order by reminder.entitlement_expires_at, reminder.project_id;
end;
$function$;

revoke all on function public.get_my_site_trial_reminders()
  from public, anon, service_role;
grant execute on function public.get_my_site_trial_reminders()
  to authenticated;

create or replace function public.dismiss_my_site_trial_reminder(p_reminder_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_updated integer := 0;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_reminder_id is null then
    raise exception 'reminder_id_required' using errcode = '22023';
  end if;
  update private.site_trial_reminder_deliveries reminder
     set dismissed_at = statement_timestamp()
   where reminder.id = p_reminder_id
     and reminder.owner_user_id = v_owner
     and reminder.dismissed_at is null;
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$function$;

revoke all on function public.dismiss_my_site_trial_reminder(bigint)
  from public, anon, service_role;
grant execute on function public.dismiss_my_site_trial_reminder(bigint)
  to authenticated;
