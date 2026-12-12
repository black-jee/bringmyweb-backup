-- Run ONLY inside the existing catalog fixture transaction before rollback.
-- Actual five catalog functions; exact privacy/rate columns and constraints;
-- synthetic parent rows, payment evidence, auth claims. Not a full hosted replay.
do $$begin
 if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999 or to_regclass('private.fixture_payment_proofs') is null then raise exception 'Disposable catalog parent required';end if;
end$$;
alter table public.site_privacy_config_versions add column project_id uuid,add column site_version_id uuid,add column owner_user_id uuid,add column form_id text,add column form_version text,add column notice_version text,add column config_snapshot jsonb,add column config_hash text,add column created_at timestamptz not null default now();
alter table public.site_privacy_config_versions alter column id set default gen_random_uuid();
update public.site_privacy_config_versions set project_id='20000000-0000-4000-8000-000000000001',site_version_id='30000000-0000-4000-8000-000000000001',owner_user_id='10000000-0000-4000-8000-000000000002',form_id='"contact-form"'::jsonb#>>'{}',form_version='"1.0.0"'::jsonb#>>'{}',notice_version='1.0.0',config_snapshot='{"contract":"dimw.site-privacy","contractVersion":"1.0.0","noticeVersion":"1.0.0","dataFiduciary":{"name":"Fixture school","contactEmail":"privacy@example.test","grievanceEmail":"grievance@example.test"},"privacyPolicyUrl":"https://example.test/privacy","rightsInstructions":"Contact the fixture privacy team.","recipientCategories":["Website owner"],"purposes":[{"purposeId":"respond_to_enquiry","title":"Respond","description":"Respond to your request.","kind":"service","processingGround":"consent","retention":{"anchor":"submitted_at","days":120}},{"purposeId":"marketing_updates","title":"Updates","description":"Optional updates.","kind":"marketing","processingGround":"consent","retention":{"anchor":"submitted_at","days":90}}],"fieldPurposeMap":{"full_name":"respond_to_enquiry","email":"respond_to_enquiry","phone":"respond_to_enquiry","subject":"respond_to_enquiry","message":"respond_to_enquiry"},"intendedAudience":"adults","highRiskProcessing":false,"ownerReviewedProcessingGrounds":true,"ownerApprovedAt":"2026-01-01T00:00:00Z"}'::jsonb,config_hash='synthetic-fixture-hash';
alter table public.site_privacy_config_versions alter column project_id set not null,alter column site_version_id set not null,alter column owner_user_id set not null,alter column form_id set not null,alter column form_version set not null,alter column notice_version set not null,alter column config_snapshot set not null,alter column config_hash set not null;
alter table public.site_privacy_config_versions add constraint site_privacy_config_versions_config_snapshot_check check(jsonb_typeof(config_snapshot)='object'),add constraint site_privacy_config_versions_owner_user_id_fkey foreign key(owner_user_id) references auth.users(id) on delete cascade,add constraint site_privacy_config_versions_project_id_fkey foreign key(project_id) references public.site_projects(id) on delete cascade,add constraint site_privacy_config_versions_site_version_id_fkey foreign key(site_version_id) references public.site_versions(id) on delete cascade,add constraint site_privacy_config_versions_site_version_id_form_id_form_v_key unique(site_version_id,form_id,form_version);
create table private.site_form_rate_limits(project_id uuid not null references public.site_projects(id) on delete cascade,window_started_at timestamptz not null,request_count integer not null default 1 check(request_count between 1 and 10),primary key(project_id,window_started_at));
CREATE OR REPLACE FUNCTION private.site_active_submission_form_document(p_document jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select case when p_document#>>'{metadata,templatePackageId}'='tpl_biostudio_v1'
              or jsonb_typeof(p_document->'sections') is distinct from 'array'
             then null
             else jsonb_set(p_document,'{sections}',coalesce((
               select jsonb_agg(section order by ord)
               from jsonb_array_elements(p_document->'sections') with ordinality as x(section,ord)
               where section->'enabled' is distinct from 'false'::jsonb
             ),'[]'::jsonb))
        end
$function$;
CREATE OR REPLACE FUNCTION private.site_form_definition(p_document jsonb, p_form_id text, p_form_version text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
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
CREATE OR REPLACE FUNCTION private.validate_site_form_privacy_config(p_config jsonb, p_form jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.submit_site_form(p_slug text, p_submission jsonb)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select private.submit_site_form_internal(p_slug, p_submission)
$function$;
-- Exact public wrapper is invoker and internal definer; anonymous submission is intended.
-- Reproduce observed function ACLs, including default-PUBLIC revocation.
revoke all on function private.site_active_submission_form_document(jsonb),private.site_form_definition(jsonb,text,text),private.validate_site_form_privacy_config(jsonb,jsonb),private.submit_site_form_internal(text,jsonb),public.submit_site_form(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.submit_site_form(text,jsonb),private.submit_site_form_internal(text,jsonb) to anon,authenticated;
grant execute on function public.submit_site_form(text,jsonb) to service_role;
-- Reproduce observed snapshot and rate-table privileges/policies. Parent
-- publication relation and its ACL/RLS are still synthetic in this replay.
alter table public.site_privacy_config_versions enable row level security;
revoke all on public.site_privacy_config_versions from public,anon,authenticated,service_role;
grant select on public.site_privacy_config_versions to anon,authenticated;
create policy "owners read published privacy snapshots" on public.site_privacy_config_versions for select to authenticated using(owner_user_id=(select auth.uid()));
create policy "public reads only active publication privacy snapshots" on public.site_privacy_config_versions for select to anon,authenticated using(exists(select 1 from public.site_publications publication where publication.project_id=site_privacy_config_versions.project_id and publication.version_id=site_privacy_config_versions.site_version_id and publication.is_published=true and public.site_project_has_public_entitlement(publication.project_id)));
alter table private.site_form_rate_limits enable row level security;
revoke all on private.site_form_rate_limits from public,anon,authenticated,service_role;
do $acl$ begin
 if not has_function_privilege('anon','public.submit_site_form(text,jsonb)','EXECUTE') or not has_function_privilege('authenticated','private.submit_site_form_internal(text,jsonb)','EXECUTE') or not has_function_privilege('service_role','public.submit_site_form(text,jsonb)','EXECUTE') or has_function_privilege('service_role','private.submit_site_form_internal(text,jsonb)','EXECUTE') then raise exception 'Structured RPC ACL mismatch';end if;
 if has_function_privilege('anon','private.site_form_definition(jsonb,text,text)','EXECUTE') or has_function_privilege('authenticated','private.validate_site_form_privacy_config(jsonb,jsonb)','EXECUTE') or has_function_privilege('service_role','private.site_active_submission_form_document(jsonb)','EXECUTE') then raise exception 'Private helper ACL mismatch';end if;
 if has_table_privilege('anon','private.site_form_rate_limits','SELECT') or has_table_privilege('authenticated','private.site_form_rate_limits','SELECT') or has_table_privilege('service_role','private.site_form_rate_limits','SELECT') then raise exception 'Rate table exposed';end if;
end $acl$;
update public.site_versions set document='{"metadata":{"templatePackageId":"tpl_skillbridge_education_v1"},"sections":[{"id":"fixture-form","type":"universal_form","enabled":true,"props":{"formConfig":{"contractVersion":"1.0.0","formId":"contact-form","formVersion":"1.0.0","title":"Get in Touch","description":"Have a question or want to work together? Send us a message and we will get back to you soon.","category":"general","disclosureNotice":null,"visualTheme":{"surface":"#FAF8F5","cardSurface":"#FFFFFF","accentPrimary":"#6366F1","accentSoft":"#EDE9FE","borderRadius":"16px"},"fields":[{"fieldId":"full_name","type":"text","label":"Full Name","placeholder":"e.g. Aarav Sharma","helperText":null,"required":true,"validation":{"minLength":2,"maxLength":100},"display":{"width":"full","order":1,"autocomplete":"name"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":false,"canRemove":false,"canEditOptions":false}},{"fieldId":"email","type":"email","label":"Email Address","placeholder":"you@example.com","helperText":null,"required":true,"validation":{"format":"email","maxLength":254},"display":{"width":"half","order":2,"autocomplete":"email"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}},{"fieldId":"phone","type":"phone","label":"Phone Number","placeholder":"+91 98765 43210","helperText":"Optional — helpful if you prefer a quick call.","required":false,"validation":{"format":"e164_or_local_phone","minLength":7,"maxLength":22},"display":{"width":"half","order":3,"autocomplete":"tel"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}},{"fieldId":"subject","type":"text","label":"Subject","placeholder":"What is this regarding?","helperText":null,"required":false,"validation":{"minLength":2,"maxLength":140},"display":{"width":"full","order":4,"autocomplete":null},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}},{"fieldId":"message","type":"textarea","label":"Message","placeholder":"Write your message here...","helperText":null,"required":true,"validation":{"minLength":5,"maxLength":2000},"display":{"width":"full","order":5,"rows":4,"autocomplete":null},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":false,"canRemove":false,"canEditOptions":false}}],"approvedFieldPool":[{"fieldId":"full_name","type":"text","label":"Full Name","placeholder":"e.g. Aarav Sharma","helperText":null,"required":true,"validation":{"minLength":2,"maxLength":100},"display":{"width":"full","order":1,"autocomplete":"name"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":false,"canRemove":false,"canEditOptions":false}},{"fieldId":"email","type":"email","label":"Email Address","placeholder":"you@example.com","helperText":null,"required":true,"validation":{"format":"email","maxLength":254},"display":{"width":"half","order":2,"autocomplete":"email"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}},{"fieldId":"phone","type":"phone","label":"Phone Number","placeholder":"+91 98765 43210","helperText":"Optional — helpful if you prefer a quick call.","required":false,"validation":{"format":"e164_or_local_phone","minLength":7,"maxLength":22},"display":{"width":"half","order":3,"autocomplete":"tel"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}},{"fieldId":"subject","type":"text","label":"Subject","placeholder":"What is this regarding?","helperText":null,"required":false,"validation":{"minLength":2,"maxLength":140},"display":{"width":"full","order":4,"autocomplete":null},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}},{"fieldId":"message","type":"textarea","label":"Message","placeholder":"Write your message here...","helperText":null,"required":true,"validation":{"minLength":5,"maxLength":2000},"display":{"width":"full","order":5,"rows":4,"autocomplete":null},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":false,"canRemove":false,"canEditOptions":false}},{"fieldId":"company_name","type":"text","label":"Company / Organization","placeholder":"Your business name (optional)","helperText":null,"required":false,"validation":{"minLength":1,"maxLength":120},"display":{"width":"full","order":6,"autocomplete":"organization"},"editing":{"canEditLabel":true,"canEditPlaceholder":true,"canToggleRequired":true,"canRemove":true,"canEditOptions":false}}],"editingPolicy":{"allowTitleEdit":true,"allowDescriptionEdit":true,"allowSubmitLabelEdit":true,"allowFieldReorder":true,"allowAddFromPool":true,"allowRemoveFields":true,"minimumActiveFields":3,"lockedFieldIds":["full_name","message"],"conditionalContactRequirement":{"atLeastOneOf":["email","phone"],"errorMessage":"Keep at least Email Address or Phone Number enabled so visitors can be reached."}},"submitButtonLabel":"Send Message","submissionAdapter":{"adapterId":"dimw.unified.submission","adapterVersion":"1.0.0","inboxRouting":{"primarySubjectFieldId":"subject","senderNameFieldId":"full_name","senderEmailFieldId":"email","senderPhoneFieldId":"phone"},"legacyFallbackMode":"dual_write_compatible"},"successMessage":{"headline":"Message received","body":"Thank you for reaching out. We have received your message and will reply soon."}}}}]}'::jsonb where id='30000000-0000-4000-8000-000000000001';
select set_config('fixture.structured_envelope','{"adapterId":"dimw.unified.submission","adapterVersion":"1.0.0","submissionId":"structured-fixture-001","formId":"contact-form","formVersion":"1.0.0","privacyNoticeVersion":"1.0.0","privacyChoices":{"respond_to_enquiry":true},"answers":[{"fieldId":"full_name","fieldType":"text","value":" Fixture visitor "},{"fieldId":"email","fieldType":"email","value":"VISITOR+FIXTURE@example.test"},{"fieldId":"phone","fieldType":"phone","value":""},{"fieldId":"subject","fieldType":"text","value":"Fixture subject"},{"fieldId":"message","fieldType":"textarea","value":"Fixture structured message"}]}'::jsonb::text,true);
set local role anon;
do $consent$ declare e jsonb:=current_setting('fixture.structured_envelope')::jsonb; bad jsonb; expected text; msg text; a uuid;b uuid; begin
 for bad,expected in select * from (values
 (e-'privacyChoices','site_form_required_consent_missing'),
 (jsonb_set(e,'{privacyChoices,respond_to_enquiry}','false'),'site_form_required_consent_missing'),
 (jsonb_set(e,'{privacyChoices,unknown}','true'),'site_form_privacy_choices_invalid'),
 (jsonb_set(e,'{privacyChoices,marketing_updates}','"yes"'),'site_form_privacy_choices_invalid'),
 (jsonb_set(e,'{privacyNoticeVersion}','"0.0.1"'),'site_form_privacy_version_mismatch'),
 (jsonb_set(e,'{answers,1,value}','"invalid@example"'),'site_form_field_invalid')
 ) cases(payload,error_message) loop
  begin perform public.submit_site_form('fixture-learning',bad);raise exception 'Rejected consent/answer accepted: %',expected;
  exception when invalid_parameter_value then get stacked diagnostics msg=message_text;if msg<>expected then raise exception 'Wrong rejection: %, expected %',msg,expected;end if;end;
 end loop;
 a:=public.submit_site_form('fixture-learning',e);
 b:=public.submit_site_form('fixture-learning',e);
 if a is null or a is distinct from b then raise exception 'Identical retry did not reuse submission';end if;
 begin perform public.submit_site_form('fixture-learning',jsonb_set(e,'{privacyChoices,marketing_updates}','true'));raise exception 'Changed consent reused key';exception when invalid_parameter_value then get stacked diagnostics msg=message_text;if msg<>'site_form_idempotency_conflict' then raise exception 'Wrong conflict %',msg;end if;end;
end $consent$;
reset role;
do $stored$ begin
 if (select count(*) from public.site_form_submissions where submission_key='structured-fixture-001')<>1 then raise exception 'Expected exactly one accepted submission';end if;
 if not exists(select 1 from public.site_form_submissions where submission_key='structured-fixture-001' and owner_user_id='10000000-0000-4000-8000-000000000002' and project_id='20000000-0000-4000-8000-000000000001' and consent_choices='{"respond_to_enquiry":true,"marketing_updates":false}' and summary_snapshot->>'senderEmail'='visitor+fixture@example.test' and expires_at between now()+interval '89 days' and now()+interval '91 days' and not retention_anchor_pending) then raise exception 'Stored normalized answers, consent or retention mismatch';end if;
 if (select coalesce(sum(request_count),0) from private.site_form_rate_limits)<>1 then raise exception 'Retry or rejection consumed rate budget';end if;
end $stored$;
update public.site_privacy_config_versions set config_snapshot=jsonb_set(config_snapshot,'{purposes,0,retention,anchor}','"closed_at"');
set local role anon;
do $$declare e jsonb:=current_setting('fixture.structured_envelope')::jsonb;begin perform public.submit_site_form('fixture-learning',jsonb_set(e,'{submissionId}','"structured-fixture-manual"'));end$$;
reset role;
do $$begin if not exists(select 1 from public.site_form_submissions where submission_key='structured-fixture-manual' and retention_anchor_pending and expires_at is null) then raise exception 'Manual retention anchor missing';end if;end$$;
update public.site_billing_accounts set billing_period_end=now()-interval '1 day' where project_id='20000000-0000-4000-8000-000000000001';
set local role anon;
do $$declare e jsonb:=current_setting('fixture.structured_envelope')::jsonb;begin
 begin perform public.submit_site_form('fixture-learning',jsonb_set(e,'{submissionId}','"structured-fixture-expired"'));raise exception 'Expired structured submission accepted';exception when sqlstate 'P0002' then null;end;
end$$;
reset role;
do $$begin if (select coalesce(sum(request_count),0) from private.site_form_rate_limits)<>2 or (select count(*) from public.site_form_submissions where submission_key like 'structured-fixture-%')<>2 then raise exception 'Denied submission changed rows or rate budget';end if;end$$;
\echo STRUCTURED_RPC_CONSENT_AND_RETENTION_PASSED

-- Preserve the earlier expiry/retention assertions. Restore only synthetic
-- entitlement and account state to exercise the newly submitted inbox row.
update public.site_billing_accounts set billing_period_end=now()+interval '1 day' where project_id='20000000-0000-4000-8000-000000000001';
select set_config('fixture.structured_document',(select document::text from public.site_versions where id='30000000-0000-4000-8000-000000000001'),true);
update public.site_versions set document=jsonb_set(document,'{sections,0,enabled}','false') where id='30000000-0000-4000-8000-000000000001';
set local role anon;
do $disabled$ begin
 begin perform public.submit_site_form('fixture-learning',jsonb_set(current_setting('fixture.structured_envelope')::jsonb,'{submissionId}','"structured-disabled-003"'));raise exception 'Disabled structured form accepted';exception when invalid_parameter_value then if sqlerrm<>'site_form_not_available' then raise;end if;end;
end $disabled$;
reset role;
update public.site_versions set document=jsonb_set(current_setting('fixture.structured_document')::jsonb,'{metadata,templatePackageId}','"tpl_biostudio_v1"'),package_id='tpl_biostudio_v1' where id='30000000-0000-4000-8000-000000000001';
set local role anon;
do $bio$ begin
 begin perform public.submit_site_form('fixture-learning',jsonb_set(current_setting('fixture.structured_envelope')::jsonb,'{submissionId}','"structured-bio-004"'));raise exception 'BioStudio structured form accepted';exception when invalid_parameter_value then if sqlerrm<>'site_form_not_available' then raise;end if;end;
end $bio$;
reset role;
update public.site_versions set document=current_setting('fixture.structured_document')::jsonb,package_id='tpl_skillbridge_education_v1' where id='30000000-0000-4000-8000-000000000001';
-- The original scoped fixture already checked synthetic deletion-pending denial.
-- Temporarily restore that synthetic actor, then repeat against actual RPC rows.
delete from private.account_deletion_jobs where user_id='10000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000003',true);
do $foreign$ declare n int;begin
 if exists(select 1 from public.site_form_submissions where submission_key='structured-fixture-001') then raise exception 'Actual RPC row leaked cross-owner';end if;
 update public.site_form_submissions set status='archived' where submission_key='structured-fixture-001';get diagnostics n=row_count;if n<>0 then raise exception 'Foreign RPC row mutation accepted';end if;
end $foreign$;
select set_config('fixture.actor','10000000-0000-4000-8000-000000000002',true);
do $owner$ declare n int;begin
 if not exists(select 1 from public.site_form_submissions where submission_key='structured-fixture-001' and status='unread') then raise exception 'Actual owner inbox row absent';end if;
 update public.site_form_submissions set status='read' where submission_key='structured-fixture-001';get diagnostics n=row_count;if n<>1 then raise exception 'Owner RPC row status update failed';end if;
 begin update public.site_form_submissions set summary_snapshot='{}' where submission_key='structured-fixture-001';raise exception 'Owner answer rewrite accepted';exception when insufficient_privilege then null;end;
end $owner$;
reset role;
insert into private.account_deletion_jobs values('10000000-0000-4000-8000-000000000002');
set local role authenticated;
do $inactive$ begin
 if exists(select 1 from public.site_form_submissions where submission_key='structured-fixture-001') then raise exception 'Deletion-pending RPC row visible';end if;
 update public.site_form_submissions set status='archived' where submission_key='structured-fixture-001';if found then raise exception 'Deletion-pending RPC row mutable';end if;
end $inactive$;
reset role;
do $unchanged$ begin
 if (select coalesce(sum(request_count),0) from private.site_form_rate_limits)<>2 or (select count(*) from public.site_form_submissions where submission_key like 'structured-fixture-%')<>2 then raise exception 'Disabled/BioStudio attempt changed rows or rate budget';end if;
 if (select status from public.site_form_submissions where submission_key='structured-fixture-001')<>'read' then raise exception 'Actual inbox status isolation failed';end if;
end $unchanged$;
\echo STRUCTURED_RPC_VISIBILITY_OWNER_AND_ACL_PASSED

-- Scoped actual version write / deletion triggers from read-only Testing001 metadata.
-- No publication trial/acceptance trigger here: their remaining dependency trees
-- require separate exact replay. All changes occur inside a disposable savepoint.
savepoint version_write_trigger_replay;
reset role;
create table private.site_r2_asset_reservations(
 project_id uuid not null,asset_id text not null check(asset_id ~ '^ast_[A-Za-z0-9_-]{4,64}$'),
 owner_user_id uuid not null,reserved_bytes bigint not null check(reserved_bytes between 1 and 3145728),
 state text not null default 'reserved' check(state in ('reserved','stored','quarantined')),
 cleanup_claim uuid,created_at timestamptz not null default now(),stored_at timestamptz,primary key(project_id,asset_id));
alter table private.site_r2_asset_reservations enable row level security;
revoke all on private.site_r2_asset_reservations from public,anon,authenticated,service_role;
grant select,insert,update,delete on private.site_r2_asset_reservations to service_role;
create table private.site_test_payment_lane_settings(
 singleton boolean primary key default true check(singleton is true),enabled boolean not null default false,
 fixture_project_id uuid references public.site_projects(id) on delete restrict,fixture_owner_user_id uuid,updated_at timestamptz not null default now(),
 check((fixture_project_id is null and fixture_owner_user_id is null) or (fixture_project_id is not null and fixture_owner_user_id is not null)));
alter table private.site_test_payment_lane_settings enable row level security;
revoke all on private.site_test_payment_lane_settings from public,anon,authenticated,service_role;
create table public.site_privacy_draft_configs(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.site_projects(id) on delete cascade,owner_user_id uuid not null references auth.users(id) on delete cascade,
 form_id text not null check(form_id ~ '^[a-z][a-z0-9-]{1,39}$'),form_version text not null check(form_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),config jsonb not null check(jsonb_typeof(config)='object'),
 updated_at timestamptz not null default now(),unique(project_id,form_id,form_version));
alter table public.site_privacy_draft_configs enable row level security;
revoke all on public.site_privacy_draft_configs from public,anon,authenticated,service_role;
grant select on public.site_privacy_draft_configs to authenticated;
create policy "owners read their draft privacy configurations" on public.site_privacy_draft_configs for select to authenticated using(owner_user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION private.site_r2_document_refs(p_doc jsonb, p_depth integer DEFAULT 0)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare ids text[]:='{}'; sub text[]; item record; child jsonb; value text;
begin
 if p_doc is null or p_depth is null or p_depth<0 or p_depth>32
  or octet_length(p_doc::text)>2097152 then return null; end if;
 if jsonb_typeof(p_doc)='object' then
  for item in select e.key,e.value from jsonb_each(p_doc) e loop
   child:=item.value;
   if item.key~*'asset_?id$' and jsonb_typeof(child)='string' then
    value:=child#>>'{}';
    if left(value,7)='ast_r2_' then
     if value !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' then return null; end if;
     ids:=array_append(ids,value);
    end if;
   elsif item.key='treeJson' and jsonb_typeof(child)='string' then
    begin child:=(child#>>'{}')::jsonb; exception when others then return null; end;
    sub:=private.site_r2_document_refs(child,p_depth+1);
    if sub is null then return null; end if;
    ids:=ids||sub;
   elsif jsonb_typeof(child) in ('object','array') then
    sub:=private.site_r2_document_refs(child,p_depth+1);
    if sub is null then return null; end if;
    ids:=ids||sub;
   end if;
   if cardinality(ids)>1000 then return null; end if;
  end loop;
 elsif jsonb_typeof(p_doc)='array' then
  for child in select e.value from jsonb_array_elements(p_doc) e loop
   sub:=private.site_r2_document_refs(child,p_depth+1);
   if sub is null then return null; end if;
   ids:=ids||sub;
   if cardinality(ids)>1000 then return null; end if;
  end loop;
 end if;
 return array(select distinct x from unnest(ids) x order by x);
end $function$;
revoke all on function private.site_r2_document_refs(jsonb,integer) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.guard_site_r2_document_refs()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ids text[]; asset text;
begin
 ids:=private.site_r2_document_refs(new.document);
 if ids is null then raise exception 'site_r2_reference_document_uncertain' using errcode='22023'; end if;
 if cardinality(ids)=0 then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'site_r2_reference_isolation_required' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-r2-document-v1:'||new.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=new.project_id and p.owner_user_id=new.owner_user_id) then
  raise exception 'site_r2_reference_unavailable' using errcode='42501'; end if;
 foreach asset in array ids loop
  perform 1 from private.site_r2_asset_reservations r
   where r.project_id=new.project_id and r.asset_id=asset and r.owner_user_id=new.owner_user_id
    and r.state='stored' and r.cleanup_claim is null for share;
  if not found then raise exception 'site_r2_reference_unavailable' using errcode='42501'; end if;
 end loop;
 return new;
end $function$;
revoke all on function private.guard_site_r2_document_refs() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.enforce_site_form_privacy_publish_gate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
revoke all on function private.enforce_site_form_privacy_publish_gate() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.snapshot_site_form_privacy()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
revoke all on function private.snapshot_site_form_privacy() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.detach_site_test_payment_fixture_before_project_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update private.site_test_payment_lane_settings
     set fixture_owner_user_id = null,
         fixture_project_id = null
   where fixture_project_id = old.id;

  return old;
end;
$function$;
revoke all on function private.detach_site_test_payment_fixture_before_project_delete() from public,anon,authenticated,service_role;
create trigger guard_site_r2_version_refs before insert or update of document,project_id,owner_user_id on public.site_versions for each row execute function private.guard_site_r2_document_refs();
create trigger site_versions_privacy_publish_gate before insert on public.site_versions for each row execute function private.enforce_site_form_privacy_publish_gate();
create trigger site_versions_privacy_snapshot after insert on public.site_versions for each row execute function private.snapshot_site_form_privacy();
create trigger detach_site_test_payment_fixture_before_project_delete before delete on public.site_projects for each row execute function private.detach_site_test_payment_fixture_before_project_delete();

do $writeproof$ declare
 p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';other uuid:='10000000-0000-4000-8000-000000000003';
 newv uuid:='31000000-0000-4000-8000-000000000001';pv uuid:='31000000-0000-4000-8000-000000000002';delp uuid:='21000000-0000-4000-8000-000000000001';
 doc jsonb:=current_setting('fixture.structured_document')::jsonb;conf jsonb;fid text;fver text;asset text:='ast_r2_fixture123';
begin
 select config_snapshot into strict conf from public.site_privacy_config_versions where site_version_id='30000000-0000-4000-8000-000000000001';
 fid:=doc#>>'{sections,0,props,formConfig,formId}';fver:=doc#>>'{sections,0,props,formConfig,formVersion}';
 if fid is null or fver is null then raise exception 'Structured document identity absent';end if;
 -- Confirm the actual R2 parser denies malformed imported tree JSON and IDs.
 if private.site_r2_document_refs('{"treeJson":"not-json"}') is not null or private.site_r2_document_refs('{"imageAssetId":"ast_r2_bad!"}') is not null then raise exception 'Uncertain R2 document accepted';end if;
 if private.site_r2_document_refs(jsonb_build_object('imageAssetId',asset,'items',jsonb_build_array(jsonb_build_object('asset_id',asset)))) is distinct from array[asset] then raise exception 'R2 reference identity/dedup mismatch';end if;
 -- Use a non-form document to exercise storage write guard independently.
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(newv,p,u,2,'tpl_skillbridge_education_v1','1.0.0',1,jsonb_build_object('sections',jsonb_build_array(),'imageAssetId',asset));
  raise exception 'Unreserved R2 asset accepted';
 exception when insufficient_privilege then if sqlerrm<>'site_r2_reference_unavailable' then raise;end if;end;
 insert into private.site_r2_asset_reservations(project_id,asset_id,owner_user_id,reserved_bytes,state) values(p,asset,other,100,'stored');
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(newv,p,u,2,'tpl_skillbridge_education_v1','1.0.0',1,jsonb_build_object('sections',jsonb_build_array(),'imageAssetId',asset));
  raise exception 'Foreign R2 asset accepted';
 exception when insufficient_privilege then if sqlerrm<>'site_r2_reference_unavailable' then raise;end if;end;
 update private.site_r2_asset_reservations set owner_user_id=u,cleanup_claim=gen_random_uuid() where project_id=p and asset_id=asset;
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(newv,p,u,2,'tpl_skillbridge_education_v1','1.0.0',1,jsonb_build_object('sections',jsonb_build_array(),'imageAssetId',asset));
  raise exception 'Cleanup-claimed R2 asset accepted';
 exception when insufficient_privilege then if sqlerrm<>'site_r2_reference_unavailable' then raise;end if;end;
 update private.site_r2_asset_reservations set cleanup_claim=null,state='reserved' where project_id=p and asset_id=asset;
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(newv,p,u,2,'tpl_skillbridge_education_v1','1.0.0',1,jsonb_build_object('sections',jsonb_build_array(),'imageAssetId',asset));
  raise exception 'Unstored R2 asset accepted';
 exception when insufficient_privilege then if sqlerrm<>'site_r2_reference_unavailable' then raise;end if;end;
 update private.site_r2_asset_reservations set state='stored',stored_at=now() where project_id=p and asset_id=asset;
 insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(newv,p,u,2,'tpl_skillbridge_education_v1','1.0.0',1,jsonb_build_object('sections',jsonb_build_array(),'imageAssetId',asset));
 if not exists(select 1 from public.site_versions where id=newv and document->>'imageAssetId'=asset) then raise exception 'Stored exact R2 asset not retained';end if;
 begin
  update public.site_versions set document=jsonb_set(document,'{imageAssetId}','"ast_r2_bad!"') where id=newv;
  raise exception 'Malformed R2 update accepted';
 exception when invalid_parameter_value then if sqlerrm<>'site_r2_reference_document_uncertain' then raise;end if;end;
 -- The actual privacy publish gate must reject absent or foreign approvals.
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(pv,p,u,3,'tpl_skillbridge_education_v1','1.0.0',1,doc);
  raise exception 'Unapproved structured publication accepted';
 exception when invalid_parameter_value then if sqlerrm<>'site_privacy_approval_required' then raise;end if;end;
 insert into public.site_privacy_draft_configs(project_id,owner_user_id,form_id,form_version,config) values(p,other,fid,fver,conf);
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(pv,p,u,3,'tpl_skillbridge_education_v1','1.0.0',1,doc);
  raise exception 'Foreign privacy approval accepted';
 exception when invalid_parameter_value then if sqlerrm<>'site_privacy_approval_required' then raise;end if;end;
 update public.site_privacy_draft_configs set owner_user_id=u,config='{}' where project_id=p;
 begin
  insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(pv,p,u,3,'tpl_skillbridge_education_v1','1.0.0',1,doc);
  raise exception 'Invalid privacy approval accepted';
 exception when invalid_parameter_value then null;end;
 if exists(select 1 from public.site_versions where id=pv) or exists(select 1 from public.site_privacy_config_versions where site_version_id=pv) then raise exception 'Failed publication left a row';end if;
 update public.site_privacy_draft_configs set config=conf where project_id=p;
 insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(pv,p,u,3,'tpl_skillbridge_education_v1','1.0.0',1,doc);
 if (select count(*) from public.site_privacy_config_versions where site_version_id=pv and owner_user_id=u and project_id=p and form_id=fid and form_version=fver and config_snapshot=conf and config_hash=md5(conf::text) and notice_version=conf->>'noticeVersion')<>1 then raise exception 'Privacy snapshot binding mismatch';end if;
 update public.site_privacy_draft_configs set config=jsonb_set(config,'{noticeVersion}','"9.9.9"') where project_id=p;
 if not exists(select 1 from public.site_privacy_config_versions where site_version_id=pv and config_snapshot=conf and config_hash=md5(conf::text)) then raise exception 'Historical privacy snapshot changed';end if;
 -- Deletion trigger clears only the matching disposable payment fixture link.
 insert into public.site_projects(id,owner_user_id,slug,status,name) values(delp,u,'fixture-delete-trigger','draft','Fixture deletion');
 insert into private.site_test_payment_lane_settings(singleton,enabled,fixture_project_id,fixture_owner_user_id) values(true,false,delp,u);
 delete from public.site_projects where id=delp;
 if exists(select 1 from public.site_projects where id=delp) or not exists(select 1 from private.site_test_payment_lane_settings where singleton and not enabled and fixture_project_id is null and fixture_owner_user_id is null) then raise exception 'Fixture deletion binding not detached';end if;
end $writeproof$;
rollback to savepoint version_write_trigger_replay;
\echo ACTUAL_VERSION_WRITE_PRIVACY_R2_AND_DELETE_TRIGGER_REPLAY_PASSED
