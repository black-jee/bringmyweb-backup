-- Proposed Testing001-only guard. Preserve draft privacy lookup and all existing entitlement, privacy, rate and storage logic.
-- Public submission only: exclude disabled form sections and WhatsApp-only BioStudio.
create function private.site_active_submission_form_document(p_document jsonb)
returns jsonb language sql immutable security invoker set search_path='' as $$
 select case when p_document#>>'{metadata,templatePackageId}'='tpl_biostudio_v1'
              or jsonb_typeof(p_document->'sections') is distinct from 'array'
             then null
             else jsonb_set(p_document,'{sections}',coalesce((
               select jsonb_agg(section order by ord)
               from jsonb_array_elements(p_document->'sections') with ordinality as x(section,ord)
               where section->'enabled' is distinct from 'false'::jsonb
             ),'[]'::jsonb))
        end
$$;
revoke all on function private.site_active_submission_form_document(jsonb) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.submit_site_enquiry_internal(p_slug text, p_sender_name text, p_sender_email text, p_sender_phone text, p_message text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  -- BioStudio is WhatsApp-only, even for direct legacy RPC calls.
  -- Use the authoritative published version, not browser-supplied template metadata.
  if exists (
    select 1 from public.site_versions version
    where version.id = v_version_id
      and version.project_id = v_project_id
      and version.document #>> '{metadata,templatePackageId}' = 'tpl_biostudio_v1'
  ) then
    raise exception 'site_enquiry_not_available' using errcode = '22023';
  end if;

  -- SkillBridge accepts legacy enquiries only while a mapped form is enabled in the published version.
  if exists (
    select 1 from public.site_versions version
    where version.id = v_version_id
      and version.document #>> '{metadata,templatePackageId}' = 'tpl_skillbridge_education_v1'
      and not exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(version.document->'sections')='array' then version.document->'sections' else '[]'::jsonb end) section
        where section->'enabled' is distinct from 'false'::jsonb
          and (section->>'type'='enquiry_form'
            or (section->>'type'='universal_form'
              and (section#>'{props,formConfig}' is null or section#>'{props,formConfig}'='null'::jsonb)
              and section#>>'{props,formId}' in ('contact.basic','inquiry.general')
              and section#>>'{props,formVersion}'='1'))
      )
  ) then
    raise exception 'site_enquiry_not_available' using errcode='22023';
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
$function$
;
CREATE OR REPLACE FUNCTION private.submit_site_form_internal(p_slug text, p_submission jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    (select private.site_active_submission_form_document(version.document) from public.site_versions version where version.id = v_version_id),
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
$function$
;
