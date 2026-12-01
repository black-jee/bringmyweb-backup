-- Production baseline draft 013: unified forms, privacy snapshots and public enquiry APIs.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Adapted from the trusted Testing001 source migrations:
-- 20261111022156_site_studio_public_enquiry_submission.sql
-- 20261124055917_site_studio_unified_forms_privacy.sql
-- Adds composite owner/version bindings and the canonical public entitlement write gate.

begin;


create table private.site_enquiry_rate_limits (
  project_id uuid not null references public.site_projects(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count between 1 and 20),
  primary key (project_id, window_started_at)
);
create index site_enquiry_rate_limits_window_idx
  on private.site_enquiry_rate_limits(window_started_at);
alter table private.site_enquiry_rate_limits enable row level security;
alter table private.site_enquiry_rate_limits force row level security;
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
set search_path = ''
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


-- DIMW Universal Forms: versioned privacy configuration, publish gate,
-- structured visitor submissions, and owner-only inbox.
-- Adapted into the clean Production baseline. Depends on the 003 core tables and 011 public entitlement predicate.

create table public.site_privacy_draft_configs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  form_id text not null check (form_id ~ '^[a-z][a-z0-9-]{1,39}$'),
  form_version text not null check (form_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  updated_at timestamptz not null default now(),
  unique (project_id, form_id, form_version)
);
create index site_privacy_draft_configs_owner_idx
  on public.site_privacy_draft_configs(owner_user_id, project_id);

create table public.site_privacy_config_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete cascade,
  site_version_id uuid not null references public.site_versions(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  form_id text not null,
  form_version text not null,
  notice_version text not null,
  config_snapshot jsonb not null check (jsonb_typeof(config_snapshot) = 'object'),
  config_hash text not null,
  created_at timestamptz not null default now(),
  unique (site_version_id, form_id, form_version)
);
create index site_privacy_config_versions_owner_idx
  on public.site_privacy_config_versions(owner_user_id, site_version_id);

create table public.site_form_submissions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete cascade,
  site_version_id uuid not null references public.site_versions(id),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  privacy_config_version_id uuid not null references public.site_privacy_config_versions(id),
  form_id text not null,
  form_version text not null,
  form_title_snapshot text not null,
  answers_snapshot jsonb not null check (jsonb_typeof(answers_snapshot) = 'array'),
  summary_snapshot jsonb not null check (jsonb_typeof(summary_snapshot) = 'object'),
  consent_choices jsonb not null default '{}'::jsonb check (jsonb_typeof(consent_choices) = 'object'),
  submission_key text not null check (char_length(submission_key) between 8 and 80),
  status text not null default 'unread' check (status in ('unread','read','archived')),
  submitted_at timestamptz not null default now(),
  expires_at timestamptz,
  retention_anchor_pending boolean not null default false,
  unique (project_id, submission_key)
);
create index site_form_submissions_owner_inbox_idx
  on public.site_form_submissions(owner_user_id, project_id, submitted_at desc);
create index site_form_submissions_expiry_idx
  on public.site_form_submissions(expires_at) where expires_at is not null;

-- Bind every privacy snapshot and submission to the same project owner and immutable version.
alter table public.site_privacy_draft_configs
  add constraint site_privacy_draft_configs_project_owner_fk
  foreign key (project_id, owner_user_id)
  references public.site_projects(id, owner_user_id) on delete cascade;

alter table public.site_privacy_config_versions
  add constraint site_privacy_config_versions_project_owner_fk
  foreign key (project_id, owner_user_id)
  references public.site_projects(id, owner_user_id) on delete cascade,
  add constraint site_privacy_config_versions_project_version_owner_fk
  foreign key (project_id, site_version_id, owner_user_id)
  references public.site_versions(project_id, id, owner_user_id) on delete cascade,
  add constraint site_privacy_config_versions_snapshot_identity_uq
  unique (id, project_id, site_version_id, owner_user_id, form_id, form_version);

alter table public.site_form_submissions
  add constraint site_form_submissions_project_owner_fk
  foreign key (project_id, owner_user_id)
  references public.site_projects(id, owner_user_id) on delete cascade,
  add constraint site_form_submissions_project_version_owner_fk
  foreign key (project_id, site_version_id, owner_user_id)
  references public.site_versions(project_id, id, owner_user_id) on delete cascade,
  add constraint site_form_submissions_privacy_snapshot_fk
  foreign key (privacy_config_version_id, project_id, site_version_id, owner_user_id, form_id, form_version)
  references public.site_privacy_config_versions(id, project_id, site_version_id, owner_user_id, form_id, form_version);

