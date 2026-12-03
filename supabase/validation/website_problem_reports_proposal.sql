-- WEBSITE PROBLEM REPORTS — PROPOSED DATABASE CHANGE
-- SOURCE-ONLY REVIEW ARTIFACT. NOT A SUPABASE MIGRATION.
-- Generate the canonical migration with: supabase migration new website_problem_reports
-- Then copy this reviewed SQL into the generated migration. Do not apply without explicit Testing001 approval.

create table private.platform_problem_reports (
  id uuid primary key default gen_random_uuid(),
  site_project_id uuid not null references public.site_projects(id) on delete cascade,
  published_version_id uuid not null references public.site_versions(id) on delete cascade,
  site_slug_snapshot text not null check (char_length(site_slug_snapshot) between 3 and 80),
  category text not null check (category in (
    'site_unavailable',
    'broken_link_or_button',
    'display_or_layout',
    'form_or_enquiry',
    'other'
  )),
  page_path text not null check (
    char_length(page_path) between 1 and 512
    and left(page_path, 1) = '/'
    and left(page_path, 2) <> '//'
    and position('?' in page_path) = 0
    and position('#' in page_path) = 0
    and position(chr(92) in page_path) = 0
    and page_path !~ '[[:cntrl:]]'
  ),
  description text not null check (char_length(description) between 1 and 1000),
  contact_email text null check (
    contact_email is null
    or (
      char_length(contact_email) between 3 and 254
      and contact_email = lower(btrim(contact_email))
      and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    )
  ),
  status text not null default 'new' check (status in ('new','reviewing','resolved','closed')),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  resolved_at timestamptz null,
  retention_expires_at timestamptz not null default (clock_timestamp() + interval '180 days'),
  constraint platform_problem_reports_resolved_state_check
    check ((status in ('resolved','closed')) = (resolved_at is not null))
);

create index platform_problem_reports_inbox_idx
  on private.platform_problem_reports (created_at desc, id desc);
create index platform_problem_reports_retention_idx
  on private.platform_problem_reports (retention_expires_at);
create index platform_problem_reports_project_idx
  on private.platform_problem_reports (site_project_id, created_at desc);
create index platform_problem_reports_version_idx
  on private.platform_problem_reports (published_version_id);

create table private.platform_problem_report_events (
  id bigint generated always as identity primary key,
  report_id uuid not null,
  site_project_id uuid not null references public.site_projects(id) on delete cascade,
  published_version_id uuid not null references public.site_versions(id) on delete cascade,
  event_type text not null check (event_type in ('status_changed','manual_deleted')),
  previous_status text null check (previous_status is null or previous_status in ('new','reviewing','resolved','closed')),
  new_status text null check (new_status is null or new_status in ('new','reviewing','resolved','closed')),
  actor_user_id uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  constraint platform_problem_report_events_shape_check check (
    (event_type = 'status_changed' and previous_status is not null and new_status is not null)
    or (event_type = 'manual_deleted' and previous_status is not null and new_status is null)
  )
);
create index platform_problem_report_events_expiry_idx
  on private.platform_problem_report_events (expires_at);
create index platform_problem_report_events_report_idx
  on private.platform_problem_report_events (report_id, created_at desc);
create index platform_problem_report_events_project_idx
  on private.platform_problem_report_events (site_project_id);
create index platform_problem_report_events_version_idx
  on private.platform_problem_report_events (published_version_id);

-- Visitor identifiers are short-lived keyed HMACs only. No raw IP or permanent IP hash is stored.
create table private.platform_problem_report_rate_limits (
  scope text not null check (scope in ('site','visitor','global')),
  bucket_key text not null,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count between 1 and 200),
  site_project_id uuid null references public.site_projects(id) on delete cascade,
  expires_at timestamptz not null,
  primary key (scope, bucket_key, window_started_at),
  constraint platform_problem_report_rate_scope_key_check check (
    (scope = 'site' and site_project_id is not null and bucket_key = site_project_id::text)
    or (scope = 'visitor' and site_project_id is null and bucket_key ~ '^[a-f0-9]{64}$')
    or (scope = 'global' and site_project_id is null and bucket_key = 'all')
  )
);
create index platform_problem_report_rate_expiry_idx
  on private.platform_problem_report_rate_limits (expires_at);
