-- Disposable PostgreSQL 17 contracts for public submission privacy release gates.
begin;

do $defaults$
begin
  if not exists (
    select 1 from private.site_public_submission_release_settings
     where singleton = true and enquiries_enabled = false and forms_enabled = false and reviews_enabled = false
  ) then
    raise exception 'public_submission_features_must_default_off';
  end if;
end;
$defaults$;

do $enquiry_gate$
begin
  begin
    insert into public.site_enquiries(
      project_id, version_id, owner_user_id,
      sender_name, sender_email, sender_phone, message
    ) values (
      'a1111111-1111-4111-8111-111111111111',
      'b2222222-2222-4222-8222-222222222222',
      'c3333333-3333-4333-8333-333333333333',
      'Visitor', 'visitor@example.invalid', null, 'Privacy gate test'
    );
    raise exception 'enquiry_insert_unexpectedly_succeeded';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'site_enquiries_not_released' then raise; end if;
  end;
end;
$enquiry_gate$;

do $review_gate$
begin
  begin
    insert into private.site_customer_reviews(
      project_id, owner_user_id, site_slug_snapshot,
      author_name, author_email, rating, review_text
    ) values (
      'a1111111-1111-4111-8111-111111111111',
      'c3333333-3333-4333-8333-333333333333',
      'review-gate-fixture',
      'Reviewer', 'reviewer@example.invalid', 5, 'Privacy gate test'
    );
    raise exception 'review_insert_unexpectedly_succeeded';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'site_customer_reviews_not_released' then raise; end if;
  end;
end;
$review_gate$;

do $form_gate$
begin
  begin
    insert into public.site_form_submissions(
      project_id, site_version_id, owner_user_id, privacy_config_version_id,
      form_id, form_version, form_title_snapshot, answers_snapshot,
      summary_snapshot, consent_choices, submission_key
    ) values (
      'a1111111-1111-4111-8111-111111111111',
      'b2222222-2222-4222-8222-222222222222',
      'c3333333-3333-4333-8333-333333333333',
      'd4444444-4444-4444-8444-444444444444',
      'contact', '1.0.0', 'Contact', '[]'::jsonb, '{}'::jsonb, '{}'::jsonb, 'blocked-form-01'
    );
    raise exception 'form_insert_unexpectedly_succeeded';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'site_form_submissions_not_released' then raise; end if;
  end;
end;
$form_gate$;

do $draft_anchor_guard$
begin
  begin
    insert into public.site_privacy_draft_configs(
      project_id, owner_user_id, form_id, form_version, config
    ) values (
      'a1111111-1111-4111-8111-111111111111',
      'c3333333-3333-4333-8333-333333333333',
      'contact', '1.0.0',
      '{"purposes":[{"purposeId":"service_contact","retention":{"anchor":"closed_at","days":30}}]}'::jsonb
    );
    raise exception 'unsupported_draft_retention_anchor_unexpectedly_succeeded';
  exception
    when sqlstate '22023' then
      if sqlerrm <> 'site_form_retention_anchor_not_supported' then raise; end if;
  end;
end;
$draft_anchor_guard$;

do $version_anchor_guard$
begin
  begin
    insert into public.site_privacy_config_versions(
      id, project_id, site_version_id, owner_user_id,
      form_id, form_version, notice_version, config_snapshot, config_hash
    ) values (
      'd4444444-4444-4444-8444-444444444444',
      'a1111111-1111-4111-8111-111111111111',
      'b2222222-2222-4222-8222-222222222222',
      'c3333333-3333-4333-8333-333333333333',
      'contact', '1.0.0', '1.0.0',
      '{"purposes":[{"purposeId":"service_contact","retention":{"anchor":"last_interaction_at","days":30}}]}'::jsonb,
      repeat('a',64)
    );
    raise exception 'unsupported_version_retention_anchor_unexpectedly_succeeded';
  exception
    when sqlstate '22023' then
      if sqlerrm <> 'site_form_retention_anchor_not_supported' then raise; end if;
  end;
end;
$version_anchor_guard$;

insert into auth.users(id, email)
values ('e5555555-5555-4555-8555-555555555555', 'form-retention@example.invalid');

insert into public.site_projects(id, owner_user_id, name, slug, status)
values (
  'f6666666-6666-4666-8666-666666666666',
  'e5555555-5555-4555-8555-555555555555',
  'Form retention fixture',
  'form-retention-fixture-12345678',
  'published'
);

