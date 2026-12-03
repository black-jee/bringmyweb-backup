-- Production baseline draft 020: fail-closed public submission release and form retention.
-- Not a Supabase migration. Apply only after module 019 in the reviewed clean baseline.
-- Public enquiries have no privacy snapshot/expiry contract and stay disabled.
-- Unified forms accept only submitted_at retention until other anchors have lifecycle APIs.
-- Forms stay disabled until a trusted scheduled cleanup invoker is installed and monitored.

begin;

create table private.site_public_submission_release_settings (
  singleton boolean primary key default true check (singleton),
  enquiries_enabled boolean not null default false,
  forms_enabled boolean not null default false,
  reviews_enabled boolean not null default false,
  updated_at timestamptz not null default pg_catalog.now()
);
insert into private.site_public_submission_release_settings(
  singleton, enquiries_enabled, forms_enabled, reviews_enabled
) values (true, false, false, false);

alter table private.site_public_submission_release_settings enable row level security;
alter table private.site_public_submission_release_settings force row level security;
revoke all on table private.site_public_submission_release_settings
  from public, anon, authenticated, service_role;

create table private.site_form_retention_cleanup_runs (
  id bigint generated always as identity primary key,
  executed_at timestamptz not null default pg_catalog.statement_timestamp(),
  cutoff_at timestamptz not null,
  requested_limit integer not null check (requested_limit between 1 and 1000),
  deleted_count integer not null check (deleted_count >= 0)
);
alter table private.site_form_retention_cleanup_runs enable row level security;
alter table private.site_form_retention_cleanup_runs force row level security;
revoke all on table private.site_form_retention_cleanup_runs
  from public, anon, authenticated, service_role;

create or replace function private.guard_site_public_submission_release()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_enabled boolean;
begin
  if tg_table_name = 'site_enquiries' then
    select setting.enquiries_enabled into v_enabled
      from private.site_public_submission_release_settings setting
     where setting.singleton = true;
    if not coalesce(v_enabled, false) then
      raise exception 'site_enquiries_not_released' using errcode = '55000';
    end if;
  elsif tg_table_name = 'site_form_submissions' then
    select setting.forms_enabled into v_enabled
      from private.site_public_submission_release_settings setting
     where setting.singleton = true;
    if not coalesce(v_enabled, false) then
      raise exception 'site_form_submissions_not_released' using errcode = '55000';
    end if;
  elsif tg_table_name = 'site_customer_reviews' then
    select setting.reviews_enabled into v_enabled
      from private.site_public_submission_release_settings setting
     where setting.singleton = true;
    if not coalesce(v_enabled, false) then
      raise exception 'site_customer_reviews_not_released' using errcode = '55000';
    end if;
  else
    raise exception 'unsupported_public_submission_table' using errcode = '55000';
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_site_public_submission_release()
  from public, anon, authenticated, service_role;

create trigger site_enquiries_00_release_gate
before insert on public.site_enquiries
for each row execute function private.guard_site_public_submission_release();

create trigger site_form_submissions_00_release_gate
before insert on public.site_form_submissions
for each row execute function private.guard_site_public_submission_release();

create trigger site_customer_reviews_00_release_gate
before insert on private.site_customer_reviews
for each row execute function private.guard_site_public_submission_release();

create or replace function private.guard_site_form_retention_anchor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row jsonb := pg_catalog.to_jsonb(new);
  v_config jsonb;
begin
  if tg_table_name = 'site_privacy_draft_configs' then
    v_config := v_row -> 'config';
  elsif tg_table_name = 'site_privacy_config_versions' then
    v_config := v_row -> 'config_snapshot';
  else
    raise exception 'unsupported_site_form_privacy_table' using errcode = '55000';
  end if;

  if pg_catalog.jsonb_typeof(v_config -> 'purposes') = 'array'
     and exists (
       select 1
         from pg_catalog.jsonb_array_elements(v_config -> 'purposes') purpose
        where purpose #>> '{retention,anchor}' is distinct from 'submitted_at'
     ) then
    raise exception 'site_form_retention_anchor_not_supported'
      using errcode = '22023';
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_site_form_retention_anchor()
  from public, anon, authenticated, service_role;

create trigger site_privacy_draft_retention_anchor_guard
before insert or update of config on public.site_privacy_draft_configs
for each row execute function private.guard_site_form_retention_anchor();