create table private.site_form_rate_limits (
  project_id uuid not null references public.site_projects(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count between 1 and 10),
  primary key (project_id, window_started_at)
);
create index site_form_rate_limits_window_idx
  on private.site_form_rate_limits(window_started_at);

alter table public.site_privacy_draft_configs enable row level security;
alter table public.site_privacy_draft_configs force row level security;
alter table public.site_privacy_config_versions enable row level security;
alter table public.site_privacy_config_versions force row level security;
alter table public.site_form_submissions enable row level security;
alter table public.site_form_submissions force row level security;
alter table private.site_form_rate_limits enable row level security;
alter table private.site_form_rate_limits force row level security;

revoke all on public.site_privacy_draft_configs from public, anon, authenticated, service_role;
revoke all on public.site_privacy_config_versions from public, anon, authenticated, service_role;
revoke all on public.site_form_submissions from public, anon, authenticated, service_role;
revoke all on private.site_form_rate_limits from public, anon, authenticated, service_role;

create policy "owners read their draft privacy configurations"
on public.site_privacy_draft_configs for select to authenticated
using (owner_user_id = (select auth.uid()) and (select private.is_active_account()));
create policy "owners read published privacy snapshots"
on public.site_privacy_config_versions for select to authenticated
using (owner_user_id = (select auth.uid()));
create policy "public reads only active publication privacy snapshots"
on public.site_privacy_config_versions for select to anon
using (exists (
  select 1 from public.site_publications publication
  where publication.project_id = site_privacy_config_versions.project_id
    and publication.version_id = site_privacy_config_versions.site_version_id
    and publication.is_published = true
    and public.site_project_has_public_entitlement(publication.project_id)
));
create policy "owners read their structured form submissions"
on public.site_form_submissions for select to authenticated
using (
  owner_user_id = (select auth.uid())
  and (select private.is_active_account())
  and exists (
    select 1 from public.site_projects project
    where project.id = site_form_submissions.project_id
      and project.owner_user_id = (select auth.uid())
  )
);
create policy "owners update inbox status only"
on public.site_form_submissions for update to authenticated
using (
  owner_user_id = (select auth.uid())
  and exists (
    select 1 from public.site_projects project
    where project.id = site_form_submissions.project_id
      and project.owner_user_id = (select auth.uid())
  )
)
with check (
  owner_user_id = (select auth.uid())
  and exists (
    select 1 from public.site_projects project
    where project.id = site_form_submissions.project_id
      and project.owner_user_id = (select auth.uid())
  )
);

grant select on public.site_privacy_draft_configs to authenticated;
grant select on public.site_privacy_config_versions to anon, authenticated;
grant select on public.site_form_submissions to authenticated;
grant update (status) on public.site_form_submissions to authenticated;
grant usage on schema private to anon, authenticated;

create or replace function private.site_form_definition(
  p_document jsonb,
  p_form_id text,
  p_form_version text
) returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_section jsonb;
  v_raw jsonb;
  v_form jsonb;