insert into public.site_versions(
  id, project_id, owner_user_id, version_number,
  package_id, package_version, schema_version, document
) values (
  '07777777-7777-4777-8777-777777777777',
  'f6666666-6666-4666-8666-666666666666',
  'e5555555-5555-4555-8555-555555555555',
  1, 'tpl_dimw_universal_business_v1', '1.0.0', 1, '{"sections":[]}'::jsonb
);

insert into public.site_publications(project_id, version_id, owner_user_id, is_published)
values (
  'f6666666-6666-4666-8666-666666666666',
  '07777777-7777-4777-8777-777777777777',
  'e5555555-5555-4555-8555-555555555555',
  true
);

insert into public.site_privacy_config_versions(
  id, project_id, site_version_id, owner_user_id,
  form_id, form_version, notice_version, config_snapshot, config_hash
) values (
  '18888888-8888-4888-8888-888888888888',
  'f6666666-6666-4666-8666-666666666666',
  '07777777-7777-4777-8777-777777777777',
  'e5555555-5555-4555-8555-555555555555',
  'contact', '1.0.0', '1.0.0',
  '{"purposes":[{"purposeId":"service_contact","retention":{"anchor":"submitted_at","days":30}}]}'::jsonb,
  repeat('b',64)
);

update private.site_public_submission_release_settings
   set forms_enabled = true, updated_at = statement_timestamp()
 where singleton = true;

-- Isolate retention cleanup from the independent public-entitlement trigger.
-- The release gate under test remains enabled; this privileged fixture bypass is
-- transaction-local and the entire script rolls back.
alter table public.site_form_submissions disable trigger site_form_submissions_entitlement_gate;

do $enquiry_still_off$
begin
  begin
    insert into public.site_enquiries(
      project_id, version_id, owner_user_id,
      sender_name, sender_email, sender_phone, message
    ) values (
      'f6666666-6666-4666-8666-666666666666',
      '07777777-7777-4777-8777-777777777777',
      'e5555555-5555-4555-8555-555555555555',
      'Visitor', 'visitor@example.invalid', null, 'Enquiry remains disabled'
    );
    raise exception 'enquiry_insert_unexpectedly_succeeded_when_forms_only_enabled';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'site_enquiries_not_released' then raise; end if;
  end;
end;
$enquiry_still_off$;

insert into public.site_form_submissions(
  project_id, site_version_id, owner_user_id, privacy_config_version_id,
  form_id, form_version, form_title_snapshot, answers_snapshot,
  summary_snapshot, consent_choices, submission_key, expires_at, retention_anchor_pending
) values
(
  'f6666666-6666-4666-8666-666666666666',
  '07777777-7777-4777-8777-777777777777',
  'e5555555-5555-4555-8555-555555555555',
  '18888888-8888-4888-8888-888888888888',
  'contact', '1.0.0', 'Contact', '[]'::jsonb, '{}'::jsonb, '{}'::jsonb,
  'expired-form-01', statement_timestamp() - interval '2 days', false
),
(
  'f6666666-6666-4666-8666-666666666666',
  '07777777-7777-4777-8777-777777777777',
  'e5555555-5555-4555-8555-555555555555',
  '18888888-8888-4888-8888-888888888888',
  'contact', '1.0.0', 'Contact', '[]'::jsonb, '{}'::jsonb, '{}'::jsonb,
  'pending-form-01', null, true
);

alter table public.site_form_submissions enable trigger site_form_submissions_entitlement_gate;

set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';
do $purge$
declare v_deleted integer;
begin
  v_deleted := public.purge_expired_site_form_submissions(statement_timestamp(), 10);
  if v_deleted <> 1 then
    raise exception 'expected_one_expired_form_deleted_got_%', v_deleted;
  end if;
end;
$purge$;

reset role;
do $purge_result$
begin
  if exists (
    select 1 from public.site_form_submissions where submission_key = 'expired-form-01'
  ) then
    raise exception 'expired_form_submission_not_deleted';
  end if;
  if not exists (
    select 1 from public.site_form_submissions
     where submission_key = 'pending-form-01' and retention_anchor_pending = true
  ) then
    raise exception 'pending_retention_anchor_was_deleted';
  end if;
  if not exists (
    select 1 from private.site_form_retention_cleanup_runs
     where requested_limit = 10 and deleted_count = 1
  ) then
    raise exception 'retention_cleanup_audit_missing';
  end if;
  if not exists (
    select 1 from private.site_public_submission_release_settings
     where singleton = true and enquiries_enabled = false and forms_enabled = true and reviews_enabled = false
  ) then
    raise exception 'enquiry_release_gate_changed_unexpectedly';
  end if;
end;
$purge_result$;

rollback;

\echo PASS: enquiries and forms fail closed by default, unsupported retention anchors are rejected, and expired forms are purged in bounded batches
