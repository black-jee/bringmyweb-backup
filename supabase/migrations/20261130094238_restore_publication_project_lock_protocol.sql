-- HISTORICAL MIGRATION — DO NOT INSTALL UNCHANGED IN PRODUCTION.
-- This file also creates authenticated-executable private publication writer
-- RPCs without the strict paid-order/evidence predicate. Use the narrower
-- proposal 20261204160000_serialized_expiry_and_unpublish_writer_protocol.sql
-- for Production after full PostgreSQL replay and concurrency validation.

begin;

-- Keep every publication writer behind the guarded SECURITY DEFINER RPCs.
revoke all privileges on table public.site_publications from service_role;
grant select on table public.site_publications to service_role;

-- Restore one lock protocol for all publication writers.
-- Lock order: account owner -> project -> publication/draft -> billing -> project row.
-- Candidate discovery in expiry is deliberately non-locking; locks are acquired
-- only after the owner and project advisory locks have been obtained.

create or replace function private.publish_site_version_internal(
  p_site_draft_id uuid, p_expected_revision bigint
)
returns table(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_project_id uuid;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  -- is_active_account_for_write takes the same per-user advisory lock as
  -- account-deletion preparation. Then take the project lock before rows.
  -- Read the project association first without a row lock, serialize, then
  -- lock and revalidate the draft before using it.
  select d.project_id into v_project_id
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select d.* into v_draft
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner
   for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  insert into public.site_versions(
    project_id, owner_user_id, version_number, package_id,
    package_version, schema_version, document
  ) values (
    v_draft.project_id, v_owner, v_version_number, v_draft.package_id,
    v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (
    v_draft.project_id, v_version_id, v_owner, true, now(), now()
  )
  on conflict on constraint site_publications_pkey do update
    set version_id = excluded.version_id,
        is_published = true,
        published_at = now(),
        updated_at = now()
  returning public.site_publications.published_at into v_published_at;

  update public.site_projects
     set status = 'published', updated_at = now()
   where id = v_draft.project_id and owner_user_id = v_owner;

  select p.slug into v_slug
    from public.site_projects p
   where p.id = v_draft.project_id and p.owner_user_id = v_owner;

  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$function$;

revoke all on function private.publish_site_version_internal(uuid,bigint)
  from public, anon;
grant execute on function private.publish_site_version_internal(uuid,bigint)
  to authenticated;

create or replace function private.unpublish_site_internal(p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_count integer;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  update public.site_publications
     set is_published = false, updated_at = now()
   where project_id = p_project_id and owner_user_id = v_owner;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  update public.site_projects
     set status = 'draft', updated_at = now()
   where id = p_project_id and owner_user_id = v_owner;

  return true;
end;
$function$;

revoke all on function private.unpublish_site_internal(uuid)
  from public, anon;
grant execute on function private.unpublish_site_internal(uuid)
  to authenticated;

create or replace function public.expire_site_publication_entitlements(
  p_now timestamptz default statement_timestamp(),
  p_limit integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_candidate record;
  v_account_exists boolean;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_project public.site_projects%rowtype;
  v_has_publication boolean;
  v_should_expire boolean;
  v_paused integer := 0;
begin
  if p_now is null or p_limit is null or p_limit not between 1 and 2000 then
    raise exception 'invalid_expiry_batch' using errcode = '22023';
  end if;

  -- Candidate discovery is deliberately non-locking. Each project is then
  -- serialized with checkout, publication and finalization before row locks.
  for v_candidate in
    select billing.project_id, billing.owner_user_id
      from public.site_billing_accounts billing
      join auth.users account on account.id = billing.owner_user_id
     where not exists (
       select 1 from private.account_deletion_jobs deletion_job
        where deletion_job.user_id = billing.owner_user_id
     )
       and (
       (billing.billing_status = 'trialing'
        and billing.first_published_at is not null
        and billing.trial_ends_at = billing.first_published_at + interval '24 hours'
        and billing.trial_ends_at <= p_now)
       or (billing.billing_status in ('active', 'cancelled', 'completed')
           and billing.last_payment_at is not null
           and billing.billing_period_end is not null
           and billing.billing_period_end <= p_now)
       or (billing.billing_status = 'grace'
           and billing.last_payment_at is not null
           and billing.grace_ends_at is not null
           and billing.grace_ends_at <= p_now)
       or (billing.billing_status = 'paused'
           and exists (
             select 1
               from public.site_projects candidate_project
               left join public.site_publications candidate_publication
                 on candidate_publication.project_id = candidate_project.id
              where candidate_project.id = billing.project_id
                and (coalesce(candidate_publication.is_published, false) = true
                     or candidate_project.status <> 'draft')
           )
           and (
             (billing.grace_ends_at is not null and billing.grace_ends_at <= p_now)
             or (billing.billing_plan_id is null
                 and billing.razorpay_subscription_id is null
                 and billing.trial_ends_at is not null
                 and billing.trial_ends_at <= p_now)
             or ((billing.billing_plan_id is not null or billing.razorpay_subscription_id is not null)
                 and billing.billing_period_end is not null
                 and billing.billing_period_end <= p_now)
           ))
     )
     order by billing.owner_user_id, billing.project_id
     limit p_limit
  loop
    -- Account deletion takes the per-user advisory lock before creating
    -- its durable deletion job. Acquire that same lock first, then the
    -- project mutex, so Auth cascade deletion cannot race this worker.
    perform pg_advisory_xact_lock(
      hashtextextended(v_candidate.owner_user_id::text, 0)
    );
    select exists (
      select 1 from auth.users account
       where account.id = v_candidate.owner_user_id
         and not exists (
           select 1 from private.account_deletion_jobs deletion_job
            where deletion_job.user_id = account.id
         )
    ) into v_account_exists;
    if not coalesce(v_account_exists, false) then
      continue;
    end if;

    perform pg_advisory_xact_lock(
      hashtextextended('site-test-payment:' || v_candidate.project_id::text, 0)
    );

    -- The publication trigger takes the billing lock after the publication
    -- row is already held. Match that order for every expiry worker.
    select publication.* into v_publication
      from public.site_publications publication
     where publication.project_id = v_candidate.project_id
     for update;
    v_has_publication := found;

    select billing.* into v_billing
      from public.site_billing_accounts billing
     where billing.project_id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

    select project.* into v_project
      from public.site_projects project
     where project.id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

    -- Recheck the due condition only after all locks have been acquired.
    v_should_expire :=
      (v_billing.billing_status = 'trialing'
       and v_billing.first_published_at is not null
       and v_billing.trial_ends_at = v_billing.first_published_at + interval '24 hours'
       and v_billing.trial_ends_at <= p_now)
      or (v_billing.billing_status in ('active', 'cancelled', 'completed')
          and v_billing.last_payment_at is not null
          and v_billing.billing_period_end is not null
          and v_billing.billing_period_end <= p_now)
      or (v_billing.billing_status = 'grace'
          and v_billing.last_payment_at is not null
          and v_billing.grace_ends_at is not null
          and v_billing.grace_ends_at <= p_now)
      or (v_billing.billing_status = 'paused'
          and ((v_has_publication and v_publication.is_published = true)
               or v_project.status <> 'draft')
          and (
            (v_billing.grace_ends_at is not null and v_billing.grace_ends_at <= p_now)
            or (v_billing.billing_plan_id is null
                and v_billing.razorpay_subscription_id is null
                and v_billing.trial_ends_at is not null
                and v_billing.trial_ends_at <= p_now)
            or ((v_billing.billing_plan_id is not null or v_billing.razorpay_subscription_id is not null)
                and v_billing.billing_period_end is not null
                and v_billing.billing_period_end <= p_now)
          ));

    if not coalesce(v_should_expire, false) then
      continue;
    end if;

    update public.site_billing_accounts billing
       set billing_status = 'paused',
           updated_at = p_now
     where billing.project_id = v_candidate.project_id;

    if v_has_publication and v_publication.is_published = true then
      update public.site_publications publication
         set is_published = false,
             updated_at = p_now
       where publication.project_id = v_candidate.project_id;
    end if;

    if v_project.status <> 'draft' then
      update public.site_projects project
         set status = 'draft',
             updated_at = p_now
       where project.id = v_candidate.project_id;
    end if;

    v_paused := v_paused + 1;
  end loop;

  return v_paused;
end;
$function$;

revoke all on function public.expire_site_publication_entitlements(timestamptz,integer)
  from public, anon, authenticated;
grant execute on function public.expire_site_publication_entitlements(timestamptz,integer)
  to service_role;

do $verify$
declare
  v_publish text := pg_get_functiondef('private.publish_site_version_internal(uuid,bigint)'::regprocedure);
  v_unpublish text := pg_get_functiondef('private.unpublish_site_internal(uuid)'::regprocedure);
  v_expire text := pg_get_functiondef('public.expire_site_publication_entitlements(timestamptz,integer)'::regprocedure);
  v_publish_owner_guard integer;
  v_publish_lock integer;
  v_publish_draft_lock integer;
  v_expire_owner_lock integer;
  v_expire_project_lock integer;
  v_expire_publication_lock integer;
  v_expire_billing_lock integer;
  v_expire_project_row_lock integer;
begin
  v_publish_owner_guard := position('private.is_active_account_for_write' in v_publish);
  v_publish_lock := position('site-test-payment:' in v_publish);
  v_publish_draft_lock := position('for update' in lower(v_publish));
  if v_publish_owner_guard = 0
     or position('pg_advisory_xact_lock' in v_publish) = 0
     or v_publish_lock = 0
     or v_publish_draft_lock = 0
     or v_publish_owner_guard > v_publish_lock
     or v_publish_lock > v_publish_draft_lock
     or position('site_publications_pkey' in v_publish) = 0
     or not has_function_privilege('authenticated','private.publish_site_version_internal(uuid,bigint)','EXECUTE')
     or has_function_privilege('anon','private.publish_site_version_internal(uuid,bigint)','EXECUTE') then
    raise exception 'site_publish_owner_project_lock_guard_or_acl_invalid';
  end if;

  if position('private.is_active_account_for_write' in v_unpublish) = 0
     or position('site-test-payment:' in v_unpublish) = 0
     or position('pg_advisory_xact_lock' in v_unpublish) = 0
     or position('update public.site_publications' in lower(v_unpublish)) = 0
     or not has_function_privilege('authenticated','private.unpublish_site_internal(uuid)','EXECUTE')
     or has_function_privilege('anon','private.unpublish_site_internal(uuid)','EXECUTE') then
    raise exception 'site_unpublish_project_lock_guard_or_acl_invalid';
  end if;

  v_expire_owner_lock := position('hashtextextended(v_candidate.owner_user_id::text, 0)' in v_expire);
  v_expire_project_lock := position('site-test-payment:' in v_expire);
  v_expire_publication_lock := position('from public.site_publications publication' in v_expire);
  v_expire_billing_lock := position('select billing.* into v_billing' in v_expire);
  v_expire_project_row_lock := position('select project.* into v_project' in v_expire);
  if v_expire_owner_lock = 0
     or v_expire_project_lock = 0
     or v_expire_publication_lock = 0
     or v_expire_billing_lock = 0
     or v_expire_project_row_lock = 0
     or not (v_expire_owner_lock < v_expire_project_lock
             and v_expire_project_lock < v_expire_publication_lock
             and v_expire_publication_lock < v_expire_billing_lock
             and v_expire_billing_lock < v_expire_project_row_lock)
     or position('for update skip locked' in lower(v_expire)) > 0
     or position('private.account_deletion_jobs' in v_expire) = 0
     or not has_function_privilege('service_role','public.expire_site_publication_entitlements(timestamptz,integer)','EXECUTE')
     or has_function_privilege('authenticated','public.expire_site_publication_entitlements(timestamptz,integer)','EXECUTE')
     or has_function_privilege('anon','public.expire_site_publication_entitlements(timestamptz,integer)','EXECUTE') then
    raise exception 'site_expiry_lock_order_or_acl_invalid';
  end if;

  if has_table_privilege('service_role','public.site_publications','INSERT')
     or has_table_privilege('service_role','public.site_publications','UPDATE')
     or has_table_privilege('service_role','public.site_publications','DELETE')
     or not has_table_privilege('service_role','public.site_publications','SELECT') then
    raise exception 'site_publications_service_role_dml_boundary_invalid';
  end if;

  if not exists (
    select 1 from pg_constraint c
     where c.conrelid='public.site_publications'::regclass
       and c.conname='site_publications_pkey'
       and c.contype='p'
       and (select array_agg(a.attname::text order by a.attname::text)
              from unnest(c.conkey) k
              join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k)
           = array['project_id']
  ) then
    raise exception 'site_publications_primary_key_invalid';
  end if;

  if not exists (
    select 1 from pg_constraint c
     where c.conrelid='public.site_versions'::regclass
       and c.conname='site_versions_project_id_version_number_key'
       and c.contype='u'
  ) then
    raise exception 'site_versions_project_number_unique_constraint_missing';
  end if;
end;
$verify$;

commit;