begin
  if jsonb_typeof(p_document -> 'sections') <> 'array' then
    return null;
  end if;
  for v_section in
    select value from jsonb_array_elements(p_document -> 'sections')
  loop
    if v_section ->> 'type' <> 'universal_form' then continue; end if;
    v_raw := v_section #> '{props,formConfig}';
    if v_raw is null then continue; end if;
    begin
      if jsonb_typeof(v_raw) = 'string' then
        v_form := (v_raw #>> '{}')::jsonb;
      else
        v_form := v_raw;
      end if;
    exception when others then
      continue;
    end;
    if v_form ->> 'formId' = p_form_id
       and v_form ->> 'formVersion' = p_form_version then
      return v_form;
    end if;
  end loop;
  return null;
end;
$function$;
revoke all on function private.site_form_definition(jsonb,text,text) from public, anon, authenticated;

create or replace function private.validate_site_form_privacy_config(
  p_config jsonb,
  p_form jsonb
) returns boolean
language plpgsql
stable
set search_path = ''
as $function$
declare
  v_field jsonb;
  v_purpose jsonb;
  v_field_id text;
  v_purpose_id text;
  v_mapping_count integer := 0;
  v_active_count integer := 0;
  v_purpose_count integer := 0;
  v_unique_count integer := 0;
  v_email text;
  v_approved_at timestamptz;
begin
  if jsonb_typeof(p_config) is distinct from 'object' or jsonb_typeof(p_form) is distinct from 'object' then
    raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
  end if;
  if p_config ->> 'contract' is distinct from 'dimw.site-privacy'
     or p_config ->> 'contractVersion' is distinct from '1.0.0'
     or coalesce(p_config ->> 'noticeVersion','') !~ '^[0-9]+\.[0-9]+\.[0-9]+$'
     or p_config ->> 'intendedAudience' is distinct from 'adults'
     or p_config -> 'highRiskProcessing' is distinct from 'false'::jsonb
     or p_config -> 'ownerReviewedProcessingGrounds' is distinct from 'true'::jsonb
     or jsonb_typeof(p_config -> 'purposes') <> 'array'
     or jsonb_array_length(p_config -> 'purposes') not between 1 and 8
     or jsonb_typeof(p_config -> 'fieldPurposeMap') <> 'object'
     or jsonb_typeof(p_config -> 'recipientCategories') <> 'array'
     or jsonb_array_length(p_config -> 'recipientCategories') not between 1 and 12
     or jsonb_typeof(p_form -> 'fields') <> 'array'
     or jsonb_array_length(p_form -> 'fields') not between 1 and 12 then
    raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
  end if;

  if coalesce(btrim(p_config #>> '{dataFiduciary,name}'),'') = ''
     or char_length(p_config #>> '{dataFiduciary,name}') > 160
     or char_length(coalesce(p_config #>> '{dataFiduciary,contactEmail}','')) > 254
     or coalesce(p_config #>> '{dataFiduciary,contactEmail}','') !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or char_length(coalesce(p_config #>> '{dataFiduciary,grievanceEmail}','')) > 254
     or coalesce(p_config #>> '{dataFiduciary,grievanceEmail}','') !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or coalesce(p_config ->> 'privacyPolicyUrl','') !~* '^https://[^[:space:]]+$'
     or coalesce(p_config ->> 'rightsInstructions','') = ''
     or char_length(p_config ->> 'rightsInstructions') > 1000 then
    raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
  end if;

  begin
    v_approved_at := (p_config ->> 'ownerApprovedAt')::timestamptz;
  exception when others then
    raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
  end;
  if v_approved_at is null or v_approved_at > now() then
    raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_config -> 'recipientCategories') recipient
    where jsonb_typeof(recipient) <> 'string'
       or char_length(recipient #>> '{}') > 160
       or btrim(recipient #>> '{}') = ''
  ) then
    raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
  end if;

  for v_email in select value from jsonb_array_elements_text(p_config -> 'recipientCategories')
  loop
    if btrim(v_email) = '' or char_length(v_email) > 160 then
      raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
    end if;
  end loop;

  for v_purpose in select value from jsonb_array_elements(p_config -> 'purposes')
  loop
    v_purpose_count := v_purpose_count + 1;
    v_purpose_id := v_purpose ->> 'purposeId';
    if coalesce(v_purpose_id,'') !~ '^[a-z][a-z0-9_]{1,59}$'
       or coalesce(v_purpose ->> 'title','') = ''
       or char_length(v_purpose ->> 'title') > 100
       or coalesce(v_purpose ->> 'description','') = ''
       or char_length(v_purpose ->> 'description') > 400
       or v_purpose ->> 'kind' is null or v_purpose ->> 'kind' not in ('service','marketing')
       or v_purpose ->> 'processingGround' is null or v_purpose ->> 'processingGround' not in ('consent','other-reviewed')
       or (v_purpose ->> 'kind' = 'marketing' and v_purpose ->> 'processingGround' <> 'consent')
       or (v_purpose ->> 'processingGround' = 'other-reviewed' and coalesce(v_purpose ->> 'otherGroundReviewNote','') = '')
       or v_purpose #>> '{retention,anchor}' is null
       or v_purpose #>> '{retention,anchor}' not in ('submitted_at','closed_at','last_interaction_at')
       or coalesce(v_purpose #>> '{retention,days}','') !~ '^[0-9]+$'
       or (v_purpose #>> '{retention,days}')::integer not between 1 and 3650 then
      raise exception 'site_privacy_configuration_invalid' using errcode = '22023';
    end if;
  end loop;

  for v_field in select value from jsonb_array_elements(p_form -> 'fields')
  loop
    v_active_count := v_active_count + 1;
    v_field_id := v_field ->> 'fieldId';
    v_purpose_id := p_config #>> array['fieldPurposeMap',v_field_id];
    if coalesce(v_field_id,'') = '' or coalesce(v_purpose_id,'') = '' then
      raise exception 'site_privacy_field_mapping_missing' using errcode = '22023';
    end if;
    select value into v_purpose
    from jsonb_array_elements(p_config -> 'purposes')
    where value ->> 'purposeId' = v_purpose_id
    limit 1;
    if v_purpose is null or v_purpose ->> 'kind' = 'marketing' then
      raise exception 'site_privacy_field_mapping_invalid' using errcode = '22023';
    end if;
  end loop;

  select count(*) into v_mapping_count
  from jsonb_object_keys(p_config -> 'fieldPurposeMap');
  select count(distinct item ->> 'purposeId') into v_unique_count
  from jsonb_array_elements(p_config -> 'purposes') item;
  if v_mapping_count <> v_active_count or v_unique_count <> v_purpose_count then
    raise exception 'site_privacy_field_mapping_invalid' using errcode = '22023';
  end if;

  return true;
end;
$function$;
revoke all on function private.validate_site_form_privacy_config(jsonb,jsonb) from public, anon, authenticated;

create or replace function private.save_site_privacy_config_internal(
  p_site_draft_id uuid,
  p_form_id text,
  p_form_version text,
  p_config jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_form jsonb;
  v_id uuid;
begin
  if v_owner is null or not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  select * into v_draft from public.site_drafts
  where id = p_site_draft_id and owner_user_id = v_owner
  for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  v_form := private.site_form_definition(v_draft.document, p_form_id, p_form_version);
  if v_form is null then
    raise exception 'site_form_not_in_draft' using errcode = '22023';
  end if;
  perform private.validate_site_form_privacy_config(p_config, v_form);
  insert into public.site_privacy_draft_configs(
    project_id, owner_user_id, form_id, form_version, config, updated_at
  ) values (
    v_draft.project_id, v_owner, p_form_id, p_form_version, p_config, now()
  )
  on conflict (project_id, form_id, form_version)
  do update set config = excluded.config, owner_user_id = excluded.owner_user_id, updated_at = now()
  returning id into v_id;
  return v_id;
end;
$function$;

create or replace function public.save_site_privacy_config(
  p_site_draft_id uuid,
  p_form_id text,
  p_form_version text,
  p_config jsonb
) returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.save_site_privacy_config_internal(
    p_site_draft_id, p_form_id, p_form_version, p_config
  )
$function$;

revoke all on function private.save_site_privacy_config_internal(uuid,text,text,jsonb) from public, anon, authenticated;
grant execute on function private.save_site_privacy_config_internal(uuid,text,text,jsonb) to authenticated;
revoke all on function public.save_site_privacy_config(uuid,text,text,jsonb) from public, anon;
grant execute on function public.save_site_privacy_config(uuid,text,text,jsonb) to authenticated;

create or replace function private.snapshot_site_form_privacy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_section jsonb;
  v_raw jsonb;
  v_form jsonb;
  v_config jsonb;
begin
  if jsonb_typeof(new.document -> 'sections') <> 'array' then
    return new;
  end if;
  for v_section in select value from jsonb_array_elements(new.document -> 'sections')
  loop
    if v_section ->> 'type' <> 'universal_form' then continue; end if;
    v_raw := v_section #> '{props,formConfig}';
    if v_raw is null then continue; end if;
    begin
      if jsonb_typeof(v_raw) = 'string' then v_form := (v_raw #>> '{}')::jsonb;
      else v_form := v_raw;
      end if;
    exception when others then
      raise exception 'site_form_definition_invalid' using errcode = '22023';
    end;
    select config into v_config
    from public.site_privacy_draft_configs
    where project_id = new.project_id
      and owner_user_id = new.owner_user_id
      and form_id = v_form ->> 'formId'
      and form_version = v_form ->> 'formVersion';
    if v_config is null then
      raise exception 'site_privacy_approval_required' using errcode = '22023';
    end if;
    perform private.validate_site_form_privacy_config(v_config, v_form);
    insert into public.site_privacy_config_versions(
      project_id, site_version_id, owner_user_id, form_id, form_version,
      notice_version, config_snapshot, config_hash
    ) values (
      new.project_id, new.id, new.owner_user_id, v_form ->> 'formId',
      v_form ->> 'formVersion', v_config ->> 'noticeVersion',
      v_config, md5(v_config::text)
    ) on conflict (site_version_id, form_id, form_version) do nothing;
  end loop;
  return new;
end;
$function$;

-- The BEFORE trigger validates the gate before a version can be inserted.
create or replace function private.enforce_site_form_privacy_publish_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_section jsonb;
  v_raw jsonb;
  v_form jsonb;
  v_config jsonb;
begin
  if jsonb_typeof(new.document -> 'sections') <> 'array' then
    return new;
  end if;
  for v_section in select value from jsonb_array_elements(new.document -> 'sections')
  loop
    if v_section ->> 'type' <> 'universal_form' then continue; end if;
    v_raw := v_section #> '{props,formConfig}';
    if v_raw is null then
      raise exception 'site_form_definition_invalid' using errcode = '22023';
    end if;
    begin
      if jsonb_typeof(v_raw) = 'string' then v_form := (v_raw #>> '{}')::jsonb;
      else v_form := v_raw;
      end if;
    exception when others then
      raise exception 'site_form_definition_invalid' using errcode = '22023';
    end;
    select config into v_config
    from public.site_privacy_draft_configs
    where project_id = new.project_id
      and owner_user_id = new.owner_user_id
      and form_id = v_form ->> 'formId'
      and form_version = v_form ->> 'formVersion';
    if v_config is null then
      raise exception 'site_privacy_approval_required' using errcode = '22023';
    end if;
    perform private.validate_site_form_privacy_config(v_config, v_form);
  end loop;
  return new;
end;
$function$;

create trigger site_versions_privacy_publish_gate
before insert on public.site_versions
for each row execute function private.enforce_site_form_privacy_publish_gate();

create trigger site_versions_privacy_snapshot
after insert on public.site_versions
for each row execute function private.snapshot_site_form_privacy();

revoke all on function private.enforce_site_form_privacy_publish_gate() from public, anon, authenticated;
revoke all on function private.snapshot_site_form_privacy() from public, anon, authenticated;

create or replace function private.submit_site_form_internal(
  p_slug text,
  p_submission jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_project_id uuid;
  v_owner uuid;
  v_version_id uuid;
  v_form jsonb;
  v_privacy public.site_privacy_config_versions%rowtype;
  v_answer jsonb;
  v_field jsonb;
  v_value jsonb;
  v_field_id text;
  v_field_type text;
  v_required boolean;
  v_count integer := 0;
  v_expected_count integer := 0;
  v_answers jsonb := '[]'::jsonb;
  v_summary jsonb := '{}'::jsonb;
  v_choices jsonb;
  v_purpose jsonb;
  v_purpose_id text;
  v_submission_key text;
  v_existing public.site_form_submissions%rowtype;
  v_submission_id uuid;
  v_window timestamptz := date_trunc('minute', clock_timestamp());
  v_request_count integer;
  v_expires_at timestamptz;
  v_days integer;
  v_requires_manual_anchor boolean := false;
  v_routing jsonb;
  v_name text := '';
  v_email text := '';
  v_phone text := '';
  v_subject text := '';
  v_normalized text;
  v_display text;
begin
  if p_slug is null or char_length(btrim(p_slug)) not between 3 and 80
     or jsonb_typeof(p_submission) is distinct from 'object'
     or p_submission ->> 'adapterId' is distinct from 'dimw.unified.submission'
     or p_submission ->> 'adapterVersion' is distinct from '1.0.0'
     or jsonb_typeof(p_submission -> 'answers') is distinct from 'array'
     or octet_length(p_submission::text) > 32768
     or char_length(coalesce(p_submission ->> 'submissionId','')) not between 8 and 80
     or coalesce(p_submission ->> 'submissionId','') !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'site_form_submission_invalid' using errcode = '22023';
  end if;
  v_submission_key := p_submission ->> 'submissionId';

  select project.id, project.owner_user_id, publication.version_id
    into v_project_id, v_owner, v_version_id
  from public.site_projects project
  join public.site_publications publication
    on publication.project_id = project.id and publication.is_published = true
  join public.site_versions version
    on version.id = publication.version_id and version.project_id = project.id
  where project.slug = lower(btrim(p_slug)) and project.status = 'published'
  limit 1;
  if v_project_id is null then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;

  v_form := private.site_form_definition(
    (select version.document from public.site_versions version where version.id = v_version_id),
    p_submission ->> 'formId',
    p_submission ->> 'formVersion'
  );
  if v_form is null or v_form ->> 'contractVersion' is distinct from '1.0.0'
     or v_form #>> '{submissionAdapter,adapterId}' is distinct from 'dimw.unified.submission'
     or v_form #>> '{submissionAdapter,adapterVersion}' is distinct from '1.0.0' then
    raise exception 'site_form_not_available' using errcode = '22023';
  end if;

  select * into v_privacy
  from public.site_privacy_config_versions privacy
  where privacy.project_id = v_project_id
    and privacy.site_version_id = v_version_id
    and privacy.form_id = v_form ->> 'formId'
    and privacy.form_version = v_form ->> 'formVersion';
  if not found or p_submission ->> 'privacyNoticeVersion' is distinct from v_privacy.notice_version then
    raise exception 'site_form_privacy_version_mismatch' using errcode = '22023';
  end if;
  perform private.validate_site_form_privacy_config(v_privacy.config_snapshot, v_form);

  v_choices := coalesce(p_submission -> 'privacyChoices','{}'::jsonb);
  if jsonb_typeof(v_choices) <> 'object' then
    raise exception 'site_form_privacy_choices_invalid' using errcode = '22023';
  end if;
  for v_purpose in select value from jsonb_array_elements(v_privacy.config_snapshot -> 'purposes')
  loop
    v_purpose_id := v_purpose ->> 'purposeId';
    if v_purpose ->> 'processingGround' = 'consent' and v_purpose ->> 'kind' = 'service'
       and (jsonb_typeof(v_choices -> v_purpose_id) is distinct from 'boolean' or v_choices -> v_purpose_id is distinct from 'true'::jsonb) then
      raise exception 'site_form_required_consent_missing' using errcode = '22023';
    end if;
    if v_purpose ->> 'processingGround' <> 'consent' and v_choices ? v_purpose_id then
      raise exception 'site_form_privacy_choices_invalid' using errcode = '22023';
    end if;
    if v_purpose ->> 'kind' = 'marketing' and v_choices ? v_purpose_id
       and jsonb_typeof(v_choices -> v_purpose_id) <> 'boolean' then
      raise exception 'site_form_privacy_choices_invalid' using errcode = '22023';
    end if;
    if v_purpose ->> 'kind' = 'marketing' and not (v_choices ? v_purpose_id) then
      v_choices := v_choices || jsonb_build_object(v_purpose_id, false);
    end if;
    v_days := (v_purpose #>> '{retention,days}')::integer;
    if v_purpose #>> '{retention,anchor}' = 'submitted_at' then
      if v_expires_at is null or clock_timestamp() + make_interval(days => v_days) < v_expires_at then
        v_expires_at := clock_timestamp() + make_interval(days => v_days);
      end if;
    else
      v_requires_manual_anchor := true;
    end if;
  end loop;
  for v_purpose_id in select jsonb_object_keys(v_choices)
  loop
    if not exists (
      select 1 from jsonb_array_elements(v_privacy.config_snapshot -> 'purposes') p
      where p ->> 'purposeId' = v_purpose_id and p ->> 'processingGround' = 'consent'
    ) then
      raise exception 'site_form_privacy_choices_invalid' using errcode = '22023';
    end if;
  end loop;

  select count(*) into v_expected_count from jsonb_array_elements(v_form -> 'fields');
  if jsonb_array_length(p_submission -> 'answers') <> v_expected_count then
    raise exception 'site_form_answers_invalid' using errcode = '22023';
  end if;

  for v_field in select value from jsonb_array_elements(v_form -> 'fields')
  loop
    v_field_id := v_field ->> 'fieldId';
    v_field_type := v_field ->> 'type';
    v_required := coalesce((v_field ->> 'required')::boolean, false);
    select value into v_answer
    from jsonb_array_elements(p_submission -> 'answers') a
    where a ->> 'fieldId' = v_field_id
    limit 1;
    if v_answer is null or v_answer ->> 'fieldType' is distinct from v_field_type then
      raise exception 'site_form_answers_invalid' using errcode = '22023';
    end if;
    v_value := v_answer -> 'value';
    if v_value is null then
      raise exception 'site_form_answers_invalid' using errcode = '22023';
    end if;
    if v_field_type in ('text','email','phone','textarea','select','radio','date','checkbox') then
      if jsonb_typeof(v_value) <> 'string' then
        raise exception 'site_form_answers_invalid' using errcode = '22023';
      end if;
      v_normalized := btrim(v_value #>> '{}');
      if v_field_type = 'email' then v_normalized := lower(v_normalized); end if;
      if v_required and v_normalized = '' then
        raise exception 'site_form_required_field_missing' using errcode = '22023';
      end if;
      if v_field_type = 'date' and v_normalized <> '' then
        begin
          if v_normalized !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
            raise exception 'invalid_date';
          end if;
          perform v_normalized::date;
        exception when others then
          raise exception 'site_form_field_invalid' using errcode = '22023';
        end;
      end if;
      if v_field_type = 'email' and v_normalized <> ''
         and (char_length(v_normalized) > 254 or v_normalized !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      if v_field_type = 'phone' and v_normalized <> ''
         and (v_normalized !~ '^[+0-9 ()-]+$' or length(regexp_replace(v_normalized,'[^0-9]','','g')) not between 7 and 15) then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      if v_field_type in ('select','radio') and v_normalized <> ''
         and not exists (select 1 from jsonb_array_elements(v_field -> 'options') opt where opt ->> 'value' = v_normalized) then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      if coalesce(v_field #>> '{validation,maxLength}','') ~ '^[0-9]+$'
         and char_length(v_normalized) > (v_field #>> '{validation,maxLength}')::integer then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      if coalesce(v_field #>> '{validation,minLength}','') ~ '^[0-9]+$'
         and v_normalized <> '' and char_length(v_normalized) < (v_field #>> '{validation,minLength}')::integer then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      v_value := to_jsonb(v_normalized);
    elsif v_field_type in ('number','rating') then
      if jsonb_typeof(v_value) = 'null' then
        if v_required then
          raise exception 'site_form_required_field_missing' using errcode = '22023';
        end if;
      elsif jsonb_typeof(v_value) <> 'number' or (v_value #>> '{}') !~ '^-?[0-9]+$' then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      if jsonb_typeof(v_value) <> 'null' and coalesce(v_field #>> '{validation,min}','') ~ '^-?[0-9]+$'
         and (v_value #>> '{}')::integer < (v_field #>> '{validation,min}')::integer then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
      if jsonb_typeof(v_value) <> 'null' and coalesce(v_field #>> '{validation,max}','') ~ '^-?[0-9]+$'
         and (v_value #>> '{}')::integer > (v_field #>> '{validation,max}')::integer then
        raise exception 'site_form_field_invalid' using errcode = '22023';
      end if;
    else
      raise exception 'site_form_field_invalid' using errcode = '22023';
    end if;

    v_display := coalesce(v_value #>> '{}','');
    if v_field_type = 'rating' and jsonb_typeof(v_value) <> 'null' then
      v_display := v_display || ' / 5';
    elsif v_field_type in ('select','radio') and v_display <> '' then
      select option_item ->> 'label' into v_display
      from jsonb_array_elements(v_field -> 'options') option_item
      where option_item ->> 'value' = v_value #>> '{}'
      limit 1;
    end if;
    v_answers := v_answers || jsonb_build_array(jsonb_build_object(
      'fieldId', v_field_id,
      'fieldType', v_field_type,
      'labelSnapshot', v_field ->> 'label',
      'value', v_value,
      'displayValue', coalesce(v_display,'')
    ));
    v_count := v_count + 1;
  end loop;

  if jsonb_typeof(v_form #> '{editingPolicy,conditionalContactRequirement,atLeastOneOf}') = 'array'
     and not exists (
       select 1
       from jsonb_array_elements_text(v_form #> '{editingPolicy,conditionalContactRequirement,atLeastOneOf}') required_contact(field_id)
       join jsonb_array_elements(v_answers) answer on answer ->> 'fieldId' = required_contact.field_id
       where coalesce(answer ->> 'value','') <> ''
     ) then
    raise exception 'site_form_contact_required' using errcode = '22023';
  end if;

  select * into v_existing from public.site_form_submissions existing
  where existing.project_id = v_project_id and existing.submission_key = v_submission_key;
  if found then
    if v_existing.site_version_id <> v_version_id
       or v_existing.privacy_config_version_id <> v_privacy.id
       or v_existing.form_id <> v_form ->> 'formId'
       or v_existing.form_version <> v_form ->> 'formVersion'
       or v_existing.answers_snapshot <> v_answers
       or v_existing.consent_choices <> v_choices then
      raise exception 'site_form_idempotency_conflict' using errcode = '22023';
    end if;
    return v_existing.id;
  end if;

  if v_requires_manual_anchor then v_expires_at := null; end if;

  v_routing := v_form #> '{submissionAdapter,inboxRouting}';
  select coalesce(a ->> 'value','') into v_name
  from jsonb_array_elements(v_answers) a
  where a ->> 'fieldId' = v_routing ->> 'senderNameFieldId' limit 1;
  select coalesce(a ->> 'value','') into v_email
  from jsonb_array_elements(v_answers) a
  where a ->> 'fieldId' = v_routing ->> 'senderEmailFieldId' limit 1;
  select coalesce(a ->> 'value','') into v_phone
  from jsonb_array_elements(v_answers) a
  where a ->> 'fieldId' = v_routing ->> 'senderPhoneFieldId' limit 1;
  select coalesce(a ->> 'value','') into v_subject
  from jsonb_array_elements(v_answers) a
  where a ->> 'fieldId' = v_routing ->> 'primarySubjectFieldId' limit 1;
  v_summary := jsonb_build_object(
    'senderName', coalesce(v_name,''),
    'senderEmail', coalesce(v_email,''),
    'senderPhone', coalesce(v_phone,''),
    'subjectLine', coalesce(v_subject,'')
  );

  delete from private.site_form_rate_limits
  where window_started_at < v_window - interval '1 day';
  insert into private.site_form_rate_limits(project_id, window_started_at, request_count)
  values (v_project_id, v_window, 1)
  on conflict (project_id, window_started_at)
  do update set request_count = private.site_form_rate_limits.request_count + 1
  where private.site_form_rate_limits.request_count < 10
  returning request_count into v_request_count;
  if v_request_count is null then
    raise exception 'site_form_rate_limited' using errcode = 'P0001';
  end if;

  insert into public.site_form_submissions(
    project_id, site_version_id, owner_user_id, privacy_config_version_id,
    form_id, form_version, form_title_snapshot, answers_snapshot,
    summary_snapshot, consent_choices, submission_key, expires_at, retention_anchor_pending
  ) values (
    v_project_id, v_version_id, v_owner, v_privacy.id,
    v_form ->> 'formId', v_form ->> 'formVersion', v_form ->> 'title',
    v_answers, v_summary, v_choices, v_submission_key, v_expires_at, v_requires_manual_anchor
  )
  on conflict (project_id, submission_key) do nothing
  returning id into v_submission_id;

  if v_submission_id is null then
    select * into v_existing from public.site_form_submissions existing
    where existing.project_id = v_project_id and existing.submission_key = v_submission_key;
    if not found or v_existing.site_version_id <> v_version_id
       or v_existing.privacy_config_version_id <> v_privacy.id
       or v_existing.form_id <> v_form ->> 'formId'
       or v_existing.form_version <> v_form ->> 'formVersion'
       or v_existing.answers_snapshot <> v_answers
       or v_existing.consent_choices <> v_choices then
      raise exception 'site_form_idempotency_conflict' using errcode = '22023';
    end if;
    return v_existing.id;
  end if;

  return v_submission_id;
end;
$function$;

create or replace function public.submit_site_form(
  p_slug text,
  p_submission jsonb
) returns uuid
language sql
security invoker
set search_path = 'public', 'pg_temp'
as $function$
  select private.submit_site_form_internal(p_slug, p_submission)
$function$;

revoke all on function private.submit_site_form_internal(text,jsonb) from public, anon, authenticated;
grant execute on function private.submit_site_form_internal(text,jsonb) to anon, authenticated;
revoke all on function public.submit_site_form(text,jsonb) from public;
grant execute on function public.submit_site_form(text,jsonb) to anon, authenticated;

-- Extend the public read RPC with privacy snapshots for the active immutable version.
-- Public page read remains gated by the same canonical predicate as the asset proxy.
drop function public.get_published_site(text);
create function public.get_published_site(p_slug text)
returns table(
  project_id uuid,
  project_name text,
  document jsonb,
  published_at timestamptz,
  privacy_configs jsonb
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    project.id,
    project.name,
    version.document,
    publication.published_at,
    coalesce((
      select jsonb_object_agg(
        privacy.form_id || '@' || privacy.form_version,
        privacy.config_snapshot
      )
      from public.site_privacy_config_versions as privacy
      where privacy.project_id = project.id
        and privacy.site_version_id = version.id
        and privacy.owner_user_id = project.owner_user_id
    ), '{}'::jsonb)
  from public.site_projects as project
  join public.site_publications as publication
    on publication.project_id = project.id
   and publication.owner_user_id = project.owner_user_id
   and publication.is_published is true
  join public.site_versions as version
    on version.id = publication.version_id
   and version.project_id = project.id
   and version.owner_user_id = project.owner_user_id
  where project.slug = pg_catalog.lower(pg_catalog.btrim(p_slug))
    and project.status = 'published'
    and public.site_project_has_public_entitlement(project.id)
  limit 1
$function$;
revoke all on function public.get_published_site(text)
  from public, anon, authenticated, service_role;
grant execute on function public.get_published_site(text)
  to anon, authenticated;


-- Apply the canonical public entitlement predicate to both legacy enquiry and
-- structured form submissions. SECURITY DEFINER trigger helper, fixed path.
create or replace function private.enforce_site_submission_entitlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1
      from public.site_projects as project
      join public.site_publications as publication
        on publication.project_id = project.id
       and publication.owner_user_id = project.owner_user_id
       and publication.is_published is true
     where project.id = new.project_id
       and project.owner_user_id = new.owner_user_id
       and project.status = 'published'
       and public.site_project_has_public_entitlement(project.id)
  ) then
    raise exception 'site_not_available' using errcode = 'P0002';
  end if;
  return new;
end;
$function$;

revoke all on function private.enforce_site_submission_entitlement()
  from public, anon, authenticated, service_role;

drop trigger if exists site_enquiries_entitlement_gate on public.site_enquiries;
create trigger site_enquiries_entitlement_gate
before insert on public.site_enquiries
for each row execute function private.enforce_site_submission_entitlement();

drop trigger if exists site_form_submissions_entitlement_gate on public.site_form_submissions;
create trigger site_form_submissions_entitlement_gate
before insert on public.site_form_submissions
for each row execute function private.enforce_site_submission_entitlement();

commit;
