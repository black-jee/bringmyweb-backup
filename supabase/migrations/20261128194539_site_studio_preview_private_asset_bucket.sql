begin;
-- Isolated private bucket for Preview-created assets. The legacy public bucket is untouched.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('site-studio-assets-private','site-studio-assets-private',false,3145728,array['image/jpeg','image/png','image/webp','image/avif']::text[]) on conflict(id) do nothing;
do $policies$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='site studio owners upload private assets for their own sites') then
  execute $p$create policy "site studio owners upload private assets for their own sites" on storage.objects for insert to authenticated with check (
   bucket_id='site-studio-assets-private' and (select private.is_active_account_for_write())
   and exists(select 1 from public.site_projects project where project.id::text=split_part(objects.name,'/',1) and project.owner_user_id=(select auth.uid())))$p$;
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='site studio owners read private assets for their own sites') then
  execute $p$create policy "site studio owners read private assets for their own sites" on storage.objects for select to authenticated using (
   bucket_id='site-studio-assets-private' and (select private.is_active_account())
   and exists(select 1 from public.site_projects project where project.id::text=split_part(objects.name,'/',1) and project.owner_user_id=(select auth.uid())))$p$;
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='site studio owners delete private assets for their own sites') then
  execute $p$create policy "site studio owners delete private assets for their own sites" on storage.objects for delete to authenticated using (
   bucket_id='site-studio-assets-private' and (select private.is_active_account())
   and exists(select 1 from public.site_projects project where project.id::text=split_part(objects.name,'/',1) and project.owner_user_id=(select auth.uid())))$p$;
 end if;
end $policies$;
do $verify$ begin
 if not exists(select 1 from storage.buckets where id='site-studio-assets-private' and public=false and file_size_limit=3145728
 and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]) then
  raise exception 'private_preview_asset_bucket_verification_failed';
 end if;
end $verify$;
alter table private.site_billing_enforcement_settings add column if not exists private_asset_delivery_enabled boolean not null default false;
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_project_status text;
  v_project_owner uuid;
  v_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_grace_end timestamptz;
  v_last_payment_at timestamptz;
  v_subscription_id text;
  v_order_id text;
  v_payment_id text;
begin
  if p_project_id is null then return false; end if;

  select project.status, project.owner_user_id
    into v_project_status, v_project_owner
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_status is distinct from 'published' then return false; end if;

  -- Public visibility must use the same owner binding as the parent project.
  -- This also fails closed for any legacy publication row with mismatched ownership.
  if not exists (
    select 1
      from public.site_publications publication
      join public.site_versions version
        on version.id = publication.version_id
       and version.project_id = publication.project_id
     where publication.project_id = p_project_id
       and publication.owner_user_id = v_project_owner
       and publication.is_published = true
       and version.owner_user_id = v_project_owner
  ) then
    return false;
  end if;


  select billing.billing_status, billing.first_published_at, billing.trial_ends_at,
         billing.billing_period_start, billing.billing_period_end, billing.grace_ends_at,
         billing.last_payment_at, billing.razorpay_subscription_id,
         billing.razorpay_order_id, billing.razorpay_payment_id
    into v_status, v_first_published_at, v_trial_ends_at, v_period_start,
         v_period_end, v_grace_end, v_last_payment_at,
         v_subscription_id, v_order_id, v_payment_id
    from public.site_billing_accounts billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_project_owner;

  if not found then return false; end if;

  -- Preserve all sites explicitly awaiting legacy reconciliation.
  -- Do not change this branch until grandfathering policy is approved.
  if v_status = 'legacy_review' then return true; end if;

  if v_status = 'trialing' then
    return v_first_published_at is not null
       and v_trial_ends_at is not null
       and v_trial_ends_at = v_first_published_at + interval '24 hours'
       and v_trial_ends_at > statement_timestamp();
  elsif v_status = 'active' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_period_end > statement_timestamp()
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null), false);
  elsif v_status = 'grace' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_grace_end is not null
       and v_grace_end > statement_timestamp()), false);
  end if;

  -- authorization_required, authorized, paused, cancelled, unknown states and missing periods fail closed.
  return false;
end;
$function$
;
create or replace function public.site_project_has_preview_entitlement(p_project_id uuid)
returns boolean language sql stable security definer set search_path=''
as $function$ select private.site_project_has_preview_entitlement(p_project_id) $function$;
revoke all on function private.site_project_has_preview_entitlement(uuid) from public,anon,authenticated,service_role;
revoke all on function public.site_project_has_preview_entitlement(uuid) from public,anon,authenticated;
grant execute on function public.site_project_has_preview_entitlement(uuid) to service_role;

