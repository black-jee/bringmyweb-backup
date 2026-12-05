-- REVIEW ONLY: Production module candidate after the six Live payment proposals.
-- Never auto-migrate. All newly introduced public RPC grants remain closed.
begin;
do $guard$
begin
 if md5(pg_get_functiondef('public.publish_site_version(uuid,bigint)'::regprocedure)) is distinct from 'f6d8b47e72dbf629d83128c74f49d034'
 or md5(pg_get_functiondef('public.save_site_draft(uuid,bigint,text,text,integer,jsonb)'::regprocedure)) is distinct from 'a12a907a2f26b17211f36f64252be7c7'
 then raise exception 'production_trial_baseline_changed'; end if;
 if exists(select 1 from public.site_billing_accounts where billing_status='trialing' or trial_ends_at is not null)
 then raise exception 'existing_trial_backfill_review_required'; end if;
end;
$guard$;

create table private.site_production_trial_release_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.site_production_trial_release_settings values(true,false);
alter table private.site_production_trial_release_settings enable row level security;
revoke all on private.site_production_trial_release_settings from public,anon,authenticated,service_role;

create table private.site_account_trial_claims (
 owner_user_id uuid primary key references auth.users(id) on delete cascade,
 claimed_project_id uuid references public.site_projects(id) on delete set null,
 package_id text not null,package_version text not null,schema_version integer not null check(schema_version>0),
 claimed_at timestamptz not null,trial_ends_at timestamptz not null,
 check(trial_ends_at=claimed_at+interval '24 hours')
);
alter table private.site_account_trial_claims enable row level security;
revoke all on private.site_account_trial_claims from public,anon,authenticated,service_role;

alter table public.site_billing_accounts add constraint site_billing_amount_trial_or_paid_check
check (amount_minor in (30000,70000,120000) or
 (amount_minor=0 and billing_status in ('trialing','paused','cancelled','completed')
  and billing_plan_id is null and pricing_version='dimw-free-trial-v1'
  and first_published_at is not null and trial_ends_at=first_published_at+interval '24 hours'
  and last_payment_at is null and razorpay_order_id is null and razorpay_payment_id is null
  and razorpay_subscription_id is null and razorpay_plan_id is null and razorpay_subscription_status is null
  and billing_period_start is null and billing_period_end is null));
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check;

create function private.prevent_site_billing_trial_reset()
returns trigger language plpgsql security definer set search_path=''
as $fn$
begin
 if (old.first_published_at,old.trial_ends_at) is distinct from (new.first_published_at,new.trial_ends_at)
 then raise exception 'site_billing_trial_timestamps_immutable' using errcode='23514'; end if;
 return new;
end;
$fn$;
revoke all on function private.prevent_site_billing_trial_reset() from public,anon,authenticated,service_role;
create trigger site_billing_trial_timestamps_immutable before update on public.site_billing_accounts
for each row execute function private.prevent_site_billing_trial_reset();

create function private.protect_site_trial_claim()
returns trigger language plpgsql security definer set search_path=''
as $fn$
begin
 if (new.owner_user_id,new.package_id,new.package_version,new.schema_version,new.claimed_at,new.trial_ends_at)
 is distinct from (old.owner_user_id,old.package_id,old.package_version,old.schema_version,old.claimed_at,old.trial_ends_at)
 or (new.claimed_project_id is not null and new.claimed_project_id is distinct from old.claimed_project_id)
 then raise exception 'trial_claim_immutable' using errcode='23514'; end if;
 return new;
end;
$fn$;
revoke all on function private.protect_site_trial_claim() from public,anon,authenticated,service_role;
create trigger site_trial_claim_immutable before update on private.site_account_trial_claims
for each row execute function private.protect_site_trial_claim();

create function private.protect_site_draft_template()
returns trigger language plpgsql security definer set search_path=''
as $fn$
begin
 if (new.project_id,new.owner_user_id,new.package_id,new.package_version,new.schema_version)
 is distinct from (old.project_id,old.owner_user_id,old.package_id,old.package_version,old.schema_version)
 then raise exception 'site_template_identity_immutable' using errcode='23514'; end if;
 return new;
