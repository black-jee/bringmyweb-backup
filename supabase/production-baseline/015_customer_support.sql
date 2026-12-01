-- Production baseline draft 015: authenticated customer support tickets.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Adapted from 20261125171000_site_customer_support.sql.
-- Customer submission/list APIs only; platform-owner AAL2 moderation is a separate module.
-- The feature switch is intentionally OFF by default.

begin;

-- Authenticated customer Help & Feedback tickets and password-only BHAVISHYA inbox.
-- Authenticated customer Help & Feedback tickets and password-only BHAVISHYA inbox.
-- Separate from anonymous visitor website-problem reports.
-- No email, WhatsApp, payment, or external notification delivery is performed.

create table private.site_customer_support_tickets (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid null references public.site_projects(id) on delete set null,
  project_name_snapshot text null,
  project_slug_snapshot text null,
  category text not null check (category in (
    'technical_issue', 'billing_question', 'feature_request', 'general_feedback', 'other'
  )),
  subject text not null check (char_length(subject) between 3 and 120),
  message text not null check (char_length(message) between 5 and 4000),
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  resolved_at timestamptz,
  constraint site_customer_support_resolved_state_check
    check ((status in ('resolved', 'closed')) = (resolved_at is not null))
);

create index site_customer_support_owner_idx
  on private.site_customer_support_tickets(owner_user_id, created_at desc, id desc);
create index site_customer_support_inbox_idx
  on private.site_customer_support_tickets(status, created_at desc, id desc);
create index site_customer_support_project_idx
  on private.site_customer_support_tickets(project_id, created_at desc)
  where project_id is not null;

create table private.site_customer_support_ticket_events (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references private.site_customer_support_tickets(id) on delete cascade,
  actor_user_id uuid null references auth.users(id) on delete set null,
  event_type text not null check (event_type = 'status_changed'),
  previous_status text not null check (previous_status in ('new', 'in_progress', 'resolved', 'closed')),
  new_status text not null check (new_status in ('new', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default statement_timestamp()
);
create index site_customer_support_events_ticket_idx
  on private.site_customer_support_ticket_events(ticket_id, created_at desc);

create table private.site_customer_support_internal_notes (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references private.site_customer_support_tickets(id) on delete cascade,
  author_user_id uuid null references auth.users(id) on delete set null,
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default statement_timestamp()
);
create index site_customer_support_notes_ticket_idx
  on private.site_customer_support_internal_notes(ticket_id, created_at desc);

-- Fixed-hour atomic rate limit: at most five new tickets per customer per hour.
create table private.site_customer_support_rate_limits (
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count between 1 and 5),
  primary key(owner_user_id, window_started_at)
);

-- Database-side feature switch: the proposal remains inert even if applied.
create table private.site_customer_support_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  updated_at timestamptz not null default statement_timestamp()
);
insert into private.site_customer_support_settings(singleton, enabled) values (true, false);

grant usage on schema private to authenticated;
alter table private.site_customer_support_tickets enable row level security;
alter table private.site_customer_support_tickets force row level security;
alter table private.site_customer_support_ticket_events enable row level security;
alter table private.site_customer_support_ticket_events force row level security;
alter table private.site_customer_support_internal_notes enable row level security;
alter table private.site_customer_support_internal_notes force row level security;
alter table private.site_customer_support_rate_limits enable row level security;
alter table private.site_customer_support_rate_limits force row level security;
alter table private.site_customer_support_settings enable row level security;
alter table private.site_customer_support_settings force row level security;

create policy site_customer_support_tickets_deny_direct_access
  on private.site_customer_support_tickets for all to public
  using (false) with check (false);
create policy site_customer_support_events_deny_direct_access
  on private.site_customer_support_ticket_events for all to public
  using (false) with check (false);
create policy site_customer_support_notes_deny_direct_access
  on private.site_customer_support_internal_notes for all to public
  using (false) with check (false);
create policy site_customer_support_rate_limits_deny_direct_access
  on private.site_customer_support_rate_limits for all to public
  using (false) with check (false);
create policy site_customer_support_settings_deny_direct_access
  on private.site_customer_support_settings for all to public
  using (false) with check (false);

revoke all on table private.site_customer_support_tickets,
  private.site_customer_support_ticket_events,
  private.site_customer_support_internal_notes,
  private.site_customer_support_rate_limits,
  private.site_customer_support_settings
  from public, anon, authenticated, service_role;