create or replace function public.get_preview_published_site(p_slug text)
returns table(project_id uuid,project_name text,document jsonb,published_at timestamptz,privacy_configs jsonb)
language sql stable security definer set search_path=''
as $function$
 select project.id,project.name,version.document,publication.published_at,
   coalesce((select jsonb_object_agg(privacy.form_id||'@'||privacy.form_version,privacy.config_snapshot)
     from public.site_privacy_config_versions privacy
     where privacy.project_id=project.id and privacy.site_version_id=version.id),'{}'::jsonb)
 from public.site_projects project
 join public.site_publications publication on publication.project_id=project.id and publication.is_published=true
 join public.site_versions version on version.id=publication.version_id and version.project_id=project.id
 where project.slug=lower(btrim(p_slug)) and project.status='published'
   and private.site_project_has_preview_entitlement(project.id)
 limit 1
$function$;
revoke all on function public.get_preview_published_site(text) from public,anon,authenticated;
grant execute on function public.get_preview_published_site(text) to anon,authenticated;

create or replace function private.site_preview_publishing_release_ready()
returns boolean language sql stable security definer set search_path=''
as $function$
 select coalesce((select settings.private_asset_delivery_enabled and bucket.public is false
   and bucket.file_size_limit=3145728 and bucket.allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
   from private.site_billing_enforcement_settings settings
   join storage.buckets bucket on bucket.id='site-studio-assets-private'
   where settings.singleton=true),false);
$function$;
revoke all on function private.site_preview_publishing_release_ready() from public,anon,authenticated,service_role;

create or replace function public.site_public_asset_delivery_is_enabled()
returns boolean language sql stable security definer set search_path=''
as $function$
 select coalesce((select settings.private_asset_delivery_enabled and bucket.public is false
   and bucket.file_size_limit=3145728 and bucket.allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
   from private.site_billing_enforcement_settings settings
   join storage.buckets bucket on bucket.id='site-studio-assets-private'
   where settings.singleton=true),false);
