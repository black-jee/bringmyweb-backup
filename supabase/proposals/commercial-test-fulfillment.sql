-- Testing001 commercial fulfillment proposal. Depends on commercial-test-order-terms.sql.
-- Keep uninstalled until the entire checkout/recovery/offer lifecycle is verified.
-- BEGIN INSTALLED DEFINITION GUARD
do $$
begin
 if md5(pg_get_functiondef('public.complete_site_test_payment_order(text,text,integer,text)'::regprocedure)) is distinct from 'c7c0b17cc1f651b0b295b121c3049968'
 or md5(pg_get_functiondef('private.test_billing_has_verified_capture(uuid,uuid,timestamptz)'::regprocedure)) is distinct from 'fff6fd4c2e39b6f75ad396df960ae39d'
 or md5(pg_get_functiondef('public.claim_site_test_payment_provider_request(uuid)'::regprocedure)) is distinct from '737ce6b2a516f7d7a9210d4245451e30'
 or md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure)) is distinct from '0416ce5866bca55cf81e4b1afe345787'
 then raise exception 'commercial_finalizer_baseline_changed'; end if;
end $$;
-- END INSTALLED DEFINITION GUARD

create table private.commercial_test_settlements (
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 provider_order_id text not null unique,
 provider_payment_id text not null unique,
 version_id uuid not null,
 duration_days integer not null check(duration_days in (90,365)),
 starts_at timestamptz not null,
 expires_at timestamptz not null,
 paid_at timestamptz not null,
 coverage_starts_at timestamptz not null,
 prior_provider_order_id text,
 prior_expires_at timestamptz,
 check(coverage_starts_at<=paid_at),
 check((prior_provider_order_id is null)=(prior_expires_at is null)),
 check(prior_expires_at is null or (prior_provider_order_id<>provider_order_id and prior_expires_at>paid_at and starts_at=prior_expires_at)),
 check(starts_at>=paid_at),
 check(expires_at=starts_at+make_interval(hours=>duration_days*24))
);
alter table private.commercial_test_settlements enable row level security;
revoke all on private.commercial_test_settlements from public,anon,authenticated,service_role;

create function private.commercial_test_immutable_evidence()
returns trigger language plpgsql set search_path='' as $$
begin
 raise exception 'commercial_frozen_evidence_immutable' using errcode='55000';
end $$;
create trigger commercial_test_terms_immutable before update or delete on private.commercial_test_order_terms
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_test_settlement_immutable before update or delete on private.commercial_test_settlements
 for each row execute function private.commercial_test_immutable_evidence();
revoke all on function private.commercial_test_immutable_evidence() from public,anon,authenticated,service_role;

-- The legacy constraints stay equally strict. Commercial billing can only reference a
-- frozen order and settlement via the trigger below. It is not an independent price source.
alter table public.site_billing_accounts
 drop constraint site_billing_accounts_amount_minor_check,
 drop constraint site_billing_accounts_plan_id_check,
 add constraint site_billing_accounts_amount_minor_check check(
   (pricing_version<>'bmw-commercial-test-v1' and amount_minor in (30000,70000,120000))
   or (pricing_version='bmw-commercial-test-v1' and amount_minor between 50000 and 10000000)),
 add constraint site_billing_accounts_plan_id_check check(
   (pricing_version<>'bmw-commercial-test-v1' and (billing_plan_id is null or billing_plan_id in ('publish_1_month','publish_3_months','publish_6_months')))
   or (pricing_version='bmw-commercial-test-v1' and billing_plan_id is not null and billing_plan_id in ('commercial_test_90d','commercial_test_365d')));

create function private.commercial_test_billing_matches_settlement(b public.site_billing_accounts)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.commercial_test_settlements s
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  join private.site_test_payment_orders o on o.id=t.order_id and o.commercial_terms_id=t.order_id
  where b.pricing_version='bmw-commercial-test-v1' and t.payment_mode='test'
   and o.owner_user_id=t.account_id and o.project_id=t.project_id and o.client_request_id=t.request_id
   and b.owner_user_id=t.account_id and b.project_id=t.project_id
   and b.billing_plan_id=t.plan_id and o.plan_id=t.plan_id
   and b.amount_minor=t.amount_minor and o.amount_minor=t.amount_minor
   and b.currency=t.currency and o.currency=t.currency and t.currency='INR'
   and s.duration_days=t.duration_days and o.duration_days=t.duration_days
   and b.razorpay_order_id=s.provider_order_id and o.provider_order_id=s.provider_order_id
   and b.razorpay_payment_id=s.provider_payment_id
   and b.last_payment_at=s.paid_at and b.billing_period_start=s.starts_at and b.billing_period_end=s.expires_at
   and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
   and o.replaced_by is null);