end;
$fn$;
revoke all on function private.protect_site_draft_template() from public,anon,authenticated,service_role;
create trigger site_draft_template_immutable before update on public.site_drafts
for each row execute function private.protect_site_draft_template();

create function private.enforce_site_version_template()
returns trigger language plpgsql security definer set search_path=''
as $fn$
begin
 if not exists(select 1 from public.site_drafts d where d.project_id=new.project_id and d.owner_user_id=new.owner_user_id
  and (d.package_id,d.package_version,d.schema_version)=(new.package_id,new.package_version,new.schema_version))
 or exists(select 1 from public.site_versions v where v.project_id=new.project_id
  and (v.owner_user_id,v.package_id,v.package_version,v.schema_version) is distinct from
  (new.owner_user_id,new.package_id,new.package_version,new.schema_version))
 then raise exception 'site_template_identity_mismatch' using errcode='23514'; end if;
 return new;
end;
$fn$;
revoke all on function private.enforce_site_version_template() from public,anon,authenticated,service_role;
create trigger site_version_template_gate before insert on public.site_versions
for each row execute function private.enforce_site_version_template();

create function private.site_billing_has_trial_claim(p_project_id uuid,p_owner uuid)
returns boolean language sql security definer set search_path=''
as $fn$
select exists(
 select 1 from private.site_account_trial_claims c
 join public.site_billing_accounts b on b.project_id=c.claimed_project_id and b.owner_user_id=c.owner_user_id
 join public.site_drafts d on d.project_id=b.project_id and d.owner_user_id=b.owner_user_id
 where c.owner_user_id=p_owner and c.claimed_project_id=p_project_id
 and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at
 and c.trial_ends_at=c.claimed_at+interval '24 hours'
 and (c.package_id,c.package_version,c.schema_version)=(d.package_id,d.package_version,d.schema_version)
);
$fn$;
revoke all on function private.site_billing_has_trial_claim(uuid,uuid) from public,anon,authenticated,service_role;

create function private.site_billing_has_unpaid_trial(p_project_id uuid,p_owner uuid)
returns boolean language sql security definer set search_path=''
as $fn$
select exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=p_owner
 and b.billing_status in ('trialing','paused') and b.amount_minor=0 and b.pricing_version='dimw-free-trial-v1'
 and b.billing_plan_id is null and b.last_payment_at is null
 and b.razorpay_order_id is null and b.razorpay_payment_id is null
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and b.billing_period_start is null and b.billing_period_end is null
 and not b.cancel_at_period_end and b.cancelled_at is null and b.grace_ends_at is null
 and private.site_billing_has_trial_claim(p_project_id,p_owner));
$fn$;
revoke all on function private.site_billing_has_unpaid_trial(uuid,uuid) from public,anon,authenticated,service_role;

-- Exact Live payment evidence is required, with a genuine claim for a deferred
-- paid start. The historical predicate may be used for renewal, not access.
create function private.site_billing_has_live_period_proof(p_project_id uuid,p_owner uuid,p_at timestamptz)
returns boolean language sql security definer set search_path=''
as $fn$
select exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=p_owner
 and private.site_billing_has_verified_live_capture(p_project_id,p_owner,p_at)
 and (b.billing_period_start=b.last_payment_at or
   (b.billing_period_start=b.trial_ends_at and b.last_payment_at<b.trial_ends_at
     and private.site_billing_has_trial_claim(p_project_id,p_owner))));
$fn$;
revoke all on function private.site_billing_has_live_period_proof(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

create or replace function private.site_project_has_paid_publishing_entitlement(p_project_id uuid,p_owner_user_id uuid,p_checked_at timestamptz)
returns boolean language sql volatile security definer set search_path=''
as $fn$
select exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=p_owner_user_id
 and b.billing_status='active' and b.cancelled_at is null
 and b.billing_period_start<=p_checked_at and b.billing_period_end>p_checked_at
 and private.site_billing_has_live_period_proof(p_project_id,p_owner_user_id,p_checked_at));
