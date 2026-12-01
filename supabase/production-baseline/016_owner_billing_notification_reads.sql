-- Production baseline draft 016: owner billing status and in-app notification reads.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Adapted from trusted Testing001 owner-read functions.
-- No notification producer, cron job, checkout, or payment activation is included.
-- Notifications remain dormant until a separately reviewed service-side producer exists.

begin;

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
alter table private.site_entitlement_notifications force row level security;
revoke all on table private.site_entitlement_notifications
  from public, anon, authenticated, service_role;

alter table private.site_entitlement_notifications
  add constraint site_entitlement_notifications_project_owner_fk
  foreign key (project_id, owner_user_id)
  references public.site_projects(id, owner_user_id) on delete cascade;

grant usage on schema private to authenticated;

comment on table private.site_entitlement_notifications is
  'Private in-app website owner notifications. No email, SMS, WhatsApp or external delivery.';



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



create or replace function public.get_my_site_billing_statuses()
returns table (
  project_id uuid,
  billing_status text,
  first_published_at timestamptz,
  trial_ends_at timestamptz,
  amount_minor integer,
  currency text,
  pricing_version text,
  tax_treatment text,
  razorpay_subscription_status text,
  billing_period_end timestamptz,
  grace_ends_at timestamptz,
  cancel_at_period_end boolean,
  cancellation_requested_at timestamptz,
  cancelled_at timestamptz,
  last_payment_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  select
    b.project_id,
    b.billing_status,
    b.first_published_at,
    b.trial_ends_at,
    b.amount_minor,
    b.currency,
    b.pricing_version,
    b.tax_treatment,
    b.razorpay_subscription_status,
    b.billing_period_end,
    b.grace_ends_at,
    b.cancel_at_period_end,
    b.cancellation_requested_at,
    b.cancelled_at,
    b.last_payment_at
  from public.site_billing_accounts b
  where b.owner_user_id = (select auth.uid())
  order by b.created_at desc
$$;

revoke all on function public.get_my_site_billing_statuses() from public, anon;
grant execute on function public.get_my_site_billing_statuses() to authenticated;


comment on function public.get_my_site_billing_statuses() is
  'Owner-scoped read-only billing status. Does not create orders or alter entitlement.';
comment on table private.site_entitlement_notifications is
  'Private in-app owner notification feed. Read-only browser RPCs; no outbound delivery or automatic producer in this baseline.';

commit;