$$;
revoke all on function private.commercial_test_billing_matches_settlement(public.site_billing_accounts) from public,anon,authenticated,service_role;

create function private.commercial_test_guard_billing()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.pricing_version='bmw-commercial-test-v1' and not coalesce(private.commercial_test_billing_matches_settlement(new),false) then
   raise exception 'commercial_billing_settlement_mismatch' using errcode='23514';
 end if;
 return new;
end $$;
create trigger commercial_test_guard_billing before insert or update on public.site_billing_accounts
 for each row execute function private.commercial_test_guard_billing();
revoke all on function private.commercial_test_guard_billing() from public,anon,authenticated,service_role;

create function private.commercial_test_has_verified_capture(p_project uuid,p_owner uuid,p_at timestamptz)
returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from public.site_billing_accounts b
  join private.commercial_test_settlements s on s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  join private.site_test_payment_orders o on o.id=s.order_id
  join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
  join public.site_versions v on v.id=pub.version_id and v.project_id=pub.project_id and v.owner_user_id=pub.owner_user_id and v.package_id=t.package_id
  where b.project_id=p_project and b.owner_user_id=p_owner
   and private.commercial_test_billing_matches_settlement(b)
   and o.status='paid' and o.verification_status='verified'
   and o.provider_payment_id=s.provider_payment_id and o.paid_at=s.paid_at
   and o.finalized_version_id=s.version_id and o.finalized_published_at is not null and s.paid_at<=p_at
   and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
      and e.provider_payment_id=s.provider_payment_id and e.processing_status='processed'
      and e.processed_at<=p_at and e.event_created_at<=p_at and e.verification_source in ('webhook','checkout_api','reconciliation_api')));
