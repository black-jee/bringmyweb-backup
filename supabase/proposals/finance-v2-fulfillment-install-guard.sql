create temp table finance_v2_install_baseline on commit drop as select id,private.site_project_has_preview_entitlement(id) preview,public.site_project_has_public_entitlement(id) public_allowed from public.site_projects;
-- Finance V2 settlement and publication adapter. No existing row is migrated.
-- Closed readiness: install only after actual-schema rollback validation.
do $$begin
 if md5(pg_get_functiondef('private.finance_v2_price(uuid,uuid,uuid,integer)'::regprocedure)) is distinct from 'e4c2d854b7735159a5033ef196dcef96' then raise exception 'finance_v2_baseline_changed_finance_v2_price';end if;
 if md5(pg_get_functiondef('private.test_billing_has_verified_capture(uuid,uuid,timestamp with time zone)'::regprocedure)) is distinct from '87540d7b9009f320f128e5a310636a98' then raise exception 'finance_v2_baseline_changed_test_billing_has_verified_capture';end if;
 if exists(select 1 from private.finance_v2_orders) then raise exception 'finance_v2_requires_empty_order_baseline';end if;
end $$;
alter table private.finance_v2_checkout_release add column fulfillment_ready boolean not null default false;
alter table private.finance_v2_orders drop constraint finance_v2_orders_status_check;
alter table private.finance_v2_orders add constraint finance_v2_orders_status_check check(status in ('reserved','cancelled','fulfilled'));
create table private.finance_v2_settlements(
 order_id uuid primary key references private.finance_v2_captures(order_id),
 account_id uuid not null,project_id uuid not null,package_id text not null,
 version_id uuid not null, starts_at timestamptz not null, expires_at timestamptz not null,
 coverage_starts_at timestamptz not null, fulfilled_at timestamptz not null,
 prior_order_id uuid references private.finance_v2_settlements(order_id),
 check(coverage_starts_at<=starts_at and starts_at<expires_at and fulfilled_at<=starts_at),
 check(prior_order_id is distinct from order_id)
);
alter table private.finance_v2_settlements enable row level security;
revoke all on private.finance_v2_settlements from public,anon,authenticated,service_role;
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check;
alter table public.site_billing_accounts add constraint site_billing_accounts_amount_minor_check check((pricing_version<>'bmw-finance-v2-test' and ((((pricing_version <> 'bmw-commercial-test-v1'::text) AND (amount_minor = ANY (ARRAY[30000, 70000, 120000]))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = ANY (ARRAY['commercial_test_90d'::text, 'commercial_test_365d'::text])) AND ((amount_minor >= 5000) AND (amount_minor <= 10000000))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = 'commercial_test_flex'::text) AND ((amount_minor >= 1000) AND (amount_minor <= 300000))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = 'commercial_test_monthly'::text) AND ((amount_minor >= 1000) AND (amount_minor <= 10000000)))))) or (pricing_version='bmw-finance-v2-test' and amount_minor between 1000 and 10000000));
alter table public.site_billing_accounts drop constraint site_billing_accounts_plan_id_check;
alter table public.site_billing_accounts add constraint site_billing_accounts_plan_id_check check((pricing_version<>'bmw-finance-v2-test' and ((((pricing_version <> 'bmw-commercial-test-v1'::text) AND ((billing_plan_id IS NULL) OR (billing_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text])))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id IS NOT NULL) AND (billing_plan_id = ANY (ARRAY['commercial_test_90d'::text, 'commercial_test_365d'::text, 'commercial_test_flex'::text]))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = 'commercial_test_monthly'::text))))) or (pricing_version='bmw-finance-v2-test' and billing_plan_id is not null and billing_plan_id ~ '^fv2_[0-9a-f]{32}$'));