$fn$;
revoke all on function private.site_project_has_paid_publishing_entitlement(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

create function private.site_project_has_active_trial(p_project_id uuid,p_owner uuid,p_checked_at timestamptz)
returns boolean language sql security definer set search_path=''
as $fn$
select exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=p_owner
 and private.site_billing_has_trial_claim(p_project_id,p_owner)
 and b.first_published_at<=p_checked_at and b.trial_ends_at>p_checked_at and b.cancelled_at is null
 and ((b.billing_status='trialing' and private.site_billing_has_unpaid_trial(p_project_id,p_owner))
 or (b.billing_status='active' and b.billing_period_start=b.trial_ends_at
 and private.site_billing_has_live_period_proof(p_project_id,p_owner,p_checked_at))));
$fn$;
revoke all on function private.site_project_has_active_trial(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

do $patch$
declare src text; anchor text := 'private.site_project_has_paid_publishing_entitlement(v_project_id, v_user_id, v_published_at)';
 rev text:='if v_draft.revision <> p_expected_revision then';
begin
 src:=pg_get_functiondef('public.publish_site_version(uuid,bigint)'::regprocedure);
 if length(src)-length(replace(src,anchor,''))<>length(anchor)
 or length(src)-length(replace(src,rev,''))<>length(rev) then raise exception 'publication_anchor_drift'; end if;
 src:=replace(src,rev,'if v_draft.revision is distinct from p_expected_revision then');
 src:=replace(src,anchor,'('||anchor||' or private.site_project_has_active_trial(v_project_id, v_user_id, v_published_at))');
 anchor:='  v_published_at := pg_catalog.clock_timestamp();';
 if length(src)-length(replace(src,anchor,''))<>length(anchor) then raise exception 'publication_gate_anchor_drift'; end if;
 execute replace(src,anchor,$new$  if not exists(select 1 from public.site_projects p where p.id=v_project_id and p.owner_user_id=v_user_id and p.status in ('draft','published')) then
    raise exception 'site_operation_not_authorized' using errcode='42501';
  end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
  v_published_at := pg_catalog.clock_timestamp();$new$);
end;
$patch$;

create function public.start_site_free_trial(p_site_draft_id uuid,p_expected_revision bigint)
returns table(project_id uuid,version_id uuid,version_number integer,slug text,published_at timestamptz)
language plpgsql security definer set search_path=''
as $fn$
declare v_owner uuid:=auth.uid(); v_project uuid; v_draft public.site_drafts%rowtype;
 v_claim private.site_account_trial_claims%rowtype; v_now timestamptz;
begin
 if v_owner is null or not coalesce(private.is_active_account_for_write(),false) then
  raise exception 'account_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform 1 from private.site_production_trial_release_settings s where s.singleton and s.enabled for share;
 if not found then raise exception 'free_trial_not_released' using errcode='42501'; end if;
 perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
 if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
 select d.project_id into v_project from public.site_drafts d where d.id=p_site_draft_id and d.owner_user_id=v_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 select d.* into v_draft from public.site_drafts d where d.id=p_site_draft_id and d.project_id=v_project and d.owner_user_id=v_owner for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if p_expected_revision is null or v_draft.revision is distinct from p_expected_revision then raise exception 'site_draft_revision_conflict' using errcode='40001'; end if;
 perform 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner and p.status in ('draft','published') for update;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 v_now:=clock_timestamp();
 select c.* into v_claim from private.site_account_trial_claims c where c.owner_user_id=v_owner for update;
 if found then
  if v_claim.claimed_project_id is distinct from v_project then raise exception 'account_trial_already_claimed' using errcode='55000'; end if;
  if not private.site_project_has_active_trial(v_project,v_owner,v_now) then raise exception 'trial_expired_or_unavailable' using errcode='55000'; end if;
 else
  if exists(select 1 from public.site_billing_accounts b where b.owner_user_id=v_owner)
   or exists(select 1 from public.site_publications p where p.owner_user_id=v_owner)
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
   or exists(select 1 from private.site_live_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,package_id,package_version,schema_version,claimed_at,trial_ends_at)
  values(v_owner,v_project,v_draft.package_id,v_draft.package_version,v_draft.schema_version,v_now,v_now+interval '24 hours');
  insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,pricing_version)
  values(v_project,v_owner,'trialing',v_now,v_now+interval '24 hours',0,'dimw-free-trial-v1');
 end if;
 return query select r.project_id,r.version_id,r.version_number,r.slug,r.published_at from public.publish_site_version(p_site_draft_id,p_expected_revision) r;