$$;
revoke all on function private.commercial_test_has_verified_capture(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.test_billing_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select private.commercial_test_has_verified_capture(p_project,p_owner,p_at) or exists(select 1 from public.site_billing_accounts b where b.project_id=p_project and b.owner_user_id=p_owner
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

CREATE OR REPLACE FUNCTION public.complete_site_test_payment_order(p_provider_order_id text, p_provider_payment_id text, p_amount_minor integer, p_currency text)
 RETURNS TABLE(applied boolean, order_id uuid, project_id uuid, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.site_test_payment_orders%rowtype; b public.site_billing_accounts%rowtype; p public.site_projects%rowtype; pub public.site_publications%rowtype; d public.site_drafts%rowtype;
 t private.commercial_test_order_terms%rowtype; settled private.commercial_test_settlements%rowtype;
 v_commercial boolean; v_pricing text;
 v_coverage_start timestamptz; v_prior_order text; v_prior_end timestamptz;
 v_owner uuid; v_project uuid; v_at timestamptz; v_start timestamptz; v_end timestamptz; v_state text; v_version uuid; v_number integer;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 if p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_provider_payment_id is null or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_amount_minor is null or p_currency is distinct from 'INR' then raise exception 'invalid_test_payment_reference' using errcode='22023'; end if;
 select x.owner_user_id,x.project_id into v_owner,v_project from private.site_test_payment_orders x where x.provider_order_id=p_provider_order_id;
 if not found or v_owner is null or v_project is null then raise exception 'test_payment_order_not_found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true') or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner) then raise exception 'account_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 select x.* into o from private.site_test_payment_orders x where x.provider_order_id=p_provider_order_id and x.owner_user_id=v_owner and x.project_id=v_project for update;
 if not found or o.amount_minor is distinct from p_amount_minor or o.currency is distinct from p_currency or o.replaced_by is not null
 then raise exception 'test_payment_amount_or_reference_collision' using errcode='23514'; end if;
 v_commercial:=o.commercial_terms_id is not null;
 v_pricing:='dimw-test-one-time-v1';
 if v_commercial then
   select * into strict t from private.commercial_test_order_terms ct where ct.order_id=o.id;
   if t.payment_mode<>'test' or t.account_id is distinct from v_owner or t.project_id is distinct from v_project
      or t.request_id is distinct from o.client_request_id or t.amount_minor is distinct from o.amount_minor
      or t.currency is distinct from o.currency or t.plan_id is distinct from o.plan_id
      or t.duration_days is distinct from o.duration_days or o.commercial_terms_id is distinct from t.order_id then
       raise exception 'commercial_order_terms_mismatch' using errcode='23514';
   end if;
   v_pricing:='bmw-commercial-test-v1';
 elsif not ((o.plan_id='publish_1_month' and o.amount_minor=30000 and o.duration_days=30) or (o.plan_id='publish_3_months' and o.amount_minor=70000 and o.duration_days=90) or (o.plan_id='publish_6_months' and o.amount_minor=120000 and o.duration_days=180)) then
   raise exception 'test_payment_amount_or_reference_collision' using errcode='23514';
 end if;
 select x.* into p from public.site_projects x where x.id=v_project and x.owner_user_id=v_owner for update;
 if not found or p.status not in ('draft','published') then raise exception 'test_payment_site_not_publishable' using errcode='42501'; end if;
 select x.* into pub from public.site_publications x where x.project_id=v_project for update;
 select x.* into b from public.site_billing_accounts x where x.project_id=v_project and x.owner_user_id=v_owner for update;
 v_at:=clock_timestamp();
 if not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id and e.provider_payment_id=p_provider_payment_id and e.processing_status in ('received','processed') and e.event_created_at<=v_at and e.verification_source in ('webhook','checkout_api','reconciliation_api')) then raise exception 'test_payment_verified_evidence_required' using errcode='55000'; end if;
 if o.status='paid' then
  if o.provider_payment_id is distinct from p_provider_payment_id or o.verification_status is distinct from 'verified' or o.paid_at is null then raise exception 'test_payment_payment_id_collision' using errcode='23514'; end if;
  if v_commercial then
    select * into settled from private.commercial_test_settlements ct where ct.order_id=o.id;
    if found and settled.provider_order_id=o.provider_order_id and settled.provider_payment_id=o.provider_payment_id
       and settled.paid_at=o.paid_at and settled.version_id=o.finalized_version_id and o.finalized_published_at is not null then
       -- A replay confirms historical fulfillment; it never extends current access.
       return query select false,o.id,v_project,p.slug,o.finalized_published_at; return;
    end if;
  else
  if o.finalized_version_id is not null and o.finalized_published_at is not null and b.razorpay_order_id=o.provider_order_id and b.razorpay_payment_id=o.provider_payment_id and private.test_checkout_state(v_project,v_owner,v_at)='active' and p.status='published' and pub.is_published then return query select false,o.id,v_project,p.slug,pub.published_at; return; end if;
  end if;
  raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
 end if;
 if o.status<>'created' or o.verification_status<>'pending' or o.provider_payment_id is not null or o.paid_at is not null or o.checkout_verified_at is not null then raise exception 'test_payment_order_not_created' using errcode='55000'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
 if exists(select 1 from private.site_test_payment_upgrade_orders x where x.project_id=v_project and x.status in ('reserved','provider_unknown','created')) then raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000'; end if;
 v_state:=private.test_checkout_state(v_project,v_owner,v_at);
 if not coalesce(private.commercial_test_checkout_state_allowed(v_project,v_owner,v_at,v_commercial),false) then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
 v_start:=case when v_state='trial' then greatest(v_at,b.trial_ends_at)
               when v_commercial and v_state='active' then greatest(v_at,b.billing_period_end)
               else v_at end;
 v_coverage_start:=v_at;
 if v_commercial and v_state='active' then
   v_prior_order:=b.razorpay_order_id;
   v_prior_end:=b.billing_period_end;
   if v_prior_order is null or v_prior_end is null or v_prior_end<=v_at then raise exception 'commercial_renewal_prior_period_unavailable'; end if;
   if b.pricing_version='bmw-commercial-test-v1' then
     select ct.coverage_starts_at into strict v_coverage_start from private.commercial_test_settlements ct where ct.provider_order_id=v_prior_order and ct.provider_payment_id=b.razorpay_payment_id;
   else
     v_coverage_start:=least(v_at,b.billing_period_start);
   end if;
 end if;
 v_end:=case when v_commercial then v_start+make_interval(hours=>o.duration_days*24) else v_start+make_interval(days=>o.duration_days) end;
 if v_commercial then
   select x.* into d from public.site_drafts x join public.site_package_releases r
    on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
    where x.id=t.draft_id and x.project_id=v_project and x.owner_user_id=v_owner
      and x.package_id=t.package_id and r.is_active for update of x;
   if not found then raise exception 'commercial_frozen_draft_unavailable' using errcode='55000'; end if;
   if v_state<>'new' and not exists(select 1 from public.site_versions x where x.id=pub.version_id
      and x.project_id=v_project and x.owner_user_id=v_owner and x.package_id=t.package_id
      and x.package_version=d.package_version and x.schema_version=d.schema_version) then
      raise exception 'commercial_frozen_template_mismatch' using errcode='55000';
   end if;
 end if;
 if v_state='new' then
 if not v_commercial then
 select x.* into d from public.site_drafts x join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version) where x.project_id=v_project and x.owner_user_id=v_owner and r.is_active order by x.updated_at desc,x.id limit 1 for update of x;
 if not found then raise exception 'test_payment_registered_draft_required' using errcode='55000'; end if;
 end if;
 select coalesce(max(x.version_number),0)+1 into v_number from public.site_versions x where x.project_id=v_project and x.owner_user_id=v_owner;
 insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(v_project,v_owner,v_number,d.package_id,d.package_version,d.schema_version,d.document) returning id into v_version;
 if v_commercial then
   insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
     values(o.id,o.provider_order_id,p_provider_payment_id,v_version,o.duration_days,v_start,v_end,v_at,v_coverage_start,v_prior_order,v_prior_end);
 end if;
 insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
 values(v_project,v_owner,'active',null,null,o.amount_minor,'INR',v_pricing,o.plan_id,o.provider_order_id,p_provider_payment_id,v_start,v_end,v_at);
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(v_project,v_owner,v_version,true,v_at,v_at);
 else
 if v_commercial then
   insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
     values(o.id,o.provider_order_id,p_provider_payment_id,pub.version_id,o.duration_days,v_start,v_end,v_at,v_coverage_start,v_prior_order,v_prior_end);
 end if;
 update public.site_billing_accounts x set billing_status='active',amount_minor=o.amount_minor,currency='INR',pricing_version=v_pricing,billing_plan_id=o.plan_id,razorpay_order_id=o.provider_order_id,razorpay_payment_id=p_provider_payment_id,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,billing_period_start=v_start,billing_period_end=v_end,grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,last_payment_at=v_at,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner;
 if not found then raise exception 'test_payment_billing_restore_conflict' using errcode='55000'; end if;
 update public.site_publications x set is_published=true,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner and x.version_id=pub.version_id;
 if not found then raise exception 'test_payment_publication_restore_conflict' using errcode='55000'; end if;
 end if;
 update public.site_projects x set status='published',updated_at=v_at where x.id=v_project and x.owner_user_id=v_owner;
 select x.* into pub from public.site_publications x where x.project_id=v_project and x.owner_user_id=v_owner and x.is_published;
 if not found or pub.version_id is null or pub.published_at is null then raise exception 'test_payment_final_publication_missing' using errcode='55000'; end if;
 update private.site_test_payment_orders x set status='paid',provider_payment_id=p_provider_payment_id,verification_status='verified',checkout_verified_at=v_at,paid_at=v_at,finalized_version_id=pub.version_id,finalized_published_at=pub.published_at,updated_at=v_at where x.id=o.id;
 return query select true,o.id,v_project,p.slug,pub.published_at;