create function private.finance_v2_billing_matches(b public.site_billing_accounts) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.finance_v2_settlements s
 join private.finance_v2_orders o on o.id=s.order_id
 join private.finance_v2_captures c on c.order_id=o.id
 join private.finance_v2_provider_orders p on p.order_id=o.id
 where b.pricing_version='bmw-finance-v2-test' and s.account_id=b.owner_user_id and s.project_id=b.project_id
 and o.account_id=s.account_id and o.project_id=s.project_id and o.package_id=s.package_id
 and o.payment_mode='test' and b.currency='INR' and c.currency=b.currency and o.currency=b.currency
 and o.amount_minor=b.amount_minor and c.amount_minor=o.amount_minor and p.status='captured'
 and p.provider_order_id=c.provider_order_id and b.razorpay_order_id=c.provider_order_id and b.razorpay_payment_id=c.provider_payment_id
 and b.billing_plan_id='fv2_'||replace(o.plan_id::text,'-','')
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and b.billing_period_start=s.starts_at and b.billing_period_end=s.expires_at and b.last_payment_at=s.fulfilled_at
 and s.expires_at=s.starts_at+make_interval(hours=>o.duration_days*24));
$$;
revoke all on function private.finance_v2_billing_matches(public.site_billing_accounts) from public,anon,authenticated,service_role;
create function private.finance_v2_guard_billing() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.pricing_version='bmw-finance-v2-test' and new.pricing_version is distinct from old.pricing_version then raise exception 'finance_v2_billing_version_immutable' using errcode='23514';end if;
 if new.pricing_version='bmw-finance-v2-test' and not private.finance_v2_billing_matches(new) then raise exception 'finance_v2_billing_evidence_mismatch' using errcode='23514';end if;
 return new;
end $$;
revoke all on function private.finance_v2_guard_billing() from public,anon,authenticated,service_role;
create trigger finance_v2_guard_billing before insert or update on public.site_billing_accounts for each row execute function private.finance_v2_guard_billing();
create function private.finance_v2_has_verified_capture(p_project uuid,p_owner uuid,p_at timestamptz) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.site_billing_accounts b
 join private.finance_v2_settlements s on s.project_id=b.project_id and s.account_id=b.owner_user_id
 join private.finance_v2_orders o on o.id=s.order_id and o.status='fulfilled'
 join private.finance_v2_captures c on c.order_id=o.id
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id and v.package_id=s.package_id
 where b.project_id=p_project and b.owner_user_id=p_owner and b.razorpay_order_id=c.provider_order_id and b.razorpay_payment_id=c.provider_payment_id
 and private.finance_v2_billing_matches(b) and s.fulfilled_at<=p_at and c.recorded_at<=p_at and s.coverage_starts_at<=p_at);
