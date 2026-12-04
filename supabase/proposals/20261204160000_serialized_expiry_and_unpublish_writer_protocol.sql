-- PROPOSAL ONLY — do not install in Production.
-- Dedicated safe subset of the historical publication lock protocol.
-- Do not install 20261130094238_restore_publication_project_lock_protocol.sql
-- unchanged: it also creates authenticated-executable private publication
-- writer RPCs. This proposal installs only the corrected expiry worker and
-- the public unpublish writer's shared lock protocol.
--
-- Prerequisite: pg_cron must be installed/approved separately before any
-- expiry schedule is created. Keep public enforcement and asset/submission
-- release switches disabled until the strict paid gate is installed and tested.

begin;

create or replace function public.unpublish_site(p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_changed integer;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  if p_project_id is null then
    raise exception using errcode = '22023', message = 'publishing project required';
  end if;

  -- Match expiry, checkout, and paid-publication writers: owner lock is taken
  -- by is_active_account_for_write(), then the shared project mutex, then rows.
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  perform 1
    from public.site_projects project
   where project.id = p_project_id
     and project.owner_user_id = v_user_id
   for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'project not found';
  end if;

  update public.site_publications publication
     set is_published = false,
         updated_at = pg_catalog.now()
   where publication.project_id = p_project_id
     and publication.owner_user_id = v_user_id
     and publication.is_published;

  get diagnostics v_changed = row_count;

  update public.site_projects project
     set status = 'draft',
         updated_at = pg_catalog.now()
   where project.id = p_project_id
     and project.owner_user_id = v_user_id
     and project.status = 'published';

  return v_changed = 1;
end;
$function$;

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
  v_checked_at timestamptz;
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

    -- Match publication writers: project row -> publication row -> billing row.
    -- Taking the project row first avoids an expiry/publication lock inversion.
    select project.* into v_project
      from public.site_projects project
     where project.id = v_candidate.project_id
     for update;
    if not found then
      continue;
    end if;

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

    -- Recheck the due condition only after all locks have been acquired.
    -- Use wall-clock time after lock waits; p_now may be the transaction's earlier snapshot.
    v_checked_at := pg_catalog.clock_timestamp();

    v_should_expire :=
      (v_billing.billing_status = 'trialing'
       and v_billing.first_published_at is not null
       and v_billing.trial_ends_at = v_billing.first_published_at + interval '24 hours'
       and v_billing.trial_ends_at <= v_checked_at)
      or (v_billing.billing_status in ('active', 'cancelled', 'completed')
          and v_billing.last_payment_at is not null
          and v_billing.billing_period_end is not null
          and v_billing.billing_period_end <= v_checked_at)
      or (v_billing.billing_status = 'grace'
          and v_billing.last_payment_at is not null
          and v_billing.grace_ends_at is not null
          and v_billing.grace_ends_at <= v_checked_at)
      or (v_billing.billing_status = 'paused'
          and ((v_has_publication and v_publication.is_published = true)
               or v_project.status <> 'draft')
          and (
            (v_billing.grace_ends_at is not null and v_billing.grace_ends_at <= v_checked_at)
            or (v_billing.billing_plan_id is null
                and v_billing.razorpay_subscription_id is null
                and v_billing.trial_ends_at is not null
                and v_billing.trial_ends_at <= v_checked_at)
            or ((v_billing.billing_plan_id is not null or v_billing.razorpay_subscription_id is not null)
                and v_billing.billing_period_end is not null
                and v_billing.billing_period_end <= v_checked_at)
          ));

    if not coalesce(v_should_expire, false) then
      continue;
    end if;

    update public.site_billing_accounts billing
       set billing_status = 'paused',
           updated_at = v_checked_at
     where billing.project_id = v_candidate.project_id;

    if v_has_publication and v_publication.is_published = true then
      update public.site_publications publication
         set is_published = false,
             updated_at = v_checked_at
       where publication.project_id = v_candidate.project_id;
    end if;

    if v_project.status <> 'draft' then
      update public.site_projects project
         set status = 'draft',
             updated_at = v_checked_at
       where project.id = v_candidate.project_id;
    end if;

    v_paused := v_paused + 1;
  end loop;

  return v_paused;
end;
$function$;

comment on function public.expire_site_publication_entitlements(timestamptz, integer)
  is 'site-studio-expiry-lock-protocol-v1';

revoke all on function public.expire_site_publication_entitlements(timestamptz,integer)
  from public, anon, authenticated;
grant execute on function public.expire_site_publication_entitlements(timestamptz,integer)
  to service_role;

commit;