end;$function$;

CREATE OR REPLACE FUNCTION public.claim_site_test_payment_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid; v_project uuid;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 select o.owner_user_id,o.project_id into v_owner,v_project from private.site_test_payment_orders o where o.id=p_order_id;
 if not found or v_owner is null or v_project is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
  if current_setting('transaction_isolation') <> 'read committed' or not private.site_legal_public_access_allowed(v_project) then return false; end if;
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
 or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner)
 or not coalesce(private.site_preview_publishing_release_ready(),false)
 or not coalesce(private.site_studio_schema_installation_ready(),false)
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=v_project and o.status in ('reserved','provider_unknown','created'))
 or not coalesce(private.commercial_test_checkout_state_allowed(v_project,v_owner,clock_timestamp(),
   exists(select 1 from private.site_test_payment_orders o where o.id=p_order_id and o.commercial_terms_id=o.id)),false) then return false; end if;
 perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
 if not found then return false; end if;
 if not private.site_legal_action_allowed(v_owner,v_project,null,null) then return false;end if;
 update private.site_test_payment_orders o set status='requesting',updated_at=clock_timestamp() where o.id=p_order_id and o.owner_user_id=v_owner and o.project_id=v_project and o.status='pending' and o.provider_order_id is null;
 return found;
end;$function$;

CREATE OR REPLACE FUNCTION public.get_my_site_publishing_entitlement(p_project_id uuid)
 RETURNS TABLE(entitlement_status text, entitlement_type text, starts_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); b public.site_billing_accounts%rowtype; state text;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 state:=private.test_checkout_state(p_project_id,v_owner,v_now);
 select x.* into b from public.site_billing_accounts x where x.project_id=p_project_id and x.owner_user_id=v_owner;
 if state='active' then
   if b.pricing_version='bmw-commercial-test-v1' then
     return query select 'active'::text,'paid'::text,s.coverage_starts_at,b.billing_period_end
      from private.commercial_test_settlements s where s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id;
   else
     return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end;
   end if;
   return;
 end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;