end;
$fn$;
revoke all on function public.start_site_free_trial(uuid,bigint) from public,anon,authenticated,service_role;

create or replace function private.site_project_has_public_entitlement_at(p_project_id uuid,p_checked_at timestamptz)
returns boolean language sql security definer set search_path=''
as $fn$
select exists(select 1 from public.site_projects p
 join public.site_publications pub on pub.project_id=p.id and pub.owner_user_id=p.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and p.status='published' and pub.is_published
 and exists(select 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled)
 and (private.site_project_has_paid_publishing_entitlement(p.id,p.owner_user_id,p_checked_at)
 or private.site_project_has_active_trial(p.id,p.owner_user_id,p_checked_at)));
$fn$;
revoke all on function private.site_project_has_public_entitlement_at(uuid,timestamptz) from public,anon,authenticated,service_role;

-- Classification is reused before reservation and durable provider claim.
create function private.live_checkout_state(p_project uuid,p_owner uuid,p_at timestamptz)
returns text language plpgsql security definer set search_path=''
as $fn$
declare b public.site_billing_accounts%rowtype; p public.site_projects%rowtype;
begin
 select * into p from public.site_projects s where s.id=p_project and s.owner_user_id=p_owner;
 if not found or p.status not in ('draft','published') then return 'review'; end if;
 if not exists(select 1 from public.site_drafts d join public.site_package_releases r
  on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
  where d.project_id=p_project and d.owner_user_id=p_owner and r.is_active) then return 'review'; end if;
 if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project and o.payment_mode<>'live'
  and o.status in ('pending','requesting','provider_unknown','created','paid')) then return 'review'; end if;
 select * into b from public.site_billing_accounts s where s.project_id=p_project and s.owner_user_id=p_owner;
 if not found then
  if p.status='draft' and not exists(select 1 from public.site_publications s where s.project_id=p_project)
   and not exists(select 1 from private.site_publishing_orders o where o.project_id=p_project and o.status='paid')
   and not exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=p_project and o.status='paid')
   then return 'new'; end if;
  return 'review';
 end if;
 if private.site_billing_has_unpaid_trial(p_project,p_owner)
  and b.first_published_at<=p_at and (b.billing_status='trialing' or b.trial_ends_at<=p_at) then return 'trial'; end if;
 if private.site_billing_has_live_period_proof(p_project,p_owner,p_at) then
  if b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>p_at then return 'active'; end if;
  if b.billing_status in ('active','paused','cancelled','completed') and b.billing_period_end<=p_at then return 'renewal'; end if;
 end if;
 return 'review';
end;
$fn$;
revoke all on function private.live_checkout_state(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- Source-anchored replacements: preserve paid retry, project locks and order shape.
do $patch$
declare src text; a text:='  if v_has_billing_row then'; z text:='  if v_has_existing_order then';
begin
 src:=pg_get_functiondef('public.create_site_live_publishing_order(uuid,text,uuid)'::regprocedure);
 if length(src)-length(replace(src,a,''))<>length(a) or length(src)-length(replace(src,z,''))<>length(z) or position(z in src)<=position(a in src)
 then raise exception 'live_checkout_classification_anchor_drift'; end if;
 src:=substring(src from 1 for position(a in src)-1)||$replacement$  if private.live_checkout_state(p_project_id,v_owner,v_checked_at)='active' then
    raise exception 'site_publishing_already_active' using errcode='55000';
  elsif private.live_checkout_state(p_project_id,v_owner,v_checked_at) not in ('new','trial','renewal') then
    raise exception 'billing_record_manual_review_required' using errcode='55000';
  end if;
  if exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=p_project_id and o.status in ('reserved','provider_unknown','created')) then
    raise exception 'live_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