$function$;
revoke all on function public.site_public_asset_delivery_is_enabled() from public,anon,authenticated;
grant execute on function public.site_public_asset_delivery_is_enabled() to service_role;
CREATE OR REPLACE FUNCTION private.claim_site_account_trial(p_project_id uuid)
 RETURNS TABLE(claimed_project_id uuid, claimed_at timestamp with time zone, trial_ends_at timestamp with time zone, created_now boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_project_owner uuid;
  v_inserted integer := 0;
  v_claim private.site_account_trial_claims%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.site_preview_publishing_release_ready()),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  select p.owner_user_id into v_project_owner
    from public.site_projects p where p.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Resolve an existing owner claim before checking current account
  -- eligibility or billing history. A retry for the original site is
  -- idempotent; another site must never inherit this site's trial.
  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if found then
    if v_claim.claimed_project_id is distinct from p_project_id then
      raise exception 'account_trial_already_claimed_for_another_site'
        using errcode = '55000';
    end if;
    return query select v_claim.claimed_project_id, v_claim.claimed_at,
                        v_claim.trial_ends_at, false;
    return;
  end if;

  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  -- No claim exists yet. Any existing billing row OR any other published
  -- project means this account has history that needs explicit reconciliation.
  -- Include legacy publications whose billing row is missing; otherwise an
  -- old account could claim a second site's free trial. Exclude this project
  -- because this primitive is called by the first-publication transition trigger.
  if exists (
    select 1 from public.site_billing_accounts b
     where b.owner_user_id = v_owner
  ) or exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
     where project.owner_user_id = v_owner
       and project.id <> p_project_id
  ) then
    raise exception 'account_trial_reconciliation_required' using errcode = '55000';
  end if;

  -- Owner PK is the serialization point. Concurrent project claims cannot
  -- create multiple rows; conflict losers read the winner's immutable claim.
  insert into private.site_account_trial_claims (
    owner_user_id, claimed_project_id, claimed_at, trial_ends_at
  )
  values (v_owner, p_project_id, now(), now() + interval '24 hours')
  on conflict (owner_user_id) do nothing;
  get diagnostics v_inserted = row_count;

  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'account_trial_claim_unavailable' using errcode = '55000';
  end if;
  -- Re-check after the unique-key insert: a concurrent request for a
  -- different project may have won the owner-key race while this call waited.
  if v_claim.claimed_project_id is distinct from p_project_id then
    raise exception 'account_trial_already_claimed_for_another_site'
      using errcode = '55000';
  end if;

  return query select v_claim.claimed_project_id, v_claim.claimed_at,
                      v_claim.trial_ends_at, (v_inserted = 1);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.create_site_test_payment_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
  v_project public.site_projects%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_last_paid private.site_test_payment_orders%rowtype;
  v_has_billing boolean := false;
  v_now timestamptz := statement_timestamp();
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if not coalesce((select private.site_preview_publishing_release_ready()),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  if not coalesce((select private.is_active_account_for_write()),false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;

  select * into v_settings
    from private.site_test_payment_lane_settings
   where singleton=true;
  if not found or not coalesce(v_settings.enabled,false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  if p_plan_id='publish_1_month' then
    v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then
    v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then
    v_amount:=120000; v_days:=180;
  else
    raise exception 'unsupported_publishing_plan' using errcode='22023';
  end if;

  select p.* into v_project from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner for update;
  if not found or v_project.status not in ('draft','published') then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;
  select b.* into v_billing from public.site_billing_accounts b
   where b.project_id=p_project_id and b.owner_user_id=v_owner for update;
  v_has_billing:=found;
  if v_has_billing then
    if not coalesce(private.site_test_payment_entitlement_renewable(p_project_id,v_owner,v_now),false) then
      raise exception 'test_payment_site_has_billing_or_publication_history' using errcode='55000';
    end if;
  elsif v_project.status <> 'draft' or exists(select 1 from public.site_publications p where p.project_id=p_project_id) then
    raise exception 'test_payment_site_has_billing_or_publication_history' using errcode='55000';
  end if;

  perform 1
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id=d.package_id
     and r.package_version=d.package_version
     and r.schema_version=d.schema_version
   where d.project_id=p_project_id
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  select o.* into v_last_paid from private.site_test_payment_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id and o.status='paid'
   order by o.paid_at desc,o.created_at desc limit 1;
  if found and (not v_has_billing
    or v_billing.razorpay_order_id is distinct from v_last_paid.provider_order_id
    or v_billing.razorpay_payment_id is distinct from v_last_paid.provider_payment_id
    or not coalesce(private.site_test_payment_entitlement_renewable(p_project_id,v_owner,v_now),false)) then
    raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.status in ('pending','requesting','provider_unknown','created')
   order by o.created_at desc
   limit 1
   for update;
  if found then
    if v_row.plan_id <> p_plan_id then
      raise exception 'test_payment_order_plan_change_blocked' using errcode='55000';
    end if;
    if v_row.status in ('requesting','provider_unknown') then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    if v_row.status='created' and v_row.provider_order_id is null then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,
    currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,
    'INR',v_days,'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;

  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.complete_site_test_payment_order(p_provider_order_id text, p_provider_payment_id text, p_amount_minor integer, p_currency text)
 RETURNS TABLE(applied boolean, order_id uuid, project_id uuid, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_project public.site_projects%rowtype;
  v_draft public.site_drafts%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
  v_now timestamptz := statement_timestamp();
  v_verified_paid_repair boolean := false;
  v_existing_billing public.site_billing_accounts%rowtype;
  v_has_billing boolean := false;
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_reference' using errcode = '22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found then
    raise exception 'test_payment_order_not_found' using errcode = 'P0002';
  end if;

  if v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency then
    raise exception 'test_payment_amount_or_reference_collision' using errcode = '23514';
  end if;

  if v_order.status = 'paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id
       or v_order.verification_status is distinct from 'verified' then
      raise exception 'test_payment_payment_id_collision' using errcode = '23514';
    end if;
    select p.slug, pub.published_at
      into v_slug, v_published_at
      from public.site_projects p
      join public.site_publications pub
        on pub.project_id = p.id and pub.is_published = true
     where p.id = v_order.project_id
       and p.owner_user_id = v_order.owner_user_id
       and p.status = 'published';
    if found then
      return query select false, v_order.id, v_order.project_id, v_slug, v_published_at;
      return;
    end if;
    -- Legacy paid/verified rows may be repaired only when the caller supplies
    -- the exact already-recorded payment ID. The Edge Function must independently
    -- re-fetch and validate Razorpay's captured payment before calling this RPC.
    v_verified_paid_repair := true;
  end if;

  if not coalesce((select private.site_preview_publishing_release_ready()),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton = true and settings.enabled = true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode = '42501';
  end if;

  if v_order.status <> 'created' and not v_verified_paid_repair then
    raise exception 'test_payment_order_not_created' using errcode = '55000';
  end if;

  select p.* into v_project
    from public.site_projects p
   where p.id = v_order.project_id
     and p.owner_user_id = v_order.owner_user_id
   for update;
  if not found or v_project.status not in ('draft','published') then
    raise exception 'test_payment_site_not_publishable' using errcode = '42501';
  end if;

  select b.* into v_existing_billing from public.site_billing_accounts b
   where b.project_id=v_order.project_id and b.owner_user_id=v_order.owner_user_id for update;
  v_has_billing:=found;
  if v_verified_paid_repair then
    if not v_has_billing or v_existing_billing.billing_status<>'active'
       or v_existing_billing.razorpay_order_id is distinct from v_order.provider_order_id
       or v_existing_billing.razorpay_payment_id is distinct from p_provider_payment_id
       or v_existing_billing.billing_period_end is null
       or v_existing_billing.billing_period_end<=v_now then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
  elsif v_has_billing then
    if not coalesce(private.site_test_payment_entitlement_renewable(v_order.project_id,v_order.owner_user_id,v_now),false) then
      raise exception 'test_payment_site_has_existing_entitlement_or_publication' using errcode='55000';
    end if;
  elsif exists(select 1 from public.site_publications p where p.project_id=v_order.project_id) then
    raise exception 'test_payment_site_has_existing_entitlement_or_publication' using errcode='55000';
  end if;

  select d.* into v_draft
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id = d.package_id
     and r.package_version = d.package_version
     and r.schema_version = d.schema_version
   where d.project_id = v_order.project_id
     and d.owner_user_id = v_order.owner_user_id
   order by d.updated_at desc, d.id
   limit 1
   for update of d;
  if not found then
    raise exception 'test_payment_registered_draft_required' using errcode = '55000';
  end if;

  -- A captured Test Mode payment creates a Preview-only paid entitlement.
  -- Paid-only accounts retain null trial timestamps; no free trial is granted.
  if v_has_billing then
    update public.site_billing_accounts set
      billing_status='active', amount_minor=v_order.amount_minor, currency='INR',
      pricing_version='dimw-test-one-time-v1', billing_plan_id=v_order.plan_id,
      razorpay_order_id=v_order.provider_order_id, razorpay_payment_id=p_provider_payment_id,
      billing_period_start=v_now,
      billing_period_end=v_now+make_interval(days=>v_order.duration_days),
      grace_ends_at=null, cancel_at_period_end=false, cancellation_requested_at=null,
      cancelled_at=null, last_payment_at=v_now, razorpay_subscription_id=null,
      razorpay_plan_id=null, razorpay_subscription_status=null, updated_at=v_now
     where project_id=v_order.project_id and owner_user_id=v_order.owner_user_id;
  else
      insert into public.site_billing_accounts (
    project_id, owner_user_id, billing_status, first_published_at, trial_ends_at,
    amount_minor, currency, pricing_version, billing_plan_id,
    razorpay_order_id, razorpay_payment_id,
    billing_period_start, billing_period_end, last_payment_at
  ) values (
    v_order.project_id, v_order.owner_user_id, 'active', null, null,
    v_order.amount_minor, 'INR', 'dimw-test-one-time-v1', v_order.plan_id,
    v_order.provider_order_id, p_provider_payment_id,
    v_now, v_now + make_interval(days => v_order.duration_days), v_now
  );
  end if;

  select coalesce(max(v.version_number), 0) + 1
    into v_version_number
    from public.site_versions v
   where v.project_id = v_order.project_id
     and v.owner_user_id = v_order.owner_user_id;

  insert into public.site_versions (
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  ) values (
    v_order.project_id, v_order.owner_user_id, v_version_number,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications as publication (
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (v_order.project_id,v_version_id,v_order.owner_user_id,true,v_now,v_now)
  on conflict on constraint site_publications_pkey
  do update set version_id=excluded.version_id,is_published=true,
                published_at=excluded.published_at,updated_at=excluded.updated_at;

  update public.site_projects
     set status = 'published', updated_at = v_now
   where id = v_order.project_id
     and owner_user_id = v_order.owner_user_id;

  update private.site_test_payment_orders
     set status = 'paid',
         provider_payment_id = p_provider_payment_id,
         verification_status = 'verified',
         checkout_verified_at = coalesce(checkout_verified_at, v_now),
         paid_at = coalesce(paid_at, v_now),
         updated_at = v_now
   where id = v_order.id;

  return query select true, v_order.id, v_order.project_id, v_project.slug, v_now;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.prepare_site_asset_deletion(p_user_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_paths text[];
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  if not exists (
    select 1
    from private.account_deletion_jobs job
    where job.user_id = p_user_id
  ) then
    raise exception 'account deletion job is not prepared' using errcode = '55000';
  end if;

  select coalesce(array_agg(distinct asset_path order by asset_path),'{}'::text[])
    into v_paths
    from (
      select so.name as asset_path from storage.objects so
       join public.site_projects sp on left(so.name,length(sp.id::text)+1)=sp.id::text||'/'
       where so.bucket_id='site-studio-assets' and sp.owner_user_id=p_user_id
      union all
      select 'private:'||so.name as asset_path from storage.objects so
       join public.site_projects sp on left(so.name,length(sp.id::text)+1)=sp.id::text||'/'
       where so.bucket_id='site-studio-assets-private' and sp.owner_user_id=p_user_id
    ) owned_assets;

  update private.account_deletion_jobs
  set site_asset_paths = v_paths
  where user_id = p_user_id;

  return v_paths;
end;
$function$
;
commit;