$$;
revoke all on function private.finance_v2_has_verified_capture(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.test_billing_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select private.finance_v2_has_verified_capture(p_project,p_owner,p_at) or private.commercial_test_has_verified_capture(p_project,p_owner,p_at) or exists(select 1 from public.site_billing_accounts b where b.project_id=p_project and b.owner_user_id=p_owner
 and b.currency='INR' and b.pricing_version='dimw-test-one-time-v1' and b.last_payment_at<=p_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and ((b.billing_plan_id='publish_1_month' and b.amount_minor=30000 and b.billing_period_end=b.billing_period_start+interval '30 days')
 or (b.billing_plan_id='publish_3_months' and b.amount_minor=70000 and b.billing_period_end=b.billing_period_start+interval '90 days')
 or (b.billing_plan_id='publish_6_months' and b.amount_minor=120000 and b.billing_period_end=b.billing_period_start+interval '180 days'))
 and (exists(select 1 from private.site_test_payment_orders o join private.site_test_payment_webhook_events e on e.order_id=o.id
 where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.status='paid' and o.verification_status='verified' and o.replaced_by is null
 and o.plan_id=b.billing_plan_id and o.amount_minor=b.amount_minor and o.currency=b.currency
 and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at
 and b.billing_period_end=b.billing_period_start+make_interval(days=>o.duration_days)
 and (b.billing_period_start=o.paid_at or (b.billing_period_start=b.trial_ends_at and o.paid_at<b.trial_ends_at
 and exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours')))
 and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at<=p_at and e.event_created_at<=p_at
 and e.verification_source in ('webhook','checkout_api','reconciliation_api'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o join private.site_test_payment_upgrade_webhook_events e on e.upgrade_order_id=o.id
 where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.status='paid' and o.target_plan_id=b.billing_plan_id and o.target_amount_minor=b.amount_minor
 and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at and b.billing_period_start=o.paid_at
 and b.billing_period_end=o.paid_at+make_interval(days=>o.target_duration_days)
 and o.amount_due_minor>0 and o.amount_due_minor=o.target_amount_minor-o.unused_credit_minor
 and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at<=p_at and e.event_created_at<=p_at
 and e.verification_source in ('webhook','checkout_api','reconciliation_api'))));
$function$;
CREATE OR REPLACE FUNCTION private.finance_v2_price(p_actor uuid, p_draft uuid, p_plan uuid, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.site_drafts%rowtype; v private.finance_v2_plan_revisions%rowtype; first_purchase boolean; due integer;
begin
 if p_actor is null or p_actor is distinct from auth.uid() or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select s.* into d from public.site_drafts s join public.site_projects p on p.id=s.project_id and p.owner_user_id=s.owner_user_id
 join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(s.package_id,s.package_version,s.schema_version)
 where s.id=p_draft and s.owner_user_id=p_actor and p.status in ('draft','published') and rel.is_active;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select r.* into v from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions x where x.plan_id=p.id order by x.revision desc limit 1) r
 where p.id=p_plan and p.package_id=d.package_id;
 if not found or not v.enabled or v.revision is distinct from p_revision then raise exception 'finance_v2_price_changed' using errcode='40001';end if;
 -- Do not regrant first-purchase discounts to historically paid accounts.
 -- Verified V2 capture evidence must be included when settlement is installed.
 first_purchase:=not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_actor)
 and not exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_actor);
 due:=case when first_purchase and v.first_amount_minor is not null then v.first_amount_minor else v.amount_minor end;
 return jsonb_build_object('plan_id',v.plan_id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',due,'regular_minor',v.amount_minor,'price_reason',case when due<v.amount_minor then 'first_purchase' else 'regular' end,'currency','INR','project_id',d.project_id,'draft_id',d.id,'draft_revision',d.revision,'package_id',d.package_id,'payment_enabled',private.finance_v2_pilot_allowed(p_actor));
end $function$;

create function public.finance_v2_fulfill(p_order uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; s private.finance_v2_settlements%rowtype; prior private.finance_v2_settlements%rowtype;
 p public.site_projects%rowtype; d public.site_drafts%rowtype; pub public.site_publications%rowtype; b public.site_billing_accounts%rowtype;
 actor uuid; project uuid; at_time timestamptz; start_at timestamptz; end_at timestamptz; coverage_at timestamptz; v_version_id uuid; v_version_number integer; state text;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select account_id,project_id into actor,project from private.finance_v2_orders where id=p_order;
 if not found then raise exception 'finance_v2_order_unavailable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended(project::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||project::text,0));
 select * into strict o from private.finance_v2_orders where id=p_order for update;
 select * into s from private.finance_v2_settlements where order_id=p_order;
 if found then
  if o.status<>'fulfilled' then raise exception 'finance_v2_settlement_conflict' using errcode='23514';end if;
  return jsonb_build_object('applied',false,'order_id',o.id,'project_id',project,'expires_at',s.expires_at);
 end if;
 if not exists(select 1 from private.finance_v2_checkout_release where singleton and fulfillment_ready for share) then raise exception 'finance_v2_fulfillment_closed' using errcode='55000';end if;
 select * into c from private.finance_v2_captures where order_id=p_order;
 if not found or o.status<>'reserved' or not exists(select 1 from private.finance_v2_provider_orders z where z.order_id=o.id and z.status='captured' and z.provider_order_id=c.provider_order_id) or c.amount_minor<>o.amount_minor or c.currency<>o.currency then raise exception 'finance_v2_verified_capture_required' using errcode='55000';end if;
 if not exists(select 1 from auth.users u where u.id=actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_account_unavailable' using errcode='42501';end if;
 perform private.commercial_test_assert_new_intent(actor,project,null);
 select * into p from public.site_projects x where x.id=project and x.owner_user_id=actor for update;
 if not found or p.status not in ('draft','published') then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select x.* into d from public.site_drafts x join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=o.draft_id and x.project_id=project and x.owner_user_id=actor and x.package_id=o.package_id and x.revision=o.draft_revision and rel.is_active for update of x;
 if not found or not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready()
 or not private.site_legal_public_access_allowed(project) or not private.site_legal_action_allowed(actor,project,d.id,d.revision)
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select * into pub from public.site_publications x where x.project_id=project for update;
 select * into b from public.site_billing_accounts x where x.project_id=project for update;
 at_time:=statement_timestamp();state:=private.test_checkout_state(project,actor,at_time);
 -- Legacy paid and complimentary conversion require separate reconciliation.
 -- Do not silently overwrite their billing proof or outstanding rights.
 if state not in ('new','trial','active','renewal') or (state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test') then raise exception 'finance_v2_legacy_conversion_review_required' using errcode='55000';end if;
 start_at:=at_time;coverage_at:=at_time;
 if state='trial' then start_at:=greatest(at_time,b.trial_ends_at);
 elsif state in ('active','renewal') then
  select s0.* into prior from private.finance_v2_settlements s0 join private.finance_v2_captures c0 on c0.order_id=s0.order_id
  where s0.account_id=actor and s0.project_id=project and c0.provider_order_id=b.razorpay_order_id and c0.provider_payment_id=b.razorpay_payment_id;
  if not found or not private.finance_v2_billing_matches(b) then raise exception 'finance_v2_previous_validity_unverified' using errcode='55000';end if;
  if state='active' then start_at:=greatest(at_time,prior.expires_at);coverage_at:=prior.coverage_starts_at;end if;
 end if;
 end_at:=start_at+make_interval(hours=>o.duration_days*24);
 if state='new' then
  select coalesce(max(x.version_number),0)+1 into v_version_number from public.site_versions x where x.project_id=project;
  insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document)
  values(project,actor,v_version_number,d.package_id,d.package_version,d.schema_version,d.document) returning id into v_version_id;
 else
  if pub.version_id is null or not exists(select 1 from public.site_versions v where v.id=pub.version_id and v.project_id=project and v.owner_user_id=actor and v.package_id=d.package_id and v.package_version=d.package_version and v.schema_version=d.schema_version) or not private.site_legal_version_access_allowed(project,pub.version_id) then raise exception 'finance_v2_publication_version_mismatch' using errcode='55000';end if;
  v_version_id:=pub.version_id;
 end if;
 insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,version_id,starts_at,expires_at,coverage_starts_at,fulfilled_at,prior_order_id)
 values(o.id,actor,project,o.package_id,v_version_id,start_at,end_at,coverage_at,at_time,prior.order_id);
 if state='new' then
  insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
  values(project,actor,'active',o.amount_minor,'INR','bmw-finance-v2-test','fv2_'||replace(o.plan_id::text,'-',''),c.provider_order_id,c.provider_payment_id,start_at,end_at,at_time);
  insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(project,actor,v_version_id,true,at_time,at_time);
 else
  update public.site_billing_accounts x set billing_status='active',amount_minor=o.amount_minor,currency='INR',pricing_version='bmw-finance-v2-test',billing_plan_id='fv2_'||replace(o.plan_id::text,'-',''),razorpay_order_id=c.provider_order_id,razorpay_payment_id=c.provider_payment_id,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,billing_period_start=start_at,billing_period_end=end_at,grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,last_payment_at=at_time,updated_at=at_time where x.project_id=project and x.owner_user_id=actor;
  if not found then raise exception 'finance_v2_billing_restore_failed';end if;
  update public.site_publications x set is_published=true,updated_at=at_time where x.project_id=project and x.owner_user_id=actor and x.version_id=v_version_id;
  if not found then raise exception 'finance_v2_publication_restore_failed';end if;
 end if;
 update public.site_projects x set status='published',updated_at=at_time where x.id=project and x.owner_user_id=actor;
 update private.finance_v2_orders set status='fulfilled' where id=o.id;
 if not coalesce(private.site_project_has_preview_entitlement(project),false) then raise exception 'finance_v2_publication_not_verified' using errcode='55000';end if;
 return jsonb_build_object('applied',true,'order_id',o.id,'project_id',project,'expires_at',end_at);
end $$;
revoke all on function public.finance_v2_fulfill(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_fulfill(uuid) to service_role;

-- Fail before charging when legacy paid/complimentary conversion is not supported.
do $$begin if md5(pg_get_functiondef('public.finance_v2_claim_provider(uuid,uuid)'::regprocedure)) is distinct from '5d70e329dea36409f9660252d1f707ca' then raise exception 'finance_v2_baseline_changed_finance_v2_claim_provider';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_claim_provider(p_order uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype; claimed boolean:=false;
begin
 if p_actor is null then raise exception 'finance_v2_actor_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found or o.status<>'reserved' then raise exception 'finance_v2_order_not_available' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 if not found then
  if not exists(select 1 from auth.users u where u.id=p_actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_account_unavailable' using errcode='42501';end if;
  perform 1 from private.finance_v2_checkout_release where singleton for share;
  if not private.finance_v2_pilot_allowed(p_actor) or not exists(select 1 from private.finance_v2_checkout_release where singleton and provider_ready) then raise exception 'finance_v2_provider_closed' using errcode='55000';end if;
  perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
  perform private.commercial_test_assert_new_intent(p_actor,o.project_id,null);
  if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(o.project_id)
  or not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version) where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=p_actor and d.package_id=o.package_id and d.revision=o.draft_revision and r.is_active)
  or not private.site_legal_action_allowed(p_actor,o.project_id,o.draft_id,o.draft_revision)
  or (private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=o.project_id and b0.owner_user_id=p_actor and b0.pricing_version='bmw-finance-v2-test'))) then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
  insert into private.finance_v2_provider_orders(order_id,receipt,status) values(o.id,'fv2_'||replace(o.id::text,'-',''),'requesting') returning * into s;
  claimed:=true;
 end if;
 return jsonb_build_object('claimed',claimed,'order_id',o.id,'receipt',s.receipt,'status',s.status,'provider_order_id',s.provider_order_id,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days);
end $function$;
do $$begin if md5(pg_get_functiondef('public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid)'::regprocedure)) is distinct from 'c9aa0a9e05dafa8a610f87079f86b5db' then raise exception 'finance_v2_baseline_changed_finance_v2_reserve_order';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_reserve_order(p_draft uuid, p_plan uuid, p_revision integer, p_expected_amount_minor integer, p_expected_draft_revision bigint, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); q jsonb; o private.finance_v2_orders%rowtype; d public.site_drafts%rowtype; rate integer;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_request is null or p_expected_amount_minor is null or p_expected_draft_revision is null then raise exception 'finance_v2_order_identity_required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Exact replay stays available even if catalogue price or pilot changes.
 select * into o from private.finance_v2_orders where account_id=actor and request_id=p_request;
 if found then
  if (o.draft_id,o.plan_id,o.plan_revision,o.amount_minor,o.draft_revision) is distinct from (p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision) then raise exception 'finance_v2_request_conflict' using errcode='23505';end if;
  return private.finance_v2_order_view(o);
 end if;
 perform 1 from private.finance_v2_checkout_release where singleton for share;
 if not private.finance_v2_pilot_allowed(actor) then raise exception 'finance_v2_checkout_closed' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_orders where account_id=actor and status='reserved') then raise exception 'finance_v2_existing_order' using errcode='55000';end if;
 select * into d from public.site_drafts where id=p_draft and owner_user_id=actor;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(d.project_id::text,0));
 -- Temporary compatibility guard for outstanding old orders and site bindings.
 -- Must be consolidated into one cross-generation guard before pilot release.
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(d.project_id)
 or not private.site_legal_action_allowed(actor,d.project_id,p_draft,p_expected_draft_revision)
 or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=d.project_id and b0.owner_user_id=actor and b0.pricing_version='bmw-finance-v2-test')))
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||d.package_id,0));
 q:=private.finance_v2_price(actor,p_draft,p_plan,p_revision);
 if (q->>'amount_minor')::integer is distinct from p_expected_amount_minor or (q->>'draft_revision')::bigint is distinct from p_expected_draft_revision then raise exception 'finance_v2_price_or_draft_changed' using errcode='40001';end if;
 select affiliate_bps into strict rate from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_revision;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(actor,d.project_id,p_draft,p_expected_draft_revision,d.package_id,p_plan,p_revision,p_request,q->>'label',(q->>'days')::integer,p_expected_amount_minor,(q->>'regular_minor')::integer,q->>'price_reason',rate) returning * into o;
 return private.finance_v2_order_view(o);
end $function$;

do $$begin if exists(select 1 from finance_v2_install_baseline b where b.preview is distinct from private.site_project_has_preview_entitlement(b.id) or b.public_allowed is distinct from public.site_project_has_public_entitlement(b.id)) then raise exception 'legacy entitlement changed';end if;if exists(select 1 from private.finance_v2_checkout_release where enabled or provider_ready or fulfillment_ready) then raise exception 'finance_v2_release_not_closed';end if;end $$;