$replacement$||substring(src from position(z in src));
 a:='  insert into private.site_publishing_orders (';
 if length(src)-length(replace(src,a,''))<>length(a) then raise exception 'live_checkout_insert_anchor_drift'; end if;
 execute replace(src,a,$new$  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'live_payment_checkout_not_released' using errcode='42501'; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
$new$||a);
 src:=pg_get_functiondef('public.claim_site_live_publishing_provider_request(uuid)'::regprocedure);
 a:='  update private.site_publishing_orders o';
 if length(src)-length(replace(src,a,''))<>length(a) then raise exception 'live_checkout_claim_anchor_drift'; end if;
 execute replace(src,a,$new$  perform 1 from private.site_live_checkout_release_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  perform 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled for share;
  if not found then return false; end if;
  if private.live_checkout_state(v_project_id,v_owner_id,clock_timestamp()) not in ('new','trial','renewal')
  or exists(select 1 from private.site_live_payment_upgrade_orders o where o.project_id=v_project_id and o.status in ('reserved','provider_unknown','created')) then return false; end if;
$new$||a);
end;
$patch$;
revoke all on function public.create_site_live_publishing_order(uuid,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.claim_site_live_publishing_provider_request(uuid) from public,anon,authenticated,service_role;

create function public.get_my_site_publishing_entitlement(p_project_id uuid)
returns table(entitlement_status text,entitlement_type text,starts_at timestamptz,expires_at timestamptz)
language plpgsql stable security definer set search_path=''
as $fn$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); v_project public.site_projects%rowtype; v_bill public.site_billing_accounts%rowtype;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 select p.* into v_project from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if v_project.status not in ('draft','published') or not exists(select 1 from private.site_asset_release_settings s where s.singleton and s.public_enforcement_enabled and s.private_asset_delivery_enabled) then
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz; return; end if;
 select b.* into v_bill from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner;
 if found then
  if private.site_project_has_paid_publishing_entitlement(p_project_id,v_owner,v_now)
  or (v_bill.billing_status='active' and private.site_project_has_active_trial(p_project_id,v_owner,v_now) and private.site_billing_has_live_period_proof(p_project_id,v_owner,v_now)) then
   return query select 'active'::text,'paid'::text,v_bill.billing_period_start,v_bill.billing_period_end; return; end if;
  if private.site_project_has_active_trial(p_project_id,v_owner,v_now) then
   return query select 'active'::text,'trial'::text,v_bill.first_published_at,v_bill.trial_ends_at; return; end if;
  if v_bill.billing_status in ('active','paused','cancelled','completed') and v_bill.billing_period_end<=v_now
   and private.site_billing_has_live_period_proof(p_project_id,v_owner,v_now) then
   return query select 'expired'::text,'paid'::text,v_bill.billing_period_start,v_bill.billing_period_end; return; end if;
  if private.site_billing_has_unpaid_trial(p_project_id,v_owner) and v_bill.trial_ends_at<=v_now then
   return query select 'expired'::text,'trial'::text,v_bill.first_published_at,v_bill.trial_ends_at; return; end if;
  return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz; return;
 end if;
 if v_project.status='draft' and exists(select 1 from private.site_production_trial_release_settings s where s.singleton and s.enabled)
 and private.live_checkout_state(p_project_id,v_owner,v_now)='new'
 and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts b where b.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications p where p.owner_user_id=v_owner)
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_live_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid')) then
 return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;
$fn$;
revoke all on function public.get_my_site_publishing_entitlement(uuid) from public,anon,authenticated,service_role;
commit;