create trigger site_privacy_version_retention_anchor_guard
before insert or update of config_snapshot on public.site_privacy_config_versions
for each row execute function private.guard_site_form_retention_anchor();

create or replace function public.purge_expired_site_form_submissions(
  p_now timestamptz default null,
  p_limit integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cutoff timestamptz := coalesce(p_now, pg_catalog.statement_timestamp());
  v_deleted integer := 0;
begin
  if (auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 1000 then
    raise exception 'site_form_retention_batch_limit_invalid' using errcode = '22023';
  end if;
  if p_now is not null and p_now > pg_catalog.statement_timestamp() + interval '5 minutes' then
    raise exception 'site_form_retention_cutoff_in_future' using errcode = '22023';
  end if;

  with expired_rows as (
    select submission.id
      from public.site_form_submissions submission
     where submission.expires_at is not null
       and submission.expires_at <= v_cutoff
       and submission.retention_anchor_pending = false
     order by submission.expires_at, submission.id
     limit p_limit
     for update skip locked
  ), deleted_rows as (
    delete from public.site_form_submissions submission
     using expired_rows expired
     where submission.id = expired.id
     returning 1
  )
  select pg_catalog.count(*)::integer into v_deleted from deleted_rows;

  insert into private.site_form_retention_cleanup_runs(
    cutoff_at, requested_limit, deleted_count
  ) values (v_cutoff, p_limit, v_deleted);

  return v_deleted;
end;
$function$;

revoke all on function public.purge_expired_site_form_submissions(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.purge_expired_site_form_submissions(timestamptz, integer)
  to service_role;

comment on table private.site_public_submission_release_settings is
  'Fail-closed release switches. Enquiries and reviews remain off until privacy snapshots and retention are implemented; forms remain off until a trusted scheduled expiry cleanup is active.';
comment on table private.site_form_retention_cleanup_runs is
  'PII-free audit of bounded form-retention cleanup batches.';
comment on function public.purge_expired_site_form_submissions(timestamptz, integer) is
  'Service-role only, bounded and concurrency-safe deletion of expired form submissions. Excludes records whose retention anchor is pending. Requires a separately configured trusted scheduler before forms are released.';

do $verify$
begin
  if not exists (
    select 1 from private.site_public_submission_release_settings
     where singleton = true and enquiries_enabled = false and forms_enabled = false and reviews_enabled = false
  ) then
    raise exception 'public_submission_release_defaults_not_fail_closed';
  end if;

  if not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.site_enquiries'::regclass
       and tgname = 'site_enquiries_00_release_gate' and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.site_form_submissions'::regclass
       and tgname = 'site_form_submissions_00_release_gate' and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
     where tgrelid = 'private.site_customer_reviews'::regclass
       and tgname = 'site_customer_reviews_00_release_gate' and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.site_privacy_draft_configs'::regclass
       and tgname = 'site_privacy_draft_retention_anchor_guard' and not tgisinternal
  ) or not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.site_privacy_config_versions'::regclass
       and tgname = 'site_privacy_version_retention_anchor_guard' and not tgisinternal
  ) then
    raise exception 'public_submission_release_or_retention_trigger_missing';
  end if;

  if has_table_privilege('anon', 'private.site_public_submission_release_settings', 'SELECT')
     or has_table_privilege('authenticated', 'private.site_public_submission_release_settings', 'SELECT')
     or has_table_privilege('service_role', 'private.site_public_submission_release_settings', 'SELECT')
     or has_table_privilege('anon', 'private.site_form_retention_cleanup_runs', 'SELECT')
     or has_table_privilege('authenticated', 'private.site_form_retention_cleanup_runs', 'SELECT')
     or has_table_privilege('service_role', 'private.site_form_retention_cleanup_runs', 'SELECT') then
    raise exception 'public_submission_private_table_acl_invalid';
  end if;

  if not has_function_privilege('service_role', 'public.purge_expired_site_form_submissions(timestamptz,integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.purge_expired_site_form_submissions(timestamptz,integer)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.purge_expired_site_form_submissions(timestamptz,integer)', 'EXECUTE') then
    raise exception 'site_form_retention_rpc_acl_invalid';
  end if;

  if (select prosecdef
         and coalesce(proconfig, array[]::text[]) @> array['search_path=""']
       from pg_proc
      where oid = 'public.purge_expired_site_form_submissions(timestamptz,integer)'::regprocedure) is distinct from true then
    raise exception 'site_form_retention_rpc_security_invalid';
  end if;
end;
$verify$;

commit;