create index platform_problem_report_rate_project_idx
  on private.platform_problem_report_rate_limits (site_project_id)
  where site_project_id is not null;

grant usage on schema private to authenticated, service_role;

alter table private.platform_problem_reports enable row level security;
alter table private.platform_problem_report_events enable row level security;
alter table private.platform_problem_report_rate_limits enable row level security;

-- Explicit deny policies keep the private tables closed even if a future grant is added by mistake.
create policy platform_problem_reports_deny_direct_access
  on private.platform_problem_reports for all to public
  using (false) with check (false);
create policy platform_problem_report_events_deny_direct_access
  on private.platform_problem_report_events for all to public
  using (false) with check (false);
create policy platform_problem_report_rate_limits_deny_direct_access
  on private.platform_problem_report_rate_limits for all to public
  using (false) with check (false);

revoke all on private.platform_problem_reports from public, anon, authenticated, service_role;
revoke all on private.platform_problem_report_events from public, anon, authenticated, service_role;
revoke all on private.platform_problem_report_rate_limits from public, anon, authenticated, service_role;

-- This private guard deliberately evaluates the caller's own JWT. Never invoke it through a
-- service-role session and assume that auth.uid() represents the browser owner.
-- The legacy helper name is retained for compatibility; the approved owner model is password-only,
-- with authorization based on the trusted platform-owner role and active-account state.
create or replace function private.require_platform_problem_report_owner()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or not coalesce((select private.is_platform_owner_aal2()), false)
     or not coalesce((select private.is_active_account()), false) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
end;
$function$;
revoke all on function private.require_platform_problem_report_owner() from public, anon, authenticated, service_role;