create or replace function private.require_site_customer_support_enabled()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1 from private.site_customer_support_settings settings
     where settings.singleton is true and settings.enabled is true
  ) then
    raise exception 'support_feature_disabled' using errcode = '55000';
  end if;
end;
$function$;
revoke all on function private.require_site_customer_support_enabled()
  from public, anon, authenticated, service_role;



create or replace function private.create_my_site_customer_support_ticket(
  p_project_id uuid,
  p_category text,
  p_subject text,
  p_message text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_now timestamptz := statement_timestamp();
  v_window timestamptz;
  v_count integer;
  v_project_name text;
  v_project_slug text;
  v_ticket_id uuid;
  v_category text := btrim(coalesce(p_category, ''));
  v_subject text := btrim(coalesce(p_subject, ''));
  v_message text := btrim(coalesce(p_message, ''));
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  perform private.require_site_customer_support_enabled();
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;
  if v_category not in ('technical_issue', 'billing_question', 'feature_request', 'general_feedback', 'other')
     or char_length(v_subject) not between 3 and 120
     or char_length(v_message) not between 5 and 4000 then
    raise exception 'support_ticket_invalid' using errcode = '22023';
  end if;

  if p_project_id is not null then
    select project.name, project.slug
      into v_project_name, v_project_slug
      from public.site_projects project
     where project.id = p_project_id
       and project.owner_user_id = v_owner;
    if not found then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  end if;

  v_window := date_trunc('hour', v_now);
  insert into private.site_customer_support_rate_limits as limits (
    owner_user_id, window_started_at, request_count
  ) values (v_owner, v_window, 1)
  on conflict (owner_user_id, window_started_at)
  do update set request_count = limits.request_count + 1
  where limits.request_count < 5
  returning request_count into v_count;
  if v_count is null then
    raise exception 'support_ticket_rate_limited' using errcode = 'P0001';
  end if;

  insert into private.site_customer_support_tickets (
    owner_user_id, project_id, project_name_snapshot, project_slug_snapshot,
    category, subject, message, created_at, updated_at
  ) values (
    v_owner, p_project_id, v_project_name, v_project_slug,
    v_category, v_subject, v_message, v_now, v_now
  ) returning id into v_ticket_id;

  return v_ticket_id;
end;
$function$;
revoke all on function private.create_my_site_customer_support_ticket(uuid,text,text,text)
  from public, anon, authenticated, service_role;
grant execute on function private.create_my_site_customer_support_ticket(uuid,text,text,text)
  to authenticated;



create or replace function private.list_my_site_customer_support_tickets(p_limit integer default 20)
returns table(
  ticket_id uuid,
  project_name text,
  subject text,
  category text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  perform private.require_site_customer_support_enabled();
  if not coalesce((select private.is_active_account()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception 'support_ticket_invalid_limit' using errcode = '22023';
  end if;
  return query
    select ticket.id, ticket.project_name_snapshot, ticket.subject,
           ticket.category, ticket.status, ticket.created_at, ticket.updated_at
      from private.site_customer_support_tickets ticket
     where ticket.owner_user_id = v_owner
     order by ticket.created_at desc, ticket.id desc
     limit p_limit;
end;
$function$;
revoke all on function private.list_my_site_customer_support_tickets(integer)
  from public, anon, authenticated, service_role;
grant execute on function private.list_my_site_customer_support_tickets(integer)
  to authenticated;



create or replace function public.create_my_support_ticket(
  p_project_id uuid,
  p_category text,
  p_subject text,
  p_message text
)
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $function$
  select private.create_my_site_customer_support_ticket(p_project_id, p_category, p_subject, p_message)
$function$;
revoke all on function public.create_my_support_ticket(uuid,text,text,text) from public, anon;
grant execute on function public.create_my_support_ticket(uuid,text,text,text) to authenticated;



create or replace function public.list_my_support_tickets(p_limit integer default 20)
returns table(ticket_id uuid, project_name text, subject text, category text, status text, created_at timestamptz, updated_at timestamptz)
language sql
volatile
security invoker
set search_path = ''
as $function$
  select * from private.list_my_site_customer_support_tickets(p_limit)
$function$;
revoke all on function public.list_my_support_tickets(integer) from public, anon;
grant execute on function public.list_my_support_tickets(integer) to authenticated;



comment on table private.site_customer_support_tickets is
  'Private authenticated customer Help & Feedback submissions. Customer access is only through owner-bound RPCs.';
comment on table private.site_customer_support_internal_notes is
  'Private support operator notes. No browser role has direct access; platform-owner AAL2 RPCs are not included in this module.';

commit;
