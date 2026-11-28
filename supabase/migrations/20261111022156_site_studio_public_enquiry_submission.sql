
create table private.site_enquiry_rate_limits (
  project_id uuid not null references public.site_projects(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count between 1 and 20),
  primary key (project_id, window_started_at)
);
create index site_enquiry_rate_limits_window_idx
  on private.site_enquiry_rate_limits(window_started_at);
alter table private.site_enquiry_rate_limits enable row level security;
revoke all on private.site_enquiry_rate_limits from public, anon, authenticated;

create or replace function private.submit_site_enquiry_internal(
  p_slug text,
  p_sender_name text,
  p_sender_email text,
  p_sender_phone text,
  p_message text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_project_id uuid;
  v_owner_user_id uuid;
  v_version_id uuid;
  v_enquiry_id uuid;
  v_window timestamptz := date_trunc('minute', clock_timestamp());
  v_request_count integer;
  v_email text := nullif(lower(btrim(p_sender_email)), '');
  v_phone text := nullif(btrim(p_sender_phone), '');
  v_name text := btrim(coalesce(p_sender_name, ''));
  v_message text := btrim(coalesce(p_message, ''));
begin
  if p_slug is null or char_length(btrim(p_slug)) not between 3 and 80 then
    raise exception 'site_not_available' using errcode = '22023';
  end if;
  if char_length(v_name) not between 1 and 100 then
    raise exception 'site_enquiry_name_invalid' using errcode = '22023';
  end if;
  if char_length(v_message) not between 1 and 4000 then
    raise exception 'site_enquiry_message_invalid' using errcode = '22023';
  end if;
  if v_email is null and v_phone is null then
    raise exception 'site_enquiry_contact_required' using errcode = '22023';
  end if;
  if v_email is not null and (
    char_length(v_email) > 254
    or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) then
    raise exception 'site_enquiry_email_invalid' using errcode = '22023';
  end if;
  if v_phone is not null and char_length(v_phone) not between 7 and 30 then
    raise exception 'site_enquiry_phone_invalid' using errcode = '22023';
  end if;

  select project.id, project.owner_user_id, publication.version_id
    into v_project_id, v_owner_user_id, v_version_id
    from public.site_projects as project
    join public.site_publications as publication
      on publication.project_id = project.id
     and publication.is_published = true
    join public.site_versions as version
      on version.id = publication.version_id
     and version.project_id = project.id
   where project.slug = lower(btrim(p_slug))
     and project.status = 'published'
   limit 1;

  if v_project_id is null then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;

  delete from private.site_enquiry_rate_limits as limits
   where limits.window_started_at < v_window - interval '1 day';

  insert into private.site_enquiry_rate_limits as limits (
    project_id, window_started_at, request_count
  )
  values (v_project_id, v_window, 1)
  on conflict (project_id, window_started_at)
  do update set request_count = limits.request_count + 1
  where limits.request_count < 20
  returning limits.request_count into v_request_count;

  if v_request_count is null then
    raise exception 'site_enquiry_rate_limited' using errcode = 'P0001';
  end if;

  insert into public.site_enquiries (
    project_id, version_id, owner_user_id,
    sender_name, sender_email, sender_phone, message
  )
  values (
    v_project_id, v_version_id, v_owner_user_id,
    v_name, v_email, v_phone, v_message
  )
  returning id into v_enquiry_id;

  return v_enquiry_id;
end;
$function$;

create or replace function public.submit_site_enquiry(
  p_slug text,
  p_sender_name text,
  p_sender_email text,
  p_sender_phone text,
  p_message text
) returns uuid
language sql
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select private.submit_site_enquiry_internal(
    p_slug, p_sender_name, p_sender_email, p_sender_phone, p_message
  )
$function$;

revoke all on function private.submit_site_enquiry_internal(text,text,text,text,text) from public, anon, authenticated;
grant execute on function private.submit_site_enquiry_internal(text,text,text,text,text) to anon, authenticated;
grant usage on schema private to anon;

revoke all on function public.submit_site_enquiry(text,text,text,text,text) from public;
grant execute on function public.submit_site_enquiry(text,text,text,text,text) to anon, authenticated;