create or replace function private.consume_platform_problem_report_limits(
  p_project_id uuid,
  p_visitor_key text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := clock_timestamp();
  v_window timestamptz;
  v_expiry timestamptz;
  v_count integer;
begin
  v_window := to_timestamp(floor(extract(epoch from v_now) / 900) * 900);
  v_expiry := v_window + interval '30 minutes';
  if p_project_id is null or p_visitor_key is null or p_visitor_key !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  -- Keep all three counters in one subtransaction. If any scope is exhausted,
  -- raising inside this block rolls back earlier counter increments as well.
  begin
    insert into private.platform_problem_report_rate_limits as limits
      (scope, bucket_key, window_started_at, request_count, site_project_id, expires_at)
    values ('site', p_project_id::text, v_window, 1, p_project_id, v_expiry)
    on conflict (scope, bucket_key, window_started_at)
    do update set request_count = limits.request_count + 1, expires_at = excluded.expires_at
    where limits.request_count < 5
    returning request_count into v_count;
    if v_count is null then
      raise exception 'report_rate_limited' using errcode = 'P0001';
    end if;

    insert into private.platform_problem_report_rate_limits as limits
      (scope, bucket_key, window_started_at, request_count, site_project_id, expires_at)
    values ('visitor', p_visitor_key, v_window, 1, null, v_expiry)
    on conflict (scope, bucket_key, window_started_at)
    do update set request_count = limits.request_count + 1, expires_at = excluded.expires_at
    where limits.request_count < 3
    returning request_count into v_count;
    if v_count is null then
      raise exception 'report_rate_limited' using errcode = 'P0001';
    end if;

    insert into private.platform_problem_report_rate_limits as limits
      (scope, bucket_key, window_started_at, request_count, site_project_id, expires_at)
    values ('global', 'all', v_window, 1, null, v_expiry)
    on conflict (scope, bucket_key, window_started_at)
    do update set request_count = limits.request_count + 1, expires_at = excluded.expires_at
    where limits.request_count < 200
    returning request_count into v_count;
    if v_count is null then
      raise exception 'report_rate_limited' using errcode = 'P0001';
    end if;
  exception
    when sqlstate 'P0001' then
      return false;
  end;

  return true;
end;
$function$;
revoke all on function private.consume_platform_problem_report_limits(uuid,text) from public, anon, authenticated, service_role;

create or replace function private.submit_platform_problem_report_internal(
  p_slug text,
  p_category text,
  p_page_path text,
  p_description text,
  p_contact_email text,
  p_visitor_key text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_project_id uuid;
  v_version_id uuid;
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_category text := btrim(coalesce(p_category, ''));
  v_path text := btrim(coalesce(p_page_path, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_email text := nullif(lower(btrim(coalesce(p_contact_email, ''))), '');
  v_report_id uuid;
begin
  if char_length(v_slug) not between 3 and 80
     or v_slug !~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$' then
    raise exception 'report_unavailable' using errcode = '22023';
  end if;
  if v_category not in ('site_unavailable','broken_link_or_button','display_or_layout','form_or_enquiry','other') then
    raise exception 'report_invalid' using errcode = '22023';
  end if;
  if char_length(v_description) not between 1 and 1000 then
    raise exception 'report_invalid' using errcode = '22023';
  end if;
  if char_length(v_path) not between 1 and 512
     or left(v_path, 1) <> '/'
     or left(v_path, 2) = '//'
     or position('?' in v_path) > 0
     or position('#' in v_path) > 0
     or position(chr(92) in v_path) > 0
     or v_path ~ '[[:cntrl:]]' then
    raise exception 'report_invalid' using errcode = '22023';
  end if;
  if v_email is not null and (
    char_length(v_email) > 254
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) then
    raise exception 'report_invalid' using errcode = '22023';
  end if;
  if p_visitor_key is null or p_visitor_key !~ '^[a-f0-9]{64}$' then
    raise exception 'report_unavailable' using errcode = '22023';
  end if;

  select project.id, publication.version_id
    into v_project_id, v_version_id
    from public.site_projects as project
    join public.site_publications as publication
      on publication.project_id = project.id
     and publication.is_published = true
    join public.site_versions as version
      on version.id = publication.version_id
     and version.project_id = project.id
   where project.slug = v_slug
     and project.status = 'published'
   limit 1;

  if v_project_id is null or v_version_id is null then
    raise exception 'report_unavailable' using errcode = 'P0002';
  end if;

  if not private.consume_platform_problem_report_limits(v_project_id, p_visitor_key) then
    raise exception 'report_rate_limited' using errcode = 'P0001';
  end if;

  insert into private.platform_problem_reports (
    site_project_id, published_version_id, site_slug_snapshot,
    category, page_path, description, contact_email, retention_expires_at
  )
  values (
    v_project_id, v_version_id, v_slug,
    v_category, v_path, v_description, v_email, clock_timestamp() + interval '180 days'
  )
  returning id into v_report_id;

  return v_report_id;
end;
$function$;
revoke all on function private.submit_platform_problem_report_internal(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function private.submit_platform_problem_report_internal(text,text,text,text,text,text) to service_role;

create or replace function public.submit_platform_problem_report(
  p_slug text,
  p_category text,
  p_page_path text,
  p_description text,
  p_contact_email text,
  p_visitor_key text
)
returns uuid
language sql
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select private.submit_platform_problem_report_internal(
    p_slug, p_category, p_page_path, p_description, p_contact_email, p_visitor_key
  )
$function$;
revoke all on function public.submit_platform_problem_report(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_platform_problem_report(text,text,text,text,text,text) to service_role;

create or replace function private.list_platform_problem_reports(
  p_status text default null,
  p_category text default null,
  p_limit integer default 50,
  p_before timestamptz default null
)
returns table (
  id uuid,
  site_slug_snapshot text,
  category text,
  status text,
  created_at timestamptz,
  page_path text
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  perform private.require_platform_problem_report_owner();
  if p_status is not null and p_status not in ('new','reviewing','resolved','closed') then
    raise exception 'Invalid report status filter' using errcode = '22023';
  end if;
  if p_category is not null and p_category not in ('site_unavailable','broken_link_or_button','display_or_layout','form_or_enquiry','other') then
    raise exception 'Invalid report category filter' using errcode = '22023';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'Invalid report page size' using errcode = '22023';
  end if;
  return query
    select report.id, report.site_slug_snapshot, report.category, report.status, report.created_at, report.page_path
      from private.platform_problem_reports as report
     where (p_status is null or report.status = p_status)
       and (p_category is null or report.category = p_category)
       and (p_before is null or report.created_at < p_before)
     order by report.created_at desc, report.id desc
     limit p_limit;
end;
$function$;
revoke all on function private.list_platform_problem_reports(text,text,integer,timestamptz) from public, anon, service_role;
grant execute on function private.list_platform_problem_reports(text,text,integer,timestamptz) to authenticated;

create or replace function public.list_platform_problem_reports(
  p_status text default null,
  p_category text default null,
  p_limit integer default 50,
  p_before timestamptz default null
)
returns table (
  id uuid,
  site_slug_snapshot text,
  category text,
  status text,
  created_at timestamptz,
  page_path text
)
language sql
volatile
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select * from private.list_platform_problem_reports(p_status, p_category, p_limit, p_before)
$function$;
revoke all on function public.list_platform_problem_reports(text,text,integer,timestamptz) from public, anon, service_role;
grant execute on function public.list_platform_problem_reports(text,text,integer,timestamptz) to authenticated;

create or replace function private.get_platform_problem_report(p_report_id uuid)
returns table (
  id uuid,
  site_slug_snapshot text,
  published_version_id uuid,
  category text,
  page_path text,
  description text,
  contact_email text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  resolved_at timestamptz,
  retention_expires_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
begin
  perform private.require_platform_problem_report_owner();
  return query
    select report.id, report.site_slug_snapshot, report.published_version_id,
           report.category, report.page_path, report.description, report.contact_email,
           report.status, report.created_at, report.updated_at, report.resolved_at,
           report.retention_expires_at
      from private.platform_problem_reports as report
     where report.id = p_report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
end;
$function$;
revoke all on function private.get_platform_problem_report(uuid) from public, anon, service_role;
grant execute on function private.get_platform_problem_report(uuid) to authenticated;

create or replace function public.get_platform_problem_report(p_report_id uuid)
returns table (
  id uuid,
  site_slug_snapshot text,
  published_version_id uuid,
  category text,
  page_path text,
  description text,
  contact_email text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  resolved_at timestamptz,
  retention_expires_at timestamptz
)
language sql
volatile
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select * from private.get_platform_problem_report(p_report_id)
$function$;
revoke all on function public.get_platform_problem_report(uuid) from public, anon, service_role;
grant execute on function public.get_platform_problem_report(uuid) to authenticated;

create or replace function private.update_platform_problem_report_status(
  p_report_id uuid,
  p_status text
)
returns table (report_id uuid, status text, updated_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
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

  update private.platform_problem_report_events
     set expires_at = v_expiry
   where report_id = v_report.id;

  insert into private.platform_problem_report_events (
    report_id, site_project_id, published_version_id, event_type, previous_status, new_status,
    actor_user_id, created_at, expires_at
  ) values (
    v_report.id, v_report.site_project_id, v_report.published_version_id,
    'status_changed', v_report.status, p_status, auth.uid(), v_now, v_expiry
  );

  return query select v_report.id, p_status, v_now;
end;
$function$;
revoke all on function private.update_platform_problem_report_status(uuid,text) from public, anon, service_role;
grant execute on function private.update_platform_problem_report_status(uuid,text) to authenticated;

create or replace function public.update_platform_problem_report_status(p_report_id uuid, p_status text)
returns table (report_id uuid, status text, updated_at timestamptz)
language sql
volatile
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select * from private.update_platform_problem_report_status(p_report_id, p_status)
$function$;
revoke all on function public.update_platform_problem_report_status(uuid,text) from public, anon, service_role;
grant execute on function public.update_platform_problem_report_status(uuid,text) to authenticated;

create or replace function private.delete_platform_problem_report(p_report_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_report private.platform_problem_reports%rowtype;
  v_now timestamptz := clock_timestamp();
begin
  perform private.require_platform_problem_report_owner();
  select * into v_report
    from private.platform_problem_reports
   where id = p_report_id
   for update;
  if not found then return false; end if;

  update private.platform_problem_report_events
     set expires_at = v_now + interval '90 days'
   where report_id = v_report.id;

  insert into private.platform_problem_report_events (
    report_id, site_project_id, published_version_id, event_type, previous_status, new_status,
    actor_user_id, created_at, expires_at
  ) values (
    v_report.id, v_report.site_project_id, v_report.published_version_id,
    'manual_deleted', v_report.status, null, auth.uid(), v_now, v_now + interval '90 days'
  );

  delete from private.platform_problem_reports where id = p_report_id;
  return true;
end;
$function$;
revoke all on function private.delete_platform_problem_report(uuid) from public, anon, service_role;
grant execute on function private.delete_platform_problem_report(uuid) to authenticated;

create or replace function public.delete_platform_problem_report(p_report_id uuid)
returns boolean
language sql
volatile
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select private.delete_platform_problem_report(p_report_id)
$function$;
revoke all on function public.delete_platform_problem_report(uuid) from public, anon, service_role;
grant execute on function public.delete_platform_problem_report(uuid) to authenticated;

create or replace function private.cleanup_platform_problem_reports(p_batch_size integer default 500)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_batch integer := greatest(1, least(coalesce(p_batch_size, 500), 5000));
  v_events integer := 0;
  v_reports integer := 0;
  v_limits integer := 0;
begin
  with expired as (
    select id from private.platform_problem_report_events
     where expires_at <= clock_timestamp()
     order by expires_at
     limit v_batch
     for update skip locked
  )
  delete from private.platform_problem_report_events as event
   using expired
   where event.id = expired.id;
  get diagnostics v_events = row_count;

  with expired as (
    select id from private.platform_problem_reports
     where retention_expires_at <= clock_timestamp()
     order by retention_expires_at
     limit v_batch
     for update skip locked
  )
  delete from private.platform_problem_reports as report
   using expired
   where report.id = expired.id;
  get diagnostics v_reports = row_count;

  with expired as (
    select ctid from private.platform_problem_report_rate_limits
     where expires_at <= clock_timestamp()
     order by expires_at
     limit v_batch
     for update skip locked
  )
  delete from private.platform_problem_report_rate_limits as limits
   using expired
   where limits.ctid = expired.ctid;
  get diagnostics v_limits = row_count;

  return jsonb_build_object('events_deleted', v_events, 'reports_deleted', v_reports, 'rate_limits_deleted', v_limits);
end;
$function$;
revoke all on function private.cleanup_platform_problem_reports(integer) from public, anon, authenticated;
grant execute on function private.cleanup_platform_problem_reports(integer) to service_role;

-- The migration owner schedules the bounded, idempotent cleanup. The report intake stays
-- disabled until the Edge Function secrets and exact origin allowlist are configured.
do $schedule$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname = 'platform-problem-reports-retention'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
  perform cron.schedule(
    'platform-problem-reports-retention',
    '17 3 * * *',
    'select private.cleanup_platform_problem_reports(500);'
  );
end;
$schedule$;

comment on table private.platform_problem_reports is
  'Private platform support reports; never organiser enquiries. Accessible only through owner-checked RPCs.';
comment on table private.platform_problem_report_events is
  'Minimal status/deletion audit without report content; expires with report retention or 90 days after manual deletion.';
comment on table private.platform_problem_report_rate_limits is
  'Short-lived atomic abuse counters. Visitor keys are keyed HMAC values only; raw IPs are never stored.';