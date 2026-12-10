-- Exact reviewed 47-module Testing001 installation candidate, intentionally rollback-only in the repository.
-- Never run on Production. All release flags must stay disabled.
begin;
set local lock_timeout='2s';set local statement_timeout='40s';
create temp table commercial_preflight_snapshots(rel text primary key,cols text[],row_count bigint,fingerprint text);
create function pg_temp.commercial_preflight_fingerprint(p_rel text,p_cols text[]) returns table(row_count bigint,fingerprint text) language plpgsql as $$
begin
 return query execute format('select count(*),md5(coalesce(string_agg(h,'''' order by h),'''')) from (select md5((select coalesce(jsonb_object_agg(key,value),''{}''::jsonb) from jsonb_each(to_jsonb(t)) where key=any($1))::text) h from %s t) s',p_rel::regclass) using p_cols;
end$$;
do $$declare rel text;cols text[];r record;begin
 foreach rel in array array['public.site_projects','public.site_drafts','public.site_versions','public.site_publications','public.site_billing_accounts','private.site_test_payment_orders','private.site_test_payment_upgrade_orders','private.site_publishing_payment_evidence','public.payment_evidence','private.site_account_trial_claims','private.bmw_affiliates','private.bmw_affiliate_attributions','private.commercial_test_acquisitions','private.commercial_test_quotes','private.commercial_test_reservations'] loop
 select array_agg(attname::text order by attnum) into cols from pg_attribute where attrelid=rel::regclass and attnum>0 and not attisdropped;
 select * into strict r from pg_temp.commercial_preflight_fingerprint(rel,cols);
 insert into pg_temp.commercial_preflight_snapshots values(rel,cols,r.row_count,r.fingerprint);
 end loop;
end$$;

-- Compare every current project without exporting customer identifiers.
create function pg_temp.existing_owner_entitlement(p_id uuid,p_owner uuid) returns jsonb language plpgsql as $$
declare old_sub text:=current_setting('request.jwt.claim.sub',true); old_claims text:=current_setting('request.jwt.claims',true); answer jsonb;
begin
 perform set_config('request.jwt.claim.sub',p_owner::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_owner,'role','authenticated')::text,true);
 begin
  select coalesce(jsonb_agg(to_jsonb(e) order by to_jsonb(e)::text),'[]'::jsonb) into answer from public.get_my_site_publishing_entitlement(p_id) e;
 exception when insufficient_privilege then answer:=jsonb_build_object('denied',true,'state',SQLSTATE);
 end;
 perform set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 perform set_config('request.jwt.claims',coalesce(old_claims,''),true);
 return answer;
end $$;
create temp table preflight_existing_access as select id,owner_user_id,private.site_project_has_preview_entitlement(id) preview_access,public.site_project_has_public_entitlement(id) public_access,pg_temp.existing_owner_entitlement(id,owner_user_id) owner_access from public.site_projects;
-- SOURCE: supabase/proposals/commercial-test-order-terms.sql blob 87c79097d3ff6bea7299f2fa768d9a33e23cafee
-- Proposal only. Do not install until commercial capture and entitlement gates are ready.
create table private.commercial_test_order_terms (
 order_id uuid primary key,
 reservation_id uuid not null unique,
 quote_id uuid not null,
 request_id uuid not null,
 account_id uuid not null,
 project_id uuid not null,
 draft_id uuid not null,
 package_id text not null,
 revision integer not null,
 plan_id text not null,
 duration_days integer not null,
 amount_minor integer not null,
 renewal_minor integer not null,
 currency text not null check(currency='INR'),
 payment_mode text not null check(payment_mode='test'),
 price_reason text not null check(price_reason in ('personal','introductory','standard')),
 offer_id uuid unique,
 frozen_at timestamptz not null,
 check((price_reason='personal')=(offer_id is not null)),
 check(amount_minor between 50000 and 10000000 and renewal_minor>=amount_minor),
 check((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)),
 unique(order_id,plan_id,amount_minor,currency,duration_days),
 foreign key(order_id) references private.site_test_payment_orders(id) deferrable initially deferred
);
alter table private.commercial_test_order_terms enable row level security;
revoke all on private.commercial_test_order_terms from public,anon,authenticated,service_role;

alter table private.site_test_payment_orders
 add column commercial_terms_id uuid,
 drop constraint site_test_payment_orders_amount_minor_check,
 drop constraint site_test_payment_orders_duration_days_check,
 drop constraint site_test_payment_orders_plan_id_check,
 drop constraint site_test_payment_plan_amount_check,
 add constraint site_test_order_exact_price_contract check (
   (commercial_terms_id is null and (
      (plan_id='publish_1_month' and amount_minor=30000 and duration_days=30)
      or (plan_id='publish_3_months' and amount_minor=70000 and duration_days=90)
      or (plan_id='publish_6_months' and amount_minor=120000 and duration_days=180)))
   or (commercial_terms_id is not null and commercial_terms_id=id
      and plan_id in ('commercial_test_90d','commercial_test_365d'))),
 add constraint site_test_order_frozen_terms_fk foreign key
 (commercial_terms_id,plan_id,amount_minor,currency,duration_days)
 references private.commercial_test_order_terms(order_id,plan_id,amount_minor,currency,duration_days);

create function private.commercial_test_protect_order_terms()
returns trigger language plpgsql set search_path='' as $$
declare t private.commercial_test_order_terms%rowtype;
begin
 if tg_op='UPDATE' then
   if old.commercial_terms_id is distinct from new.commercial_terms_id then raise exception 'commercial_order_identity_immutable'; end if;
 end if;
 if new.commercial_terms_id is null then return new; end if;
 select * into strict t from private.commercial_test_order_terms where order_id=new.commercial_terms_id;
 if new.client_request_id is distinct from t.request_id
 or (new.owner_user_id is distinct from t.account_id and not (tg_op='UPDATE' and new.owner_user_id is null and new.status in ('paid','failed')))
 or (new.project_id is distinct from t.project_id and not (tg_op='UPDATE' and new.project_id is null and new.status in ('paid','failed'))) then
   raise exception 'commercial_order_identity_mismatch';
 end if;
 return new;
end $$;
create trigger commercial_test_protect_order_terms before insert or update on private.site_test_payment_orders
 for each row execute function private.commercial_test_protect_order_terms();
revoke all on function private.commercial_test_protect_order_terms() from public,anon,authenticated,service_role;

create function private.commercial_test_checkout_state_allowed(p_project uuid,p_owner uuid,p_at timestamptz,p_commercial boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare state text;
begin
 state:=private.test_checkout_state(p_project,p_owner,p_at);
 if not p_commercial then return state in ('new','trial','renewal'); end if;
 if state in ('new','trial') then return true; end if;
 if state in ('active','renewal') then
   return exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner);
 end if;
 return false;
end $$;
revoke all on function private.commercial_test_checkout_state_allowed(uuid,uuid,timestamptz,boolean) from public,anon,authenticated,service_role;

create function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case q.days when 90 then 'commercial_test_90d' when 365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;
alter table private.commercial_test_reservations drop constraint commercial_test_reservations_status_check,
 add constraint commercial_test_reservations_status_check check(status in ('reserved','cancelled','expired','submitted'));
revoke all on function private.commercial_test_accept_reservation(uuid,uuid) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-fulfillment.sql blob 05932bb1cf29ac6c466abf195f99edadf375f3cd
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

-- SOURCE: supabase/proposals/commercial-test-offer-lifecycle.sql blob c3b94c184c4e4ad7ece9a5365fcf602c296d501f
-- Test-only offer lifecycle. Apply after the order terms and fulfillment proposals.
-- No live offer or customer data may be present in the new terms table at installation.
-- BEGIN INSTALLED DEFINITION GUARD
do $$
begin
 if md5(pg_get_functiondef('public.commercial_test_cancel_reservation(uuid)'::regprocedure)) is distinct from '4acf02bf64a3cbfbff1cae63c0c361ec'
 or md5(pg_get_functiondef('public.commercial_test_my_reservation()'::regprocedure)) is distinct from 'd28efb7270c6fa303540349070ea229e'
 or md5(pg_get_functiondef('public.commercial_test_prepare_quote(uuid,integer)'::regprocedure)) is distinct from '6cc490e9b847dd803e8a71c2876e5068'
 or md5(pg_get_functiondef('public.commercial_test_reserve_quote(uuid,uuid)'::regprocedure)) is distinct from 'dab303f5a8cec2ef1951e405419127cb'
 or md5(pg_get_functiondef('public.commercial_test_review_my_price(uuid,integer)'::regprocedure)) is distinct from '6c0807b9c76402d15c54a6c285be4db6'
 then raise exception 'commercial_offer_lifecycle_baseline_changed'; end if;
end $$;
-- END INSTALLED DEFINITION GUARD
do $$ begin
 if exists(select 1 from private.commercial_test_order_terms) then
   raise exception 'commercial_offer_lifecycle_requires_empty_terms';
 end if;
end $$;
-- A frozen order remains immutable even when a safely cancelled checkout releases its offer.
alter table private.commercial_test_order_terms drop constraint commercial_test_order_terms_offer_id_key;
create table private.commercial_test_offer_holds (
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 offer_id uuid not null,
 state text not null check(state in ('held','released','redeemed')),
 held_at timestamptz not null,
 resolved_at timestamptz,
 check((state='held')=(resolved_at is null)),
 check(resolved_at is null or resolved_at>=held_at)
);
create unique index commercial_test_one_active_offer_hold on private.commercial_test_offer_holds(offer_id)
 where state in ('held','redeemed');
alter table private.commercial_test_offer_holds enable row level security;
revoke all on private.commercial_test_offer_holds from public,anon,authenticated,service_role;

create function private.commercial_test_hold_offer()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.offer_id is null then return new; end if;
 perform 1 from private.commercial_test_private_offers f where f.id=new.offer_id
 and f.customer_id=new.account_id and f.package_id=new.package_id and f.days=new.duration_days
 and f.revision=new.revision and f.final_minor=new.amount_minor and f.revoked_at is null
 and f.created_at<=new.frozen_at and f.expires_at>new.frozen_at for share;
 if not found then raise exception 'commercial_offer_changed'; end if;
 insert into private.commercial_test_offer_holds(order_id,offer_id,state,held_at)
 values(new.order_id,new.offer_id,'held',new.frozen_at);
 return new;
end $$;
create trigger commercial_test_hold_offer after insert on private.commercial_test_order_terms
 for each row execute function private.commercial_test_hold_offer();
revoke all on function private.commercial_test_hold_offer() from public,anon,authenticated,service_role;

-- Do not use an ordinary legacy failure/replacement path once a provider request may exist.
create function private.commercial_test_guard_order_lifecycle()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.commercial_terms_id is null then
   if tg_op='DELETE' then return old; end if;
   return new;
 end if;
 if tg_op='DELETE' then raise exception 'commercial_order_retained'; end if;
 if new.replaced_by is distinct from old.replaced_by then raise exception 'commercial_order_replacement_requires_reconciliation'; end if;
 if old.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id
 or old.provider_payment_id is not null and new.provider_payment_id is distinct from old.provider_payment_id
 or old.paid_at is not null and new.paid_at is distinct from old.paid_at then raise exception 'commercial_provider_identity_immutable'; end if;
 if new.status=old.status then return new; end if;
 if old.status='pending' and new.status='failed' then
   if old.provider_order_id is not null or new.provider_order_id is not null
      or old.provider_payment_id is not null or new.provider_payment_id is not null
      or old.provider_order_created_at is not null or new.provider_order_created_at is not null
      or old.checkout_verified_at is not null or new.checkout_verified_at is not null
      or old.paid_at is not null or new.paid_at is not null
      or exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=old.id)
   then raise exception 'commercial_order_requires_reconciliation'; end if;
   return new;
 end if;
 if (old.status='pending' and new.status='requesting')
 or (old.status='requesting' and new.status in ('provider_unknown','created'))
 or (old.status='provider_unknown' and new.status='created') then return new; end if;
 if old.status='created' and new.status='paid' and exists(
   select 1 from private.commercial_test_settlements s where s.order_id=new.id
    and s.provider_order_id=new.provider_order_id and s.provider_payment_id=new.provider_payment_id
    and s.paid_at=new.paid_at)
 and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=new.id
    and e.provider_payment_id=new.provider_payment_id and e.processing_status in ('received','processed')
    and e.verification_source in ('webhook','checkout_api','reconciliation_api'))
 then return new; end if;
 raise exception 'commercial_order_requires_reconciliation';
end $$;
create trigger commercial_test_guard_order_lifecycle before update or delete on private.site_test_payment_orders
 for each row execute function private.commercial_test_guard_order_lifecycle();
revoke all on function private.commercial_test_guard_order_lifecycle() from public,anon,authenticated,service_role;

create function private.commercial_test_resolve_offer_hold()
returns trigger language plpgsql security definer set search_path='' as $$
declare t private.commercial_test_order_terms%rowtype;
begin
 if new.commercial_terms_id is null or old.status=new.status then return new; end if;
 select * into strict t from private.commercial_test_order_terms ct where ct.order_id=new.id;
 if new.status in ('failed','paid') and t.offer_id is not null then
   update private.commercial_test_offer_holds h set state=case new.status when 'paid' then 'redeemed' else 'released' end,
     resolved_at=clock_timestamp() where h.order_id=new.id and h.offer_id=t.offer_id and h.state='held';
   if not found then raise exception 'commercial_offer_hold_missing'; end if;
 end if;
 if new.status='failed' then
   update private.commercial_test_reservations r set status='cancelled'
      where r.id=t.reservation_id and r.account_id=t.account_id and r.status='submitted';
   if not found then raise exception 'commercial_submitted_reservation_missing'; end if;
 end if;
 return new;
end $$;
create trigger commercial_test_resolve_offer_hold after update of status on private.site_test_payment_orders
 for each row execute function private.commercial_test_resolve_offer_hold();
revoke all on function private.commercial_test_resolve_offer_hold() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.commercial_test_review_my_price(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare package text; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_prepare_quote(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,o.id as offer_id,o.expires_at as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
     and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
   order by f.created_at desc,f.id limit 1
 ) o on true
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason'='personal' and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and offer_id is not distinct from terms.offer_id
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry))
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_reserve_quote(p_quote uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  snapshot private.commercial_test_quotes%rowtype;
  reservation private.commercial_test_reservations%rowtype;
  current_quote jsonb;
begin
  if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
  if p_request is null or p_quote is null then raise exception 'Missing quote or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
  update private.commercial_test_reservations set status='expired'
    where account_id=actor and status='reserved' and expires_at<=clock_timestamp();
  select * into strict snapshot from private.commercial_test_quotes where id=p_quote and account_id=actor;
  select * into reservation from private.commercial_test_reservations where account_id=actor and request_id=p_request;
  if found then
    if reservation.quote_id<>p_quote then raise exception 'Request already used for a different quote'; end if;
  else
    if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=actor
       and o.status in ('pending','requesting','provider_unknown','created')) or
       exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=actor
       and o.status in ('reserved','provider_unknown','created')) then
       raise exception 'commercial_existing_order_requires_resolution';
    end if;
    if snapshot.expires_at<=clock_timestamp() then raise exception 'Refresh the expired quote'; end if;
    current_quote:=public.commercial_test_prepare_quote(snapshot.draft_id,snapshot.days);
    if (current_quote->>'quote_id')::uuid<>p_quote then raise exception 'Refresh the changed quote'; end if;
    select * into reservation from private.commercial_test_reservations where account_id=actor and status='reserved';
    if found then
      if reservation.quote_id<>p_quote then raise exception 'Release the existing reservation first'; end if;
      -- A second request key must never alias a cancelled and later recreated reservation.
      if reservation.request_id<>p_request then raise exception 'An existing reservation already holds this quote'; end if;
    else
      insert into private.commercial_test_reservations(account_id,quote_id,request_id,status,expires_at)
        values(actor,p_quote,p_request,'reserved',snapshot.expires_at) returning * into reservation;
    end if;
  end if;
  return jsonb_build_object('id',reservation.id,'quote_id',p_quote,'status',reservation.status,'expires_at',reservation.expires_at);
end $function$;
create or replace function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
      and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case q.days when 90 then 'commercial_test_90d' when 365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;

create or replace function public.commercial_test_cancel_reservation(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r private.commercial_test_reservations%rowtype; t private.commercial_test_order_terms%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into r from private.commercial_test_reservations where id=p_id and account_id=actor for update;
 if not found then return false; end if;
 if r.status in ('cancelled','expired') then return true; end if;
 if r.status='reserved' then
   update private.commercial_test_reservations set status='cancelled' where id=r.id;
   return true;
 end if;
 select * into strict t from private.commercial_test_order_terms ct where ct.reservation_id=r.id and ct.account_id=actor;
 -- Existing cancellation RPC accepts only never-claimed pending orders; trigger releases the offer atomically.
 return public.cancel_my_unclaimed_test_order(t.order_id,t.project_id);
end $$;

create or replace function public.commercial_test_my_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then return null; end if;
 -- A submitted payment remains recoverable after quote expiry.
 select jsonb_build_object('id',r.id,'quote_id',q.id,'days',q.days,'due_minor',q.due_minor,
 'expires_at',r.expires_at,'status',r.status,'order_id',o.id,'order_status',o.status,
 'can_cancel',o.status='pending' and o.provider_order_id is null and o.provider_payment_id is null,
 'reconciliation_required',o.status in ('requesting','provider_unknown','created'))
 into result from private.commercial_test_reservations r
 join private.commercial_test_quotes q on q.id=r.quote_id
 join private.commercial_test_order_terms t on t.reservation_id=r.id and t.account_id=actor
 join private.site_test_payment_orders o on o.id=t.order_id and o.owner_user_id=actor
 where r.account_id=actor and r.status='submitted' and o.status in ('pending','requesting','provider_unknown','created')
 order by r.created_at desc limit 1;
 if found then return result; end if;
 select jsonb_build_object('id',r.id,'quote_id',q.id,'days',q.days,'due_minor',q.due_minor,
 'expires_at',r.expires_at,'status',r.status,'can_cancel',true,'reconciliation_required',false)
 into result from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
 where r.account_id=actor and r.status='reserved' and r.expires_at>clock_timestamp();
 return result;
end $$;

-- Existing RPC privileges remain unchanged by CREATE OR REPLACE; assert explicit scope on installation.
revoke all on function public.commercial_test_review_my_price(uuid,integer),public.commercial_test_prepare_quote(uuid,integer),
 public.commercial_test_reserve_quote(uuid,uuid),public.commercial_test_cancel_reservation(uuid),public.commercial_test_my_reservation()
 from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer),public.commercial_test_prepare_quote(uuid,integer),
 public.commercial_test_reserve_quote(uuid,uuid),public.commercial_test_cancel_reservation(uuid),public.commercial_test_my_reservation() to authenticated;
revoke all on function private.commercial_test_accept_reservation(uuid,uuid) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-cross-intent.sql blob b2d39b22d5e736d7a9f7caba1935cc80ba975f2a
-- Testing001 only. Apply after commercial order terms, fulfillment and offer lifecycle.
-- Guard new financial intents, not historical records or normal recovery transitions.
-- Never install in Production. No historical rows are changed by this proposal.

create function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
revoke all on function private.commercial_test_assert_new_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_guard_new_order()
returns trigger language plpgsql security definer set search_path='' as $$
declare open_new boolean; open_old boolean; r_id uuid; t private.commercial_test_order_terms%rowtype;
begin
 open_new:=case tg_argv[0] when 'upgrade' then new.status in ('reserved','provider_unknown','created')
   else new.status in ('pending','requesting','provider_unknown','created') end;
 if tg_op='UPDATE' then
   open_old:=case tg_argv[0] when 'upgrade' then old.status in ('reserved','provider_unknown','created')
     else old.status in ('pending','requesting','provider_unknown','created') end;
   if open_old and open_new then
     if new.owner_user_id is distinct from old.owner_user_id or new.project_id is distinct from old.project_id then
       raise exception 'commercial_open_intent_identity_immutable' using errcode='23514';
     end if;
     return new; -- provider attachment, reconciliation, and ordinary retries remain allowed.
   end if;
   if open_new and not open_old then
     raise exception 'commercial_terminal_intent_cannot_reopen' using errcode='55000';
   end if;
   return new;
 end if;
 if not open_new then return new; end if;
 if tg_argv[0]='test' then
   -- Only the exact frozen commercial order may convert its own reservation.
   if new.commercial_terms_id is not null then
     select * into strict t from private.commercial_test_order_terms ct where ct.order_id=new.commercial_terms_id;
     if t.order_id is distinct from new.id or t.account_id is distinct from new.owner_user_id
       or t.project_id is distinct from new.project_id or t.request_id is distinct from new.client_request_id then
       raise exception 'commercial_intent_terms_mismatch' using errcode='23514';
     end if;
     r_id:=t.reservation_id;
   end if;
 end if;
 perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,r_id);
 return new;
end $$;
create trigger commercial_test_guard_new_order before insert or update of status,owner_user_id,project_id
 on private.site_test_payment_orders for each row execute function private.commercial_test_guard_new_order('test');
create trigger commercial_test_guard_new_order before insert or update of status,owner_user_id,project_id
 on private.site_test_payment_upgrade_orders for each row execute function private.commercial_test_guard_new_order('upgrade');
create trigger commercial_test_guard_new_order before insert or update of status,owner_user_id,project_id
 on private.site_publishing_orders for each row execute function private.commercial_test_guard_new_order('publishing');
revoke all on function private.commercial_test_guard_new_order() from public,anon,authenticated,service_role;

create function private.commercial_test_guard_new_reservation()
returns trigger language plpgsql security definer set search_path='' as $$
declare project uuid;
begin
 if tg_op='UPDATE' then
   if new.account_id is distinct from old.account_id or new.quote_id is distinct from old.quote_id
      or new.request_id is distinct from old.request_id then
     raise exception 'commercial_reservation_identity_immutable' using errcode='23514';
   end if;
   if new.status='reserved' and old.status<>'reserved' then raise exception 'commercial_terminal_reservation_cannot_reopen'; end if;
   return new;
 end if;
 if new.status<>'reserved' then return new; end if;
 select q.project_id into strict project from private.commercial_test_quotes q where q.id=new.quote_id and q.account_id=new.account_id;
 perform private.commercial_test_assert_new_intent(new.account_id,project,null);
 return new;
end $$;
create trigger commercial_test_guard_new_reservation before insert or update of status,account_id,quote_id,request_id
 on private.commercial_test_reservations for each row execute function private.commercial_test_guard_new_reservation();
revoke all on function private.commercial_test_guard_new_reservation() from public,anon,authenticated,service_role;

create function private.commercial_test_guard_new_trial()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- Existing trial claim retries use the installed lookup path, not a new INSERT.
 perform private.commercial_test_assert_new_intent(new.owner_user_id,new.claimed_project_id,null);
 return new;
end $$;
create trigger commercial_test_guard_new_trial before insert on private.site_account_trial_claims
 for each row execute function private.commercial_test_guard_new_trial();
revoke all on function private.commercial_test_guard_new_trial() from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-billing-history.sql blob 0a3d285766f688dc1a679b4d6d60884256126444
-- Testing001 read-only billing history API. Install after commercial checkout proposals.
-- Keep the existing get_my_site_publishing_payment_history signature and behavior intact.
-- A new endpoint separates quoted price, evidence of capture, completed fulfillment,
-- purchased dates, and current entitlement. It exposes no full provider references.

create function public.get_my_commercial_test_billing_history(
 p_project_id uuid default null,
 p_limit integer default 50,
 p_before_created_at timestamptz default null,
 p_before_order_id uuid default null,
 p_before_lane text default null
) returns table(
 project_id uuid, order_id uuid, source_lane text, order_kind text,
 plan_id text, quoted_amount_minor integer, captured_amount_minor integer,
 recorded_paid_amount_minor integer, currency text, duration_days integer,
 order_status text, payment_status text, price_reason text,
 receipt_reference text, provider_order_reference_masked text, provider_payment_reference_masked text,
 order_created_at timestamptz, provider_order_created_at timestamptz,
 first_verified_event_at timestamptz, fulfilled_at timestamptz,
 purchased_starts_at timestamptz, purchased_expires_at timestamptz,
 period_source text, is_current_billing_order boolean,
 refund_review_status text, capture_count integer
) language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 at_time timestamptz:=statement_timestamp();
 page_size int:=least(greatest(coalesce(p_limit,50),1),100);
begin
 if actor is null or not coalesce(private.is_active_account(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_project_id is not null and not exists(
   select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=actor
 ) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if (p_before_created_at is null)::int+(p_before_order_id is null)::int+(p_before_lane is null)::int not in (0,3)
   or (p_before_lane is not null and p_before_lane not in ('test_base','test_upgrade','legacy_publishing')) then
   raise exception 'invalid_billing_history_cursor' using errcode='22023';
 end if;

 return query
 with orders as (
   select o.project_id,o.id,'test_base'::text lane,'publishing'::text kind,o.plan_id,
     o.amount_minor,o.currency,o.duration_days,o.status,o.receipt,o.provider_order_id,o.provider_payment_id,
     o.created_at,o.provider_order_created_at,o.paid_at,o.verification_status,o.webhook_status,
     o.commercial_terms_id,o.replaced_by,o.finalized_version_id
   from private.site_test_payment_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   union all
   select o.project_id,o.id,'test_upgrade','upgrade',o.target_plan_id,o.amount_due_minor::integer,'INR',
     o.target_duration_days,o.status,o.receipt,o.provider_order_id,o.provider_payment_id,
     o.created_at,null::timestamptz,o.paid_at,null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.site_test_payment_upgrade_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   union all
   select o.project_id,o.id,'legacy_publishing','publishing',o.plan_id,o.amount_minor,o.currency,o.duration_days,
     o.status,o.receipt,o.provider_order_id,o.provider_payment_id,o.created_at,o.provider_order_created_at,o.paid_at,
     null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.site_publishing_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   -- Suppress only an exact historical mirror, not conflicting financial facts.
   and not exists(select 1 from private.site_test_payment_orders x
      where x.owner_user_id=actor and x.project_id=o.project_id and x.commercial_terms_id is null
       and (x.id=o.id or (x.provider_order_id is not null and x.provider_order_id=o.provider_order_id))
       and x.provider_order_id is not distinct from o.provider_order_id
       and x.provider_payment_id is not distinct from o.provider_payment_id
       and x.plan_id=o.plan_id and x.amount_minor=o.amount_minor and x.currency=o.currency
       and x.duration_days=o.duration_days and x.status=o.status and x.paid_at is not distinct from o.paid_at)
 ), page as (
   select x.* from orders x
   where p_before_created_at is null or
    (x.created_at,x.id,x.lane)<(p_before_created_at,p_before_order_id,p_before_lane)
   order by x.created_at desc,x.id desc,x.lane desc limit page_size
 ), facts as (
   select x.*,t.price_reason as frozen_reason,
     s.starts_at as frozen_start,s.expires_at as frozen_end,
     (x.lane='test_base' and x.commercial_terms_id=x.id and t.order_id=x.id
        and t.account_id=actor and t.project_id=x.project_id and t.payment_mode='test'
        and t.plan_id=x.plan_id and t.amount_minor=x.amount_minor and t.currency=x.currency
        and t.duration_days=x.duration_days) as commercial_terms_match,
     (s.order_id=x.id and s.provider_order_id=x.provider_order_id
       and s.provider_payment_id=x.provider_payment_id and s.paid_at=x.paid_at
       and s.version_id=x.finalized_version_id and s.duration_days=x.duration_days
       and s.expires_at=s.starts_at+make_interval(hours=>x.duration_days*24)) as settlement_match,
     ev.n as captures,ev.event_at,ev.processed_match,ev.payment_ref,ev.review_status,
     b.billing_period_start as current_start,b.billing_period_end as current_end,
     coalesce(b.razorpay_order_id=x.provider_order_id and b.razorpay_payment_id=x.provider_payment_id
       and b.billing_plan_id=x.plan_id and b.currency=x.currency and b.last_payment_at=x.paid_at
       and x.status='paid' and x.paid_at is not null
       and (x.lane='test_upgrade' or b.amount_minor=x.amount_minor),false) as current_order,
     case when b.project_id is null then false else private.test_billing_has_verified_capture(b.project_id,b.owner_user_id,at_time) end as current_test_proof
   from page x
   left join private.commercial_test_order_terms t on x.lane='test_base' and t.order_id=x.commercial_terms_id
   left join private.commercial_test_settlements s on x.lane='test_base' and s.order_id=t.order_id
   left join public.site_billing_accounts b on b.project_id=x.project_id and b.owner_user_id=actor
   left join lateral (
      select count(distinct e.payment_id)::int as n,min(e.event_at) as event_at,
       coalesce(bool_or(e.payment_id=x.provider_payment_id and e.processed_at is not null and e.processed_at<=at_time and e.state='processed'),false) as processed_match,
       case when count(distinct e.payment_id)=1 then min(e.payment_id) end as payment_ref,
       case when coalesce(bool_or(k.status in ('new','in_progress')),false) then 'open'
            when coalesce(bool_or(k.status in ('resolved','closed')),false) then 'closed'
            else null end as review_status
      from (
         select e.provider_payment_id as payment_id,e.event_created_at as event_at,e.processed_at,e.processing_status as state
          from private.site_test_payment_webhook_events e
          where x.lane='test_base' and e.order_id=x.id
            and e.received_at<=at_time and e.event_created_at<=at_time
            and e.verification_source in ('webhook','checkout_api','reconciliation_api')
            and e.processing_status in ('received','processed')
         union all
         select e.provider_payment_id,e.event_created_at,e.processed_at,e.processing_status
          from private.site_test_payment_upgrade_webhook_events e
          where x.lane='test_upgrade' and e.upgrade_order_id=x.id
            and e.created_at<=at_time and e.event_created_at<=at_time
            and e.verification_source in ('webhook','checkout_api','reconciliation_api')
            and e.processing_status in ('received','processed')
      ) e left join private.site_customer_support_tickets k
          on k.test_refund_payment_id=e.payment_id and k.owner_user_id=actor and k.project_id=x.project_id
   ) ev on true
 ), verified as (
   select f.*,
    coalesce(f.lane in ('test_base','test_upgrade') and f.status='paid'
      and f.paid_at<=at_time and f.captures=1 and f.processed_match
      and f.provider_order_id is not null and f.provider_payment_id is not null and f.currency='INR'
      and (f.lane='test_upgrade' or (f.verification_status='verified' and f.webhook_status='processed'))
      and f.replaced_by is null
      and (f.commercial_terms_id is null or (f.commercial_terms_match and f.settlement_match)),false) as verified_paid
   from facts f
 )
 select v.project_id,v.id,v.lane,v.kind,v.plan_id,v.amount_minor,
   case when v.captures=1 and v.currency='INR'
     and (v.commercial_terms_id is null or v.commercial_terms_match) then v.amount_minor end,
   case when v.verified_paid or (v.lane='legacy_publishing' and v.status='paid' and v.paid_at<=at_time
      and v.provider_order_id is not null and v.provider_payment_id is not null) then v.amount_minor end,
   v.currency,v.duration_days,v.status,
   case
    when v.captures>1 or (v.commercial_terms_id is not null and not coalesce(v.commercial_terms_match,false)) then 'payment_review'
    when v.review_status is not null or (v.replaced_by is not null and v.captures>0) then 'refund_review'
    when v.verified_paid then 'paid'
    when v.captures=1 then 'captured_pending_fulfillment'
    when v.lane='legacy_publishing' and v.status='paid' and v.paid_at<=at_time
      and v.provider_order_id is not null and v.provider_payment_id is not null then 'historical_recorded_paid'
    when v.status='paid' then 'checking_payment'
    when v.status='failed' then 'failed'
    when v.status in ('requesting','provider_unknown') then 'checking_payment'
    when v.status='created' then 'awaiting_payment'
    else 'preparing'
   end,
   case when v.commercial_terms_match then v.frozen_reason end,
   case when length(v.receipt)>12 then left(v.receipt,8)||'…'||right(v.receipt,4) else '…' end,
   case when v.provider_order_id is null then null when length(v.provider_order_id)>11 then left(v.provider_order_id,7)||'…'||right(v.provider_order_id,4) else '…' end,
   case when coalesce(v.provider_payment_id,v.payment_ref) is null then null
     when length(coalesce(v.provider_payment_id,v.payment_ref))>10 then
       left(coalesce(v.provider_payment_id,v.payment_ref),6)||'…'||right(coalesce(v.provider_payment_id,v.payment_ref),4)
     else '…' end,
   v.created_at,v.provider_order_created_at,v.event_at,
   case when v.verified_paid then v.paid_at end,
   case when v.verified_paid and v.commercial_terms_match and v.settlement_match then v.frozen_start
        when v.verified_paid and v.current_order and v.current_test_proof then v.current_start end,
   case when v.verified_paid and v.commercial_terms_match and v.settlement_match then v.frozen_end
        when v.verified_paid and v.current_order and v.current_test_proof then v.current_end end,
   case when v.verified_paid and v.commercial_terms_match and v.settlement_match then 'frozen_settlement'
        when v.verified_paid and v.current_order and v.current_test_proof then 'verified_current_billing'
        else 'unavailable' end,
   v.current_order and v.current_test_proof and v.verified_paid,
   v.review_status,v.captures
 from verified v
 order by v.created_at desc,v.id desc,v.lane desc;
end $$;
revoke all on function public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-affiliate-candidates.sql blob 9a1d1e1cc5efa3d939e7fbc9af398affde8fc8ab
-- Test Mode only; install after the commercial checkout and billing proposals.
-- Existing legacy payout eligibility and balances remain untouched.
-- Commercial commission amounts are simulations on gross collected INR minor units.
-- No commercial commission is payable until the actual eligible basis, refund and
-- manual payout reconciliation contracts are approved and installed.
-- BEGIN INSTALLED DEFINITION GUARD
do $$ begin
 if md5(pg_get_functiondef('private.commercial_record_test_acquisition()'::regprocedure)) is distinct from '33f5c947832557fca9444cdac758b620'
 or md5(pg_get_functiondef('private.commercial_test_snapshot_rate()'::regprocedure)) is distinct from 'f63c6db8c1e29f7a492b20774e70a04d'
 or md5(pg_get_functiondef('private.bmw_affiliate_attribute(text)'::regprocedure)) is distinct from '8fd4e5a577a574d3b0d0fde2e93b6d16'
 then raise exception 'commercial_affiliate_baseline_changed'; end if;
 if exists(select 1 from private.commercial_test_order_terms) then
   raise exception 'commercial_affiliate_snapshot_requires_empty_terms';
 end if;
end $$;
-- END INSTALLED DEFINITION GUARD

create table private.commercial_test_affiliate_snapshots (
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 account_id uuid not null,
 affiliate_id uuid,
 rate_bps integer,
 attribution_at timestamptz,
 attribution_expires_at timestamptz,
 frozen_at timestamptz not null,
 eligibility text not null check(eligibility in ('referred','direct','prior_purchase')),
 check((eligibility='referred')=(affiliate_id is not null)),
 check((affiliate_id is null and rate_bps is null and attribution_at is null and attribution_expires_at is null)
 or (affiliate_id is not null and rate_bps is not null and rate_bps between 100 and 3000
 and attribution_at is not null and attribution_expires_at is not null
 and attribution_at<=frozen_at and attribution_expires_at>frozen_at))
);
alter table private.commercial_test_affiliate_snapshots enable row level security;
revoke all on private.commercial_test_affiliate_snapshots from public,anon,authenticated,service_role;
create trigger commercial_test_affiliate_snapshot_immutable before update or delete on private.commercial_test_affiliate_snapshots
 for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_freeze_affiliate()
returns trigger language plpgsql security definer set search_path='' as $$
declare partner uuid; rate int; attributed timestamptz; expires timestamptz; eligibility text:='direct';
begin
 -- Same owner barrier as acquisition and referral writes. No attribution lookup at fulfillment.
 perform pg_advisory_xact_lock(hashtextextended(new.account_id::text,0));
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=new.account_id)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=new.account_id and o.status='paid') then
   eligibility:='prior_purchase';
 else
   if exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
     select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
     from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id
     join auth.users u on u.id=a.owner_user_id
     where t.referred_user_id=new.account_id and t.attributed_at<=new.frozen_at and t.expires_at>new.frozen_at
      and a.owner_user_id<>new.account_id and a.status='active'
      and (u.banned_until is null or u.banned_until<=new.frozen_at)
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
      and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
     for share of t,a;
   end if;
   if partner is not null then
     rate:=private.commercial_test_rate_at(partner,new.frozen_at);
     eligibility:='referred';
   end if;
 end if;
 insert into private.commercial_test_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,attribution_at,attribution_expires_at,frozen_at,eligibility)
 values(new.order_id,new.account_id,partner,rate,attributed,expires,new.frozen_at,eligibility);
 return new;
end $$;
create trigger commercial_test_freeze_affiliate after insert on private.commercial_test_order_terms
 for each row execute function private.commercial_test_freeze_affiliate();
revoke all on function private.commercial_test_freeze_affiliate() from public,anon,authenticated,service_role;

-- Block attaching a referral to an account with a completed acquisition or an open order.
-- A safely cancelled never-claimed order does not consume first-purchase eligibility.
create or replace function private.bmw_affiliate_attribute(p_code text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_affiliate uuid; v_owner uuid; v_created timestamptz;
begin
 if v_user is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'affiliate_account_unavailable' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,0));
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then return false; end if;
 if p_code is null or p_code !~ '^[A-Z0-9]{12,32}$' then return false; end if;
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=v_user)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_user and o.status in ('pending','requesting','provider_unknown','created','paid'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_user and o.status in ('reserved','provider_unknown','created','paid'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_user and o.status in ('pending','requesting','provider_unknown','created','paid')) then return false; end if;
 select created_at into v_created from auth.users where id=v_user;
 if v_created is null or v_created<now()-interval '24 hours' then return false; end if;
 select a.id,a.owner_user_id into v_affiliate,v_owner
 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 where a.referral_code=p_code and a.status='active'
 and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs d where d.user_id=a.owner_user_id)
 for share of a;
 if v_affiliate is null or v_owner=v_user then return false; end if;
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at)
 values(v_user,v_affiliate,now(),now()+interval '30 days') on conflict(referred_user_id) do nothing;
 return found;
end $$;

create or replace function private.commercial_test_snapshot_rate()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.purchase_kind='publish' and new.captured_affiliate_id is not null then
   if exists(select 1 from private.commercial_test_affiliate_snapshots s where s.order_id=new.order_id) then
     select s.rate_bps into strict new.rate_bps from private.commercial_test_affiliate_snapshots s
      where s.order_id=new.order_id and s.account_id=new.account_id and s.affiliate_id=new.captured_affiliate_id and s.eligibility='referred';
   else
     select private.commercial_test_rate_at(new.captured_affiliate_id,o.created_at) into strict new.rate_bps
      from private.site_test_payment_orders o where o.id=new.order_id;
   end if;
 end if;
 return new;
end $$;

create or replace function private.commercial_record_test_acquisition()
returns trigger language plpgsql security definer set search_path='' as $$
declare kind text:=tg_argv[0]; partner uuid; needs_manual_review boolean; snap private.commercial_test_affiliate_snapshots%rowtype; first_evidence timestamptz; observed_payments int;
begin
 if new.status is distinct from 'paid' or new.owner_user_id is null then return new; end if;
 needs_manual_review:=new.paid_at is null;
 if kind='publish' then
   if new.commercial_terms_id is not null then
     select * into strict snap from private.commercial_test_affiliate_snapshots s
       where s.order_id=new.id and s.account_id=new.owner_user_id;
     partner:=snap.affiliate_id;
     select min(e.event_created_at),count(distinct e.provider_payment_id)::int into first_evidence,observed_payments
       from private.site_test_payment_webhook_events e where e.order_id=new.id
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed');
     -- Event observation is not a guaranteed provider capture timestamp. An event after
     -- referral expiry or before attribution requires review rather than automatic credit.
     if snap.eligibility='referred' and (first_evidence is null or observed_payments<>1
       or first_evidence<snap.attribution_at or first_evidence>snap.attribution_expires_at
       or first_evidence>new.paid_at) then needs_manual_review:=true; end if;
   else
     select affiliate_id into partner from private.bmw_affiliate_attributions
       where referred_user_id=new.owner_user_id and attributed_at<=new.created_at and new.paid_at<=expires_at;
   end if;
 end if;
 insert into private.commercial_test_acquisitions as a(account_id,order_id,purchase_kind,paid_at,captured_affiliate_id,needs_review)
 values(new.owner_user_id,new.id,kind,new.paid_at,partner,needs_manual_review)
 on conflict(account_id) do update set needs_review=true
 where not a.needs_review and (a.order_id,a.purchase_kind)<>(excluded.order_id,excluded.purchase_kind)
 and (excluded.paid_at is null or excluded.paid_at<=a.paid_at);
 return new;
end $$;

-- A candidate is not payout eligibility. Use historical evidence, never current site status,
-- current affiliate rate, a later referral, or the latest renewal price.
create view private.commercial_test_affiliate_candidates with (security_invoker=true) as
 select a.captured_affiliate_id affiliate_id,a.order_id,a.paid_at,t.amount_minor,t.duration_days,t.package_id,
 a.rate_bps,case when a.needs_review or ev.capture_count<>1 or not ev.processed_match
  or not coalesce(s.rate_bps=a.rate_bps,false)
  or ev.first_event<s.attribution_at or ev.first_event>s.attribution_expires_at
  or ev.first_event>a.paid_at or ev.first_event>statement_timestamp()
  or coalesce(ev.review_ticket,false)
  or exists(select 1 from private.site_test_payment_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.id<>o.id and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  or exists(select 1 from private.site_test_payment_upgrade_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  then null else (t.amount_minor::bigint*a.rate_bps/10000)::integer end gross_simulated_commission_minor,
 case when a.needs_review or ev.capture_count<>1 or not ev.processed_match or coalesce(ev.review_ticket,false)
  or not coalesce(s.rate_bps=a.rate_bps,false)
  or ev.first_event<s.attribution_at or ev.first_event>s.attribution_expires_at
  or ev.first_event>a.paid_at or ev.first_event>statement_timestamp()
  or exists(select 1 from private.site_test_payment_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.id<>o.id and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  or exists(select 1 from private.site_test_payment_upgrade_orders earlier where earlier.owner_user_id=a.account_id
     and earlier.status='paid' and (earlier.paid_at is null or earlier.paid_at<=a.paid_at))
  then 'payment_review' else 'basis_and_refund_validation_required' end candidate_status,
 false payable
 from private.commercial_test_acquisitions a
 join private.commercial_test_affiliate_snapshots s on s.order_id=a.order_id and s.account_id=a.account_id
   and s.affiliate_id=a.captured_affiliate_id and s.eligibility='referred'
 join private.commercial_test_order_terms t on t.order_id=a.order_id and t.account_id=a.account_id and t.payment_mode='test'
 join private.site_test_payment_orders o on o.id=t.order_id and o.commercial_terms_id=t.order_id
   and o.owner_user_id=t.account_id and o.project_id=t.project_id and o.plan_id=t.plan_id
   and o.client_request_id=t.request_id and o.amount_minor=t.amount_minor and o.currency=t.currency and o.duration_days=t.duration_days
 join private.commercial_test_settlements c on c.order_id=o.id and c.provider_order_id=o.provider_order_id
   and c.provider_payment_id=o.provider_payment_id and c.paid_at=o.paid_at and c.duration_days=t.duration_days
   and c.version_id=o.finalized_version_id and c.expires_at=c.starts_at+make_interval(hours=>c.duration_days*24)
 join private.bmw_affiliates f on f.id=s.affiliate_id and f.owner_user_id<>a.account_id
 cross join lateral (
  select count(distinct e.provider_payment_id)::int capture_count,min(e.event_created_at) first_event,
   coalesce(bool_or(e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at is not null),false) processed_match,
   coalesce(bool_or(k.id is not null),false) review_ticket
  from private.site_test_payment_webhook_events e
  left join private.site_customer_support_tickets k on k.test_refund_payment_id=e.provider_payment_id and k.owner_user_id=a.account_id
  where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api')
   and e.processing_status in ('received','processed')
 ) ev
 where a.purchase_kind='publish' and a.paid_at=o.paid_at and o.status='paid' and o.verification_status='verified'
  and o.webhook_status='processed' and o.replaced_by is null and o.provider_order_id is not null and o.provider_payment_id is not null
  and o.paid_at<=statement_timestamp();
revoke all on private.commercial_test_affiliate_candidates from public,anon,authenticated,service_role;

create function public.commercial_test_my_affiliate_candidates(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path='' as $$
declare partner uuid;
begin
 partner:=private.bmw_test_affiliate_my_active();
 return (select coalesce(jsonb_agg(to_jsonb(x)-'affiliate_id' order by x.paid_at desc,x.order_id),'[]'::jsonb)
 from (select c.* from private.commercial_test_affiliate_candidates c where c.affiliate_id=partner order by c.paid_at desc,c.order_id limit least(greatest(coalesce(p_limit,50),1),100)) x);
end $$;
revoke all on function public.commercial_test_my_affiliate_candidates(integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_affiliate_candidates(integer) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-checkout-bridge.sql blob 747f9488353e6c981a39d6cbeebaab6b4a7e9318
-- Test-only base checkout bridge, installed after the earlier commercial proposals.
-- The switch starts OFF. Do not enable until the combined database, Edge and client
-- acceptance tests pass. Existing legacy checkout and verified capture recovery stay available.
create table private.commercial_test_checkout_release(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.commercial_test_checkout_release(singleton,enabled) values(true,false);
alter table private.commercial_test_checkout_release enable row level security;
revoke all on private.commercial_test_checkout_release from public,anon,authenticated,service_role;

create function public.commercial_test_submit_reservation(p_quote uuid,p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t jsonb; o private.site_test_payment_orders%rowtype; result_status text;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_quote is null or p_reservation is null then raise exception 'commercial_request_invalid' using errcode='22023'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
 if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 -- Existing conversion checks the quote/reservation relationship, current ownership,
 -- legal and release gates, frozen server price, and exact project/draft identity.
 t:=private.commercial_test_accept_reservation(p_reservation,p_quote);
 select * into strict o from private.site_test_payment_orders x
 where x.id=(t->>'order_id')::uuid and x.commercial_terms_id=x.id and x.owner_user_id=actor and x.project_id=(t->>'project_id')::uuid;
 if not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=actor) then
   raise exception 'site_operation_not_authorized' using errcode='42501';
 end if;
 result_status:=o.status;
 -- A durable capture must be recovered, never treated as an invitation to pay again.
 if o.status<>'paid' and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
    and e.verification_source in ('webhook','checkout_api','reconciliation_api')
    and e.processing_status in ('received','processed')) then
   result_status:='captured_pending_fulfillment';
 end if;
 return jsonb_build_object('order_id',o.id,'quote_id',p_quote,'reservation_id',p_reservation,
   'project_id',o.project_id,'plan_id',o.plan_id,'amount_minor',o.amount_minor,'currency',o.currency,
   'duration_days',o.duration_days,'receipt',o.receipt,'payment_mode','test',
   'order_status',result_status,'provider_order_id',o.provider_order_id);
end $$;
revoke all on function public.commercial_test_submit_reservation(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_submit_reservation(uuid,uuid) to authenticated;

-- Backstop the shared service-role provider claim. Disabling the release prevents
-- new provider POSTs, but does not block evidence, attachment or fulfillment of
-- an already-claimed order.
create function private.commercial_test_guard_checkout_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.commercial_terms_id is null then return new; end if;
 if tg_op='INSERT' or (old.status='pending' and new.status='requesting') then
   perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
   if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_checkout_release before insert or update of status on private.site_test_payment_orders
 for each row execute function private.commercial_test_guard_checkout_release();
revoke all on function private.commercial_test_guard_checkout_release() from public,anon,authenticated,service_role;

-- Customer context for the gated commercial client. The old review RPC stays compatible.
create function public.commercial_test_my_checkout_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled)
   and exists(select 1 from private.site_test_payment_lane_settings where singleton and enabled)
   and coalesce(private.site_preview_publishing_release_ready(),false)
   and coalesce(private.site_studio_schema_installation_ready(),false) into enabled_now;
 r:=public.commercial_test_my_reservation();
 if r is not null then
   select * into strict q from private.commercial_test_quotes x where x.id=(r->>'quote_id')::uuid and x.account_id=actor;
   if not exists(select 1 from public.site_projects p where p.id=q.project_id and p.owner_user_id=actor) then
     raise exception 'commercial_reservation_site_unavailable' using errcode='42501';
   end if;
   r:=r||jsonb_build_object('project_id',q.project_id,'draft_id',q.draft_id,'currency','INR',
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'reservation',r);
end $$;
revoke all on function public.commercial_test_my_checkout_state() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_checkout_state() to authenticated;

-- SOURCE: supabase/proposals/commercial-test-exception-policy.sql blob 96721e2db68e339178f8c4a7afc92d37b9e759cc
-- DRAFT: owner-controlled exceptional offers. Do not install independently.
-- Integrate the exception into quote/order/settlement and UI contracts before release.
-- The normal catalogue, normal offer RPC, normal partner rates, legacy earnings
-- and payout minimum remain unchanged. No actual commission is payable by this draft.

create function private.commercial_test_exception_price(p_standard integer,p_discount_bps integer)
returns integer language plpgsql immutable set search_path='' as $$
begin
 if p_standard is null or p_standard<50000 or p_standard>10000000
 or p_discount_bps is null or p_discount_bps<1 or p_discount_bps>9000 then
   raise exception 'exception_discount_out_of_range' using errcode='22023';
 end if;
 -- Round final amount UP to a whole paise: never exceed the requested discount.
 return ceil(p_standard::numeric*(10000-p_discount_bps)/10000)::integer;
end $$;
revoke all on function private.commercial_test_exception_price(integer,integer) from public,anon,authenticated,service_role;

create table private.commercial_test_exception_offers(
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null,
 package_id text not null,
 days integer not null check(days in (90,365)),
 revision integer not null check(revision>0),
 standard_minor integer not null check(standard_minor between 50000 and 10000000),
 discount_bps integer not null check(discount_bps between 1 and 9000),
 final_minor integer not null check(final_minor>=5000 and final_minor<standard_minor),
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_by uuid not null,
 created_at timestamptz not null,
 expires_at timestamptz,
 check(expires_at is null or (isfinite(expires_at) and expires_at>created_at)),
 check(final_minor=private.commercial_test_exception_price(standard_minor,discount_bps))
);
create table private.commercial_test_exception_rates(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null,
 rate_bps integer not null check(rate_bps between 3001 and 5000),
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_by uuid not null,
 starts_at timestamptz not null,
 ends_at timestamptz,
 check(ends_at is null or (isfinite(ends_at) and ends_at>starts_at))
);
create table private.commercial_test_exception_revocations(
 kind text not null check(kind in ('offer','rate')),
 exception_id uuid not null,
 revoked_by uuid not null,
 revoked_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 primary key(kind,exception_id)
);
alter table private.commercial_test_exception_offers enable row level security;
alter table private.commercial_test_exception_rates enable row level security;
alter table private.commercial_test_exception_revocations enable row level security;
revoke all on private.commercial_test_exception_offers,private.commercial_test_exception_rates,private.commercial_test_exception_revocations from public,anon,authenticated,service_role;
create trigger commercial_exception_offer_immutable before update or delete on private.commercial_test_exception_offers
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_exception_rate_immutable before update or delete on private.commercial_test_exception_rates
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_exception_revocation_immutable before update or delete on private.commercial_test_exception_revocations
 for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_require_exception_owner()
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or (auth.jwt()->>'aal') is distinct from 'aal2'
 or not coalesce(private.is_platform_owner_aal2(),false)
 or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'commercial_exception_owner_required' using errcode='42501';
 end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_exception_requires_read_committed' using errcode='40001'; end if;
 return actor;
end $$;
revoke all on function private.commercial_test_require_exception_owner() from public,anon,authenticated,service_role;

-- Private draft commands: no public grants until the checkout integration is verified.
create function private.commercial_test_create_exception_offer(p_customer uuid,p_package text,p_days int,p_revision int,p_discount_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_price_revisions%rowtype; now_at timestamptz; result uuid;
begin
 if p_customer is null or p_customer=actor or p_package is null or p_days not in (90,365) or p_revision is null then raise exception 'exception_offer_identity_invalid'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_customer::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||p_package||':'||p_days,0));
 if not exists(select 1 from auth.users u where u.id=p_customer and u.email_confirmed_at is not null
  and (u.banned_until is null or u.banned_until<=clock_timestamp())
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
  or exists(select 1 from private.account_deletion_jobs j where j.user_id=p_customer)
 then raise exception 'exception_customer_unavailable'; end if;
 select * into strict price from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1 for share;
 if price.revision<>p_revision then raise exception 'exception_catalog_changed'; end if;
 now_at:=clock_timestamp();
 if p_expiry is not null and (not isfinite(p_expiry) or p_expiry<=now_at) then raise exception 'exception_offer_expiry_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'exception_reason_required'; end if;
 if exists(select 1 from private.commercial_test_exception_offers o where o.customer_id=p_customer and o.package_id=p_package and o.days=p_days and (o.expires_at is null or o.expires_at>now_at)
  and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=o.id)) then raise exception 'exception_offer_already_exists'; end if;
 insert into private.commercial_test_exception_offers(customer_id,package_id,days,revision,standard_minor,discount_bps,final_minor,reason,created_by,created_at,expires_at)
 values(p_customer,p_package,p_days,p_revision,price.standard_minor,p_discount_bps,private.commercial_test_exception_price(price.standard_minor,p_discount_bps),btrim(p_reason),actor,now_at,p_expiry)
 returning id into result;
 return result;
end $$;
revoke all on function private.commercial_test_create_exception_offer(uuid,text,int,int,int,timestamptz,text) from public,anon,authenticated,service_role;

create function private.commercial_test_create_exception_rate(p_affiliate uuid,p_rate_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); now_at timestamptz; result uuid;
begin
 perform private.bmw_affiliate_require_operator();
 if p_affiliate is null or p_rate_bps is null or p_rate_bps not between 3001 and 5000 then raise exception 'exception_rate_out_of_range'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||p_affiliate::text,0));
 if not exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
  where a.id=p_affiliate and a.status='active' and a.owner_user_id<>actor
  and (u.banned_until is null or u.banned_until<=clock_timestamp())
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id))
 then raise exception 'exception_affiliate_unavailable'; end if;
 now_at:=clock_timestamp();
 if p_expiry is not null and (not isfinite(p_expiry) or p_expiry<=now_at) then raise exception 'exception_rate_expiry_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'exception_reason_required'; end if;
 if exists(select 1 from private.commercial_test_exception_rates e where e.affiliate_id=p_affiliate and (e.ends_at is null or e.ends_at>now_at)
   and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id)) then raise exception 'exception_rate_already_exists'; end if;
 insert into private.commercial_test_exception_rates(affiliate_id,rate_bps,reason,created_by,starts_at,ends_at)
 values(p_affiliate,p_rate_bps,btrim(p_reason),actor,now_at,p_expiry) returning id into result;
 return result;
end $$;
revoke all on function private.commercial_test_create_exception_rate(uuid,int,timestamptz,text) from public,anon,authenticated,service_role;

-- Future commercial checkout must freeze the selected exception ID and rate. Do
-- NOT replace the existing normal/legacy rate function with this special lookup.
create function private.commercial_test_exception_rate_at(p_affiliate uuid,p_at timestamptz)
returns table(exception_id uuid,rate_bps integer)
language sql stable set search_path='' as $$
 select e.id,e.rate_bps from private.commercial_test_exception_rates e
 where e.affiliate_id=p_affiliate and e.starts_at<=p_at and (e.ends_at is null or p_at<e.ends_at)
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id and r.revoked_at<=p_at)
 order by e.starts_at desc,e.id desc limit 1
$$;
revoke all on function private.commercial_test_exception_rate_at(uuid,timestamptz) from public,anon,authenticated,service_role;

create function private.commercial_test_revoke_exception(p_kind text,p_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); target uuid;
begin
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'exception_reason_required'; end if;
 if p_kind='offer' then
   select customer_id into strict target from private.commercial_test_exception_offers where id=p_id;
   perform pg_advisory_xact_lock(hashtextextended(target::text,0));
 elsif p_kind='rate' then
   perform private.bmw_affiliate_require_operator();
   select affiliate_id into strict target from private.commercial_test_exception_rates where id=p_id;
   perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||target::text,0));
 else raise exception 'exception_kind_invalid'; end if;
 insert into private.commercial_test_exception_revocations(kind,exception_id,revoked_by,revoked_at,reason)
 values(p_kind,p_id,actor,clock_timestamp(),btrim(p_reason)) on conflict(kind,exception_id) do nothing;
 return found;
end $$;
revoke all on function private.commercial_test_revoke_exception(text,uuid,text) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-access-passes.sql blob 51d1dddb6a70cba99b8531fa588315d8da1134a4
-- Growth Studio: private complimentary access lifecycle, Testing001 proposal only.
-- NOT wired to publishing routes, public RPCs, expiry worker or billing yet.
-- Keep paid entitlement, ordinary trial, payment and acquisition ledgers untouched.
create table private.commercial_test_access_passes(
 id uuid primary key default gen_random_uuid(),
 recipient_email text not null check(recipient_email=lower(btrim(recipient_email)) and length(recipient_email) between 3 and 254 and position('@' in recipient_email)>1),
 allowed_package text check(allowed_package in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 duration_hours integer not null check(duration_hours between 1 and 8760),
 claim_by timestamptz,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_by uuid not null,
 created_at timestamptz not null,
 check(claim_by is null or claim_by>created_at)
);
create table private.commercial_test_access_bindings(
 account_id uuid primary key, project_id uuid not null, package_id text not null,
 bound_at timestamptz not null, unique(account_id,project_id,package_id)
);
create table private.commercial_test_access_claims(
 pass_id uuid primary key references private.commercial_test_access_passes(id),
 account_id uuid not null, project_id uuid not null, package_id text not null,
 claimed_at timestamptz not null,
 foreign key(account_id,project_id,package_id) references private.commercial_test_access_bindings(account_id,project_id,package_id)
);
create table private.commercial_test_access_periods(
 id uuid primary key default gen_random_uuid(),
 pass_id uuid not null references private.commercial_test_access_claims(pass_id),
 request_id uuid not null unique,
 kind text not null check(kind in ('activation','extension')),
 starts_at timestamptz not null, expires_at timestamptz not null,
 duration_hours integer not null check(duration_hours between 1 and 8760),
 recorded_by uuid not null, recorded_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 check(expires_at=starts_at+make_interval(hours=>duration_hours))
);
create unique index commercial_test_access_one_activation on private.commercial_test_access_periods(pass_id) where kind='activation';
create table private.commercial_test_access_revocations(
 pass_id uuid primary key references private.commercial_test_access_passes(id),
 revoked_by uuid not null, revoked_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 8 and 500)
);
alter table private.commercial_test_access_passes enable row level security;
alter table private.commercial_test_access_bindings enable row level security;
alter table private.commercial_test_access_claims enable row level security;
alter table private.commercial_test_access_periods enable row level security;
alter table private.commercial_test_access_revocations enable row level security;
revoke all on private.commercial_test_access_passes,private.commercial_test_access_bindings,private.commercial_test_access_claims,private.commercial_test_access_periods,private.commercial_test_access_revocations from public,anon,authenticated,service_role;
create trigger access_pass_immutable before update or delete on private.commercial_test_access_passes for each row execute function private.commercial_test_immutable_evidence();
create trigger access_binding_immutable before update or delete on private.commercial_test_access_bindings for each row execute function private.commercial_test_immutable_evidence();
create trigger access_claim_immutable before update or delete on private.commercial_test_access_claims for each row execute function private.commercial_test_immutable_evidence();
create trigger access_period_immutable before update or delete on private.commercial_test_access_periods for each row execute function private.commercial_test_immutable_evidence();
create trigger access_revocation_immutable before update or delete on private.commercial_test_access_revocations for each row execute function private.commercial_test_immutable_evidence();

-- The invitation ID is not a bearer credential. Only the intended verified
-- account can claim it. The owner can issue a pass before signup.
create function private.commercial_test_issue_access_pass(p_email text,p_package text,p_hours int,p_claim_by timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); email text:=lower(btrim(p_email)); at_time timestamptz:=clock_timestamp(); result uuid;
begin
 if email is null or length(email) not between 3 and 254 or email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'access_email_invalid'; end if;
 if p_package is not null and p_package not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'access_template_invalid'; end if;
 if p_hours is null or p_hours not between 1 and 8760 then raise exception 'access_duration_invalid'; end if;
 if p_claim_by is not null and (not isfinite(p_claim_by) or p_claim_by<=at_time) then raise exception 'access_claim_deadline_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'access_reason_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email,0));
 if exists(select 1 from private.commercial_test_access_passes p where p.recipient_email=email
   and (p.claim_by is null or p.claim_by>at_time)
   and not exists(select 1 from private.commercial_test_access_claims c where c.pass_id=p.id)
   and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=p.id))
 then raise exception 'access_invitation_already_exists'; end if;
 insert into private.commercial_test_access_passes(recipient_email,allowed_package,duration_hours,claim_by,reason,created_by,created_at)
 values(email,p_package,p_hours,p_claim_by,btrim(p_reason),actor,at_time) returning id into result;
 return result;
end $$;
revoke all on function private.commercial_test_issue_access_pass(text,text,int,timestamptz,text) from public,anon,authenticated,service_role;

create function private.commercial_test_claim_access_pass(p_pass uuid,p_draft uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); email text; p private.commercial_test_access_passes%rowtype; c private.commercial_test_access_claims%rowtype; d record; now_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'access_account_unavailable' using errcode='42501'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'access_requires_read_committed' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select lower(btrim(u.email)) into email from auth.users u where u.id=actor and u.email_confirmed_at is not null;
 if email is null then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
 select * into p from private.commercial_test_access_passes x where x.id=p_pass and x.recipient_email=email;
 if not found then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email,0));
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p.id) then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') or (p.allowed_package is not null and p.allowed_package<>d.package_id) then raise exception 'access_site_not_eligible' using errcode='42501'; end if;
 select * into c from private.commercial_test_access_claims x where x.pass_id=p.id;
 if found then
   if (c.account_id,c.project_id,c.package_id) is distinct from (actor,d.project_id,d.package_id) then raise exception 'access_invitation_unavailable' using errcode='42501'; end if;
   return c.pass_id;
 end if;
 now_at:=clock_timestamp();
 if p.claim_by is not null and p.claim_by<=now_at then raise exception 'access_invitation_expired'; end if;
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound'; end if;
 -- No overlapping unrevoked unstarted or active grants: use owner extension.
 if exists(select 1 from private.commercial_test_access_claims x where x.account_id=actor
  and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=x.pass_id)
  and (not exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id)
   or exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id and z.expires_at>now_at)))
 then raise exception 'access_existing_pass_requires_resolution'; end if;
 insert into private.commercial_test_access_bindings values(actor,d.project_id,d.package_id,now_at) on conflict(account_id) do nothing;
 insert into private.commercial_test_access_claims values(p.id,actor,d.project_id,d.package_id,now_at);
 return p.id;
end $$;
revoke all on function private.commercial_test_claim_access_pass(uuid,uuid) from public,anon,authenticated,service_role;

-- Called only by a future trusted publication transaction after its exact
-- version/publication write succeeds. Claiming alone grants no access.
create function private.commercial_test_activate_access_pass(p_pass uuid,p_version uuid)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c private.commercial_test_access_claims%rowtype; p private.commercial_test_access_passes%rowtype; t timestamptz; prior timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'access_account_unavailable' using errcode='42501'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'access_requires_read_committed' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into strict c from private.commercial_test_access_claims where pass_id=p_pass and account_id=actor;
 select * into strict p from private.commercial_test_access_passes where id=c.pass_id;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||p.recipient_email,0));
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p_pass) then raise exception 'access_pass_revoked'; end if;
 if not exists(select 1 from public.site_projects s join public.site_publications x on x.project_id=s.id and x.owner_user_id=actor and x.is_published
 join public.site_versions v on v.id=x.version_id and v.project_id=s.id and v.owner_user_id=actor
 where s.id=c.project_id and s.owner_user_id=actor and v.id=p_version and v.package_id=c.package_id
 and private.site_legal_version_access_allowed(s.id,v.id) and private.site_legal_public_access_allowed(s.id))
 then raise exception 'access_publication_not_verified'; end if;
 select expires_at into prior from private.commercial_test_access_periods where pass_id=p_pass and kind='activation';
 if found then return prior; end if;
 t:=clock_timestamp();
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(p_pass,p_pass,'activation',t,t+make_interval(hours=>p.duration_hours),p.duration_hours,actor,t,'First successful publication');
 return t+make_interval(hours=>p.duration_hours);
end $$;
revoke all on function private.commercial_test_activate_access_pass(uuid,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_extend_access_pass(p_pass uuid,p_request uuid,p_hours int,p_reason text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); c private.commercial_test_access_claims%rowtype; p private.commercial_test_access_passes%rowtype; prior private.commercial_test_access_periods%rowtype; t timestamptz; start_at timestamptz; last_end timestamptz;
begin
 if p_request is null or p_hours is null or p_hours not between 1 and 8760 then raise exception 'access_duration_invalid'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'access_reason_required'; end if;
 select * into strict c from private.commercial_test_access_claims where pass_id=p_pass;
 select * into strict p from private.commercial_test_access_passes where id=p_pass;
 perform pg_advisory_xact_lock(hashtextextended(c.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||p.recipient_email,0));
 select * into prior from private.commercial_test_access_periods where request_id=p_request;
 if found then
  if (prior.pass_id,prior.kind,prior.duration_hours,prior.reason) is distinct from (p_pass,'extension',p_hours,btrim(p_reason)) then raise exception 'access_extension_identity_conflict'; end if;
  return prior.expires_at;
 end if;
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p_pass) then raise exception 'access_pass_revoked'; end if;
 select max(expires_at) into last_end from private.commercial_test_access_periods where pass_id=p_pass;
 if last_end is null then raise exception 'access_not_activated'; end if;
 if not exists(select 1 from public.site_projects s where s.id=c.project_id and s.owner_user_id=c.account_id) then raise exception 'access_site_not_eligible'; end if;
 t:=clock_timestamp();start_at:=greatest(t,last_end);
 if exists(select 1 from private.commercial_test_access_claims x where x.account_id=c.account_id and x.pass_id<>p_pass
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=x.pass_id)
 and (not exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id)
 or exists(select 1 from private.commercial_test_access_periods z where z.pass_id=x.pass_id and z.expires_at>t))) then raise exception 'access_existing_pass_requires_resolution'; end if;
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(p_pass,p_request,'extension',start_at,start_at+make_interval(hours=>p_hours),p_hours,actor,t,btrim(p_reason));
 return start_at+make_interval(hours=>p_hours);
end $$;
revoke all on function private.commercial_test_extend_access_pass(uuid,uuid,int,text) from public,anon,authenticated,service_role;

create function private.commercial_test_revoke_access_pass(p_pass uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); email text;
begin
 if p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'access_reason_required'; end if;
 select recipient_email into strict email from private.commercial_test_access_passes where id=p_pass;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||email,0));
 insert into private.commercial_test_access_revocations values(p_pass,actor,clock_timestamp(),btrim(p_reason)) on conflict(pass_id) do nothing;
 return found;
end $$;
revoke all on function private.commercial_test_revoke_access_pass(uuid,text) from public,anon,authenticated,service_role;

-- This proves only complimentary entitlement, not payment or actual public routing.
-- Future public-access integration must ALSO enforce legal, ownership, release,
-- publication/version and storage checks and OR this proof with paid/trial proof.
create function private.commercial_test_has_access_pass(p_account uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.commercial_test_access_claims c
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects s on s.id=c.project_id and s.owner_user_id=c.account_id
 where c.account_id=p_account and c.project_id=p_project and c.package_id=p_package
 and t.starts_at<=p_at and t.expires_at>p_at
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id and r.revoked_at<=p_at))
$$;
revoke all on function private.commercial_test_has_access_pass(uuid,uuid,text,timestamptz) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-flex-pricing.sql blob c9e46bd165cccb37ec0a0a1f2e6273373e02674f
-- Flex Publish: immutable daily-price catalogue and customer price review.
-- Testing001 proposal only. No payable quote, provider request or entitlement mutation.
-- Install after the commercial and Growth Studio proposals; first paid acquisition
-- remains account-wide, regardless of amount. No threshold or extra commission.
create table private.commercial_test_flex_prices(
 package_id text not null check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 revision integer not null check(revision>0),
 daily_minor integer not null check(daily_minor between 1000 and 10000),
 changed_by uuid,
 reason text not null check(length(btrim(reason)) between 8 and 500),
 created_at timestamptz not null default clock_timestamp(),
 primary key(package_id,revision),
 check((revision=1)=(changed_by is null))
);
insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,reason)
values('tpl_biostudio_v1',1,1500,'Proposed launch daily price'),('tpl_skillbridge_education_v1',1,1900,'Proposed launch daily price');
alter table private.commercial_test_flex_prices enable row level security;
revoke all on private.commercial_test_flex_prices from public,anon,authenticated,service_role;
create trigger commercial_test_flex_price_immutable before update or delete on private.commercial_test_flex_prices
 for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_flex_calculate(p_rate integer,p_days integer,p_budget integer)
returns jsonb language plpgsql immutable set search_path='' as $$
declare days integer;
begin
 if p_rate is null or p_rate not between 1000 and 10000 or (p_days is null)=(p_budget is null) then
  raise exception 'flex_input_invalid' using errcode='22023';end if;
 if p_days is not null then
  if p_days not between 1 and 30 then raise exception 'flex_duration_invalid' using errcode='22023';end if;
  days:=p_days;
 else
  if p_budget not between 0 and 10000000 then raise exception 'flex_budget_invalid' using errcode='22023';end if;
  days:=least(30,p_budget/p_rate);
 end if;
 return jsonb_build_object('days',days,'duration_hours',days*24,'daily_minor',p_rate,'due_minor',days*p_rate,
  'unspent_budget_minor',case when p_budget is null then null else p_budget-days*p_rate end,
  'currency','INR','minimum_minor',p_rate,'maximum_days',30);
end $$;
revoke all on function private.commercial_test_flex_calculate(integer,integer,integer) from public,anon,authenticated,service_role;

create function public.commercial_test_review_flex(p_draft uuid,p_days integer default null,p_budget_minor integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price private.commercial_test_flex_prices%rowtype; result jsonb; long_price private.commercial_price_revisions%rowtype; first_paid boolean; long_due int;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'flex_requires_read_committed' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published');
 if not found then raise exception 'flex_site_unavailable' using errcode='42501';end if;
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if not private.site_legal_public_access_allowed(d.project_id) or not private.site_legal_action_allowed(actor,d.project_id,null,null) then raise exception 'flex_site_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||d.package_id,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=d.package_id order by revision desc limit 1;
 if not found then raise exception 'flex_template_unavailable';end if;
 result:=private.commercial_test_flex_calculate(price.daily_minor,p_days,p_budget_minor);
 select * into strict long_price from private.commercial_price_revisions x where x.package_id=d.package_id and x.days=90 order by revision desc limit 1;
 first_paid:=not exists(select 1 from private.commercial_test_acquisitions x where x.account_id=actor)
 and not exists(select 1 from private.site_test_payment_orders x where x.owner_user_id=actor and x.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders x where x.owner_user_id=actor and x.status='paid')
 and not exists(select 1 from private.site_publishing_orders x where x.owner_user_id=actor and x.status='paid');
 long_due:=case when first_paid then long_price.first_minor else long_price.standard_minor end;
 return result||jsonb_build_object('review_only',true,'payment_enabled',false,'project_id',d.project_id,'draft_id',p_draft,
  'package_id',d.package_id,'revision',price.revision,'reviewed_at',clock_timestamp(),'first_paid_purchase',first_paid,
  'comparison_90d_minor',long_due,'comparison_90d_revision',long_price.revision,'comparison_90d_introductory',long_due<long_price.standard_minor,
  'commission_rule','first_eligible_paid_purchase_only','auto_renew',false);
end $$;
revoke all on function public.commercial_test_review_flex(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_flex(uuid,integer,integer) to authenticated;

-- Owner may revise draft prices before any payment release; never changes an order.
create function public.commercial_test_owner_flex_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return (select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,daily_minor,created_at,reason from private.commercial_test_flex_prices order by package_id,revision desc) x);
end $$;
create function public.commercial_test_owner_revise_flex(p_package text,p_revision integer,p_daily_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_flex_prices%rowtype;
begin
 if p_daily_minor is null or p_daily_minor not between 1000 and 10000 or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'flex_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||p_package,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=p_package order by revision desc limit 1;
 if not found then raise exception 'flex_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'flex_catalog_changed' using errcode='40001';end if;
 if price.daily_minor=p_daily_minor then return price.revision;end if;
 insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,changed_by,reason)
 values(p_package,price.revision+1,p_daily_minor,actor,btrim(p_reason));
 return price.revision+1;
end $$;
revoke all on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-flex-integration.sql blob 5ca7c3f6546eecf33ba3d302c430d4bca340a627
-- Separate Flex gate: enabling ordinary commercial purchases must not activate Flex.
create table private.commercial_test_flex_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_flex_release values(true,false);
alter table private.commercial_test_flex_release enable row level security;
revoke all on private.commercial_test_flex_release from public,anon,authenticated,service_role;
create function private.commercial_test_guard_flex_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.plan_id='commercial_test_flex' and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) then
  perform 1 from private.commercial_test_flex_release where singleton and enabled for share;
  if not found then raise exception 'flex_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_flex_release before insert or update of status on private.site_test_payment_orders for each row execute function private.commercial_test_guard_flex_release();
revoke all on function private.commercial_test_guard_flex_release() from public,anon,authenticated,service_role;
-- Flex Publish integration into the existing frozen quote/order/settlement lane.
-- Apply after Flex pricing and earlier commercial proposals, before release.
-- Legacy constraints stay unchanged; ordinary commercial plans retain their ₹500 floor.
-- A Flex price must equal immutable catalogue rate * exact whole-day duration.
alter table private.commercial_test_flex_prices add unique(package_id,revision,daily_minor);
alter table private.commercial_test_quotes
 drop constraint if exists commercial_test_quotes_package_id_days_revision_fkey,
 drop constraint commercial_test_quotes_due_minor_check,
 drop constraint commercial_test_quotes_price_reason_check,
 add column flex_daily_minor integer,
 add column regular_days integer generated always as (case when flex_daily_minor is null then days end) stored,
 add column regular_revision integer generated always as (case when flex_daily_minor is null then revision end) stored,
 add column flex_revision integer generated always as (case when flex_daily_minor is not null then revision end) stored,
 add constraint commercial_quote_regular_catalog_fk foreign key(package_id,regular_days,regular_revision) references private.commercial_price_revisions(package_id,days,revision),
 add constraint commercial_quote_flex_catalog_fk foreign key(package_id,flex_revision,flex_daily_minor) references private.commercial_test_flex_prices(package_id,revision,daily_minor),
 add constraint commercial_quote_exact_kind check(
  (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and days in (90,365) and due_minor>=50000)
  or (price_reason='flex' and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and days between 1 and 30
    and due_minor=days*flex_daily_minor and renewal_minor=due_minor and offer_id is null));
alter table private.commercial_test_order_terms
 drop constraint commercial_test_order_terms_check1,
 drop constraint commercial_test_order_terms_check2,
 drop constraint commercial_test_order_terms_price_reason_check,
 add column flex_daily_minor integer,
 add column flex_revision integer generated always as (case when flex_daily_minor is not null then revision end) stored,
 add constraint commercial_terms_flex_catalog_fk foreign key(package_id,flex_revision,flex_daily_minor) references private.commercial_test_flex_prices(package_id,revision,daily_minor),
 add constraint commercial_terms_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and amount_minor between 50000 and 10000000
  and renewal_minor>=amount_minor and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='flex' and plan_id='commercial_test_flex' and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000
  and duration_days between 1 and 30 and amount_minor=duration_days*flex_daily_minor and renewal_minor=amount_minor and offer_id is null));
alter table private.site_test_payment_orders drop constraint site_test_order_exact_price_contract,
 add constraint site_test_order_exact_price_contract check(
 (commercial_terms_id is null and ((plan_id='publish_1_month' and amount_minor=30000 and duration_days=30)
 or (plan_id='publish_3_months' and amount_minor=70000 and duration_days=90)
 or (plan_id='publish_6_months' and amount_minor=120000 and duration_days=180)))
 or (commercial_terms_id=id and commercial_terms_id is not null and plan_id in ('commercial_test_90d','commercial_test_365d','commercial_test_flex')));
alter table private.commercial_test_settlements drop constraint commercial_test_settlements_duration_days_check,
 add constraint commercial_test_settlements_duration_days_check check(duration_days between 1 and 30 or duration_days in (90,365));
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check,drop constraint site_billing_accounts_plan_id_check,
 add constraint site_billing_accounts_amount_minor_check check(
 (pricing_version<>'bmw-commercial-test-v1' and amount_minor in (30000,70000,120000))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id in ('commercial_test_90d','commercial_test_365d') and amount_minor between 50000 and 10000000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_flex' and amount_minor between 1000 and 300000)),
 add constraint site_billing_accounts_plan_id_check check(
 (pricing_version<>'bmw-commercial-test-v1' and (billing_plan_id is null or billing_plan_id in ('publish_1_month','publish_3_months','publish_6_months')))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id is not null and billing_plan_id in ('commercial_test_90d','commercial_test_365d','commercial_test_flex')));

-- Preserve same immutable quote/draft/account/amount identity at the order boundary.
create function private.commercial_test_guard_flex_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.price_reason<>'flex' then return new; end if;
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.account_id and (b.project_id,b.package_id) is distinct from (new.project_id,new.package_id)) then raise exception 'access_account_already_bound';end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
  where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
  and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason,q.flex_daily_minor)
   is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason,new.flex_daily_minor))
 then raise exception 'flex_frozen_quote_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_flex_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_flex_terms();
revoke all on function private.commercial_test_guard_flex_terms() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.commercial_test_review_my_price(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare package text; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; flex private.commercial_test_flex_prices%rowtype;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package order by f.revision desc limit 1;
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor);
 end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_prepare_quote(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,o.id as offer_id,o.expires_at as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
     and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
   order by f.created_at desc,f.id limit 1
 ) o on true
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason'='personal' and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and offer_id is not distinct from terms.offer_id
   and flex_daily_minor is not distinct from (terms.price->>'daily_minor')::int
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at,flex_daily_minor)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry),(terms.price->>'daily_minor')::int)
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at,'flex_daily_minor',saved.flex_daily_minor);
end $function$;
create or replace function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 if q.price_reason='flex' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||q.package_id,0));
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or (current_price->>'daily_minor')::int is distinct from q.flex_daily_minor
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
      and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at,flex_daily_minor)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case when q.price_reason='flex' then 'commercial_test_flex' when q.days=90 then 'commercial_test_90d' when q.days=365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at,q.flex_daily_minor) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;

create or replace function public.commercial_test_submit_reservation(p_quote uuid,p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t jsonb; o private.site_test_payment_orders%rowtype; result_status text;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_quote is null or p_reservation is null then raise exception 'commercial_request_invalid' using errcode='22023'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
 if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 -- Existing conversion checks the quote/reservation relationship, current ownership,
 -- legal and release gates, frozen server price, and exact project/draft identity.
 t:=private.commercial_test_accept_reservation(p_reservation,p_quote);
 select * into strict o from private.site_test_payment_orders x
 where x.id=(t->>'order_id')::uuid and x.commercial_terms_id=x.id and x.owner_user_id=actor and x.project_id=(t->>'project_id')::uuid;
 if not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=actor) then
   raise exception 'site_operation_not_authorized' using errcode='42501';
 end if;
 result_status:=o.status;
 -- A durable capture must be recovered, never treated as an invitation to pay again.
 if o.status<>'paid' and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
    and e.verification_source in ('webhook','checkout_api','reconciliation_api')
    and e.processing_status in ('received','processed')) then
   result_status:='captured_pending_fulfillment';
 end if;
 return jsonb_build_object('order_id',o.id,'quote_id',p_quote,'reservation_id',p_reservation,
   'project_id',o.project_id,'plan_id',o.plan_id,'amount_minor',o.amount_minor,'currency',o.currency,
   'duration_days',o.duration_days,'receipt',o.receipt,'payment_mode','test',
   'price_reason',t->>'price_reason','flex_daily_minor',(t->>'flex_daily_minor')::int,'order_status',result_status,'provider_order_id',o.provider_order_id);
end $$;
create or replace function public.commercial_test_my_checkout_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled)
   and exists(select 1 from private.site_test_payment_lane_settings where singleton and enabled)
   and coalesce(private.site_preview_publishing_release_ready(),false)
   and coalesce(private.site_studio_schema_installation_ready(),false) into enabled_now;
 r:=public.commercial_test_my_reservation();
 if r is not null then
   select * into strict q from private.commercial_test_quotes x where x.id=(r->>'quote_id')::uuid and x.account_id=actor;
   if not exists(select 1 from public.site_projects p where p.id=q.project_id and p.owner_user_id=actor) then
     raise exception 'commercial_reservation_site_unavailable' using errcode='42501';
   end if;
   r:=r||jsonb_build_object('project_id',q.project_id,'draft_id',q.draft_id,'currency','INR',
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason,'flex_daily_minor',q.flex_daily_minor);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'flex_enabled',enabled_now and exists(select 1 from private.commercial_test_flex_release where singleton and enabled),'reservation',r);
end $$;

-- SOURCE: supabase/proposals/commercial-test-exception-checkout.sql blob f7b27dc97ec54c8f4400320fb003b5a145813763
-- Exceptional discounts reuse the existing commercial order and hold ledger.
-- Install after Flex integration and the private exception policy. Release closed.
create table private.commercial_test_exception_checkout_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_exception_checkout_release values(true,false);
alter table private.commercial_test_exception_checkout_release enable row level security;
revoke all on private.commercial_test_exception_checkout_release from public,anon,authenticated,service_role;
alter table private.commercial_test_quotes
 drop constraint commercial_quote_exact_kind,drop constraint commercial_test_quotes_check2,
 add column exception_discount_bps integer,
 add constraint commercial_quote_offer_identity check((price_reason in ('personal','exceptional'))=(offer_id is not null)),
 add constraint commercial_quote_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and days in (90,365) and due_minor>=50000)
 or (price_reason='flex' and exception_discount_bps is null and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and days between 1 and 30 and due_minor=days*flex_daily_minor and renewal_minor=due_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and days in (90,365) and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and due_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000)));
alter table private.commercial_test_order_terms
 drop constraint commercial_terms_exact_kind,drop constraint commercial_test_order_terms_check,
 add column exception_discount_bps integer,
 add constraint commercial_terms_offer_identity check((price_reason in ('personal','exceptional'))=(offer_id is not null)),
 add constraint commercial_terms_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and amount_minor between 50000 and 10000000 and renewal_minor>=amount_minor and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='flex' and exception_discount_bps is null and plan_id='commercial_test_flex' and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and duration_days between 1 and 30 and amount_minor=duration_days*flex_daily_minor and renewal_minor=amount_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and amount_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000) and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365))));
-- Billing amounts below the ordinary floor must still match the immutable term
-- and settlement enforced by commercial_test_guard_billing.
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check,
 add constraint site_billing_accounts_amount_minor_check check(
 (pricing_version<>'bmw-commercial-test-v1' and amount_minor in (30000,70000,120000))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id in ('commercial_test_90d','commercial_test_365d') and amount_minor between 5000 and 10000000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_flex' and amount_minor between 1000 and 300000));
create function private.commercial_test_guard_exception_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.price_reason<>'exceptional' then return new;end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
 where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
 and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason,q.offer_id,q.exception_discount_bps)
 is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason,new.offer_id,new.exception_discount_bps))
 then raise exception 'exception_frozen_quote_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_exception_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_exception_terms();
revoke all on function private.commercial_test_guard_exception_terms() from public,anon,authenticated,service_role;
create function private.commercial_test_guard_exception_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.commercial_terms_id is not null and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) and exists(select 1 from private.commercial_test_order_terms t where t.order_id=new.id and t.price_reason='exceptional') then
 perform 1 from private.commercial_test_exception_checkout_release where singleton and enabled for share;
 if not found then raise exception 'exception_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_exception_release before insert or update of status on private.site_test_payment_orders for each row execute function private.commercial_test_guard_exception_release();
revoke all on function private.commercial_test_guard_exception_release() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.commercial_test_review_my_price(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare package text; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; exceptional private.commercial_test_exception_offers%rowtype; flex private.commercial_test_flex_prices%rowtype;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package order by f.revision desc limit 1;
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor);
 end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 if exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled) then
 select e.* into exceptional from private.commercial_test_exception_offers e where e.customer_id=auth.uid() and e.package_id=package and e.days=p_days and e.revision=price.revision and e.standard_minor=price.standard_minor and e.created_at<=statement_timestamp() and (e.expires_at is null or e.expires_at>statement_timestamp()) and e.final_minor<due
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id)
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=e.id and h.state in ('held','redeemed')) order by e.final_minor,e.created_at desc,e.id limit 1;
 if found then return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,'due_minor',exceptional.final_minor,'renewal_minor',price.standard_minor,'price_reason','exceptional','exception_offer_id',exceptional.id,'discount_bps',exceptional.discount_bps); end if;
 end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_prepare_quote(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,coalesce(o.id,e.id) as offer_id,coalesce(o.expires_at,e.expires_at) as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
     and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
   order by f.created_at desc,f.id limit 1
 ) o on true
 left join private.commercial_test_exception_offers e on e.id=(q.value->>'exception_offer_id')::uuid and e.customer_id=actor
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason' in ('personal','exceptional') and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and offer_id is not distinct from terms.offer_id
   and flex_daily_minor is not distinct from (terms.price->>'daily_minor')::int
   and exception_discount_bps is not distinct from (terms.price->>'discount_bps')::int
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at,flex_daily_minor,exception_discount_bps)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry),(terms.price->>'daily_minor')::int,(terms.price->>'discount_bps')::int)
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at,'flex_daily_minor',saved.flex_daily_minor,'exception_discount_bps',saved.exception_discount_bps);
end $function$;
create or replace function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 if q.price_reason='flex' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||q.package_id,0));
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or (current_price->>'daily_minor')::int is distinct from q.flex_daily_minor
 or (current_price->>'discount_bps')::int is distinct from q.exception_discount_bps
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='exceptional' then
   if (current_price->>'exception_offer_id')::uuid is distinct from q.offer_id then raise exception 'commercial_offer_changed';end if;
 elsif q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
      and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at,flex_daily_minor,exception_discount_bps)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case when q.price_reason='flex' then 'commercial_test_flex' when q.days=90 then 'commercial_test_90d' when q.days=365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at,q.flex_daily_minor,q.exception_discount_bps) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;

create or replace function private.commercial_test_hold_offer()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.offer_id is null then return new; end if;
 if new.price_reason='exceptional' then
 perform 1 from private.commercial_test_exception_offers e where e.id=new.offer_id and e.customer_id=new.account_id and e.package_id=new.package_id and e.days=new.duration_days and e.revision=new.revision and e.standard_minor=new.renewal_minor and e.final_minor=new.amount_minor and e.discount_bps=new.exception_discount_bps and e.created_at<=new.frozen_at and (e.expires_at is null or e.expires_at>new.frozen_at) and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id);
 else
 perform 1 from private.commercial_test_private_offers f where f.id=new.offer_id
 and f.customer_id=new.account_id and f.package_id=new.package_id and f.days=new.duration_days
 and f.revision=new.revision and f.final_minor=new.amount_minor and f.revoked_at is null
 and f.created_at<=new.frozen_at and f.expires_at>new.frozen_at for share;
 end if;
 if not found then raise exception 'commercial_offer_changed'; end if;
 insert into private.commercial_test_offer_holds(order_id,offer_id,state,held_at)
 values(new.order_id,new.offer_id,'held',new.frozen_at);
 return new;
end $$;
create or replace function public.commercial_test_submit_reservation(p_quote uuid,p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t jsonb; o private.site_test_payment_orders%rowtype; result_status text;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_quote is null or p_reservation is null then raise exception 'commercial_request_invalid' using errcode='22023'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
 if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 -- Existing conversion checks the quote/reservation relationship, current ownership,
 -- legal and release gates, frozen server price, and exact project/draft identity.
 t:=private.commercial_test_accept_reservation(p_reservation,p_quote);
 select * into strict o from private.site_test_payment_orders x
 where x.id=(t->>'order_id')::uuid and x.commercial_terms_id=x.id and x.owner_user_id=actor and x.project_id=(t->>'project_id')::uuid;
 if not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=actor) then
   raise exception 'site_operation_not_authorized' using errcode='42501';
 end if;
 result_status:=o.status;
 -- A durable capture must be recovered, never treated as an invitation to pay again.
 if o.status<>'paid' and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
    and e.verification_source in ('webhook','checkout_api','reconciliation_api')
    and e.processing_status in ('received','processed')) then
   result_status:='captured_pending_fulfillment';
 end if;
 return jsonb_build_object('order_id',o.id,'quote_id',p_quote,'reservation_id',p_reservation,
   'project_id',o.project_id,'plan_id',o.plan_id,'amount_minor',o.amount_minor,'currency',o.currency,
   'duration_days',o.duration_days,'receipt',o.receipt,'payment_mode','test',
   'exception_discount_bps',(t->>'exception_discount_bps')::int,'renewal_minor',(t->>'renewal_minor')::int,'price_reason',t->>'price_reason','flex_daily_minor',(t->>'flex_daily_minor')::int,'order_status',result_status,'provider_order_id',o.provider_order_id);
end $$;
create or replace function public.commercial_test_my_checkout_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled)
   and exists(select 1 from private.site_test_payment_lane_settings where singleton and enabled)
   and coalesce(private.site_preview_publishing_release_ready(),false)
   and coalesce(private.site_studio_schema_installation_ready(),false) into enabled_now;
 r:=public.commercial_test_my_reservation();
 if r is not null then
   select * into strict q from private.commercial_test_quotes x where x.id=(r->>'quote_id')::uuid and x.account_id=actor;
   if not exists(select 1 from public.site_projects p where p.id=q.project_id and p.owner_user_id=actor) then
     raise exception 'commercial_reservation_site_unavailable' using errcode='42501';
   end if;
   r:=r||jsonb_build_object('project_id',q.project_id,'draft_id',q.draft_id,'currency','INR',
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason,'flex_daily_minor',q.flex_daily_minor,'exception_discount_bps',q.exception_discount_bps);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'flex_enabled',enabled_now and exists(select 1 from private.commercial_test_flex_release where singleton and enabled),'exception_enabled',enabled_now and exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled),'reservation',r);
end $$;

-- SOURCE: supabase/proposals/commercial-test-exception-commission.sql blob fed8f9f1427629661c4cc40c62c99f6e5d156f58
-- Exceptional commission is frozen only on a commercial first acquisition.
-- Ordinary legacy rate lookups remain unchanged; actual payout is not enabled.
create table private.commercial_test_exception_rate_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_exception_rate_release values(true,false);
alter table private.commercial_test_exception_rate_release enable row level security;
revoke all on private.commercial_test_exception_rate_release from public,anon,authenticated,service_role;
alter table private.commercial_test_affiliate_snapshots
 drop constraint commercial_test_affiliate_snapshots_check1,
 add column exception_rate_id uuid references private.commercial_test_exception_rates(id),
 add constraint commercial_test_affiliate_snapshots_check1 check(
 (affiliate_id is null and rate_bps is null and attribution_at is null and attribution_expires_at is null and exception_rate_id is null)
 or (affiliate_id is not null and rate_bps is not null
 and ((rate_bps between 100 and 3000 and exception_rate_id is null) or (rate_bps between 3001 and 5000 and exception_rate_id is not null))
 and attribution_at is not null and attribution_expires_at is not null and attribution_at<=frozen_at and attribution_expires_at>frozen_at));
alter table private.commercial_test_acquisitions drop constraint commercial_test_acquisitions_rate_bps_check,
 add constraint commercial_test_acquisitions_rate_bps_check check(rate_bps between 100 and 5000);
create function private.commercial_test_guard_exception_rate_snapshot()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.exception_rate_id is null then return new;end if;
 if not exists(select 1 from private.commercial_test_exception_rates e where e.id=new.exception_rate_id and e.affiliate_id=new.affiliate_id and e.rate_bps=new.rate_bps
 and e.starts_at<=new.frozen_at and (e.ends_at is null or e.ends_at>new.frozen_at)
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id and r.revoked_at<=new.frozen_at))
 then raise exception 'exception_rate_snapshot_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_exception_rate_snapshot before insert on private.commercial_test_affiliate_snapshots
 for each row execute function private.commercial_test_guard_exception_rate_snapshot();
revoke all on function private.commercial_test_guard_exception_rate_snapshot() from public,anon,authenticated,service_role;
-- Alphabetically after the existing before-insert commercial_test_snapshot_rate trigger.
create function private.commercial_test_validate_exception_acquisition()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.rate_bps>3000 and not exists(select 1 from private.commercial_test_affiliate_snapshots s
 where s.order_id=new.order_id and s.account_id=new.account_id and s.affiliate_id=new.captured_affiliate_id and s.rate_bps=new.rate_bps and s.exception_rate_id is not null and new.purchase_kind='publish')
 then raise exception 'exception_acquisition_rate_not_frozen';end if;
 return new;
end $$;
create trigger commercial_test_validate_exception_acquisition before insert or update on private.commercial_test_acquisitions
 for each row execute function private.commercial_test_validate_exception_acquisition();
revoke all on function private.commercial_test_validate_exception_acquisition() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_freeze_affiliate()
returns trigger language plpgsql security definer set search_path='' as $$
declare partner uuid; rate int; exceptional uuid; attributed timestamptz; expires timestamptz; eligibility text:='direct';
begin
 -- Same owner barrier as acquisition and referral writes. No attribution lookup at fulfillment.
 perform pg_advisory_xact_lock(hashtextextended(new.account_id::text,0));
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=new.account_id)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=new.account_id and o.status='paid') then
   eligibility:='prior_purchase';
 else
   if exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
     select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
     from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id
     join auth.users u on u.id=a.owner_user_id
     where t.referred_user_id=new.account_id and t.attributed_at<=new.frozen_at and t.expires_at>new.frozen_at
      and a.owner_user_id<>new.account_id and a.status='active'
      and (u.banned_until is null or u.banned_until<=new.frozen_at)
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
      and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
     for share of t,a;
   end if;
   if partner is not null then
     perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||partner::text,0));
     if exists(select 1 from private.commercial_test_exception_rate_release where singleton and enabled) then
       select e.exception_id,e.rate_bps into exceptional,rate from private.commercial_test_exception_rate_at(partner,new.frozen_at) e;
     end if;
     if exceptional is null then rate:=private.commercial_test_rate_at(partner,new.frozen_at);end if;
     eligibility:='referred';
   end if;
 end if;
 insert into private.commercial_test_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,attribution_at,attribution_expires_at,frozen_at,eligibility,exception_rate_id)
 values(new.order_id,new.account_id,partner,rate,attributed,expires,new.frozen_at,eligibility,exceptional);
 return new;
end $$;

-- SOURCE: supabase/proposals/commercial-test-unified-catalogue.sql blob 1d62a1dd4e7da3cc8fb5aa073e650d188cf6b45c
-- TESTING001 PROPOSAL ONLY. Install after exception checkout and Flex catalogue.
-- Supersedes the ordinary-only shared-fixed-plan-review proposal in a complete
-- commercial installation. Never install both. Preserves the existing quote,
-- reservation, Flex duration, exception offer holds and payment release guards.
-- No new payment SKU is accepted here. No production deployment.
create function private.commercial_test_account_catalogue_review(p_package text,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text:=p_package; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; exceptional private.commercial_test_exception_offers%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if p_days is null or p_days not in (90,365) then raise exception 'fixed_review_term_invalid';end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 if exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled) then
 select e.* into exceptional from private.commercial_test_exception_offers e where e.customer_id=auth.uid() and e.package_id=package and e.days=p_days and e.revision=price.revision and e.standard_minor=price.standard_minor and e.created_at<=statement_timestamp() and (e.expires_at is null or e.expires_at>statement_timestamp()) and e.final_minor<due
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id)
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=e.id and h.state in ('held','redeemed')) order by e.final_minor,e.created_at desc,e.id limit 1;
 if found then return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,'due_minor',exceptional.final_minor,'renewal_minor',price.standard_minor,'price_reason','exceptional','exception_offer_id',exceptional.id,'discount_bps',exceptional.discount_bps); end if;
 end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $$;
revoke all on function private.commercial_test_account_catalogue_review(text,integer) from public,anon,authenticated,service_role;
create or replace function public.commercial_test_review_my_price(p_draft uuid,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text; flex private.commercial_test_flex_prices%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package order by f.revision desc limit 1;
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor);
 end if;
 return private.commercial_test_account_catalogue_review(package,p_days);
end $$;
revoke all on function public.commercial_test_review_my_price(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer) to authenticated;
-- Separate product identity. The ₹399/₹499 amounts remain a review-only
-- proposal, not an exception to the existing fixed-plan checkout minimum.
create table private.commercial_test_monthly_catalogue(
 package_id text not null check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 revision integer not null check(revision>0),
 amount_minor integer not null check(amount_minor between 1000 and 10000000),
 created_at timestamptz not null default clock_timestamp(),
 primary key(package_id,revision)
);
alter table private.commercial_test_monthly_catalogue enable row level security;
revoke all on private.commercial_test_monthly_catalogue from public,anon,authenticated,service_role;
insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor) values
 ('tpl_biostudio_v1',1,39900),('tpl_skillbridge_education_v1',1,49900);
create trigger commercial_test_monthly_catalogue_immutable before update or delete on private.commercial_test_monthly_catalogue
 for each row execute function private.commercial_test_immutable_evidence();
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',r.first_minor,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps')) order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'review_only',true,'payment_enabled',false)
 into monthly from private.commercial_test_monthly_catalogue m where m.package_id=p_package order by m.revision desc limit 1;
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'max_days',30,'review_only',true,
 'payment_enabled',false) into flex from private.commercial_test_flex_prices f where f.package_id=p_package order by f.revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-monthly-checkout.sql blob 7aa0195298b6e394505b7438a7ccd90e76b05147
-- TESTING001 ONLY. Apply after commercial-test-unified-catalogue and all its
-- prerequisite proposals. Monthly has its own SKU, revision and release gate.
-- Keep ordinary ₹500 floor, Flex 1–30-day calculation, legacy and exceptional
-- constraints intact. No provider, frontend or release activation in this file.
create table private.commercial_test_monthly_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_monthly_release values(true,false);
alter table private.commercial_test_monthly_release enable row level security;
revoke all on private.commercial_test_monthly_release from public,anon,authenticated,service_role;

alter table private.commercial_test_monthly_catalogue add unique(package_id,revision,amount_minor);
alter table private.commercial_test_quotes
 drop constraint commercial_quote_regular_catalog_fk,
 drop column regular_days,drop column regular_revision,
 add column regular_days integer generated always as (case when flex_daily_minor is null and price_reason<>'monthly' then days end) stored,
 add column regular_revision integer generated always as (case when flex_daily_minor is null and price_reason<>'monthly' then revision end) stored,
 add column monthly_revision integer generated always as (case when price_reason='monthly' then revision end) stored,
 add constraint commercial_quote_regular_catalog_fk foreign key(package_id,regular_days,regular_revision) references private.commercial_price_revisions(package_id,days,revision),
 add constraint commercial_quote_monthly_catalog_fk foreign key(package_id,monthly_revision,due_minor) references private.commercial_test_monthly_catalogue(package_id,revision,amount_minor);
alter table private.commercial_test_quotes drop constraint commercial_quote_exact_kind,
 add constraint commercial_quote_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and days in (90,365) and due_minor>=50000)
 or (price_reason='flex' and exception_discount_bps is null and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and days between 1 and 30 and due_minor=days*flex_daily_minor and renewal_minor=due_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and days in (90,365) and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and due_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000))
 or (price_reason='monthly' and days=30 and flex_daily_minor is null and exception_discount_bps is null and offer_id is null and due_minor=renewal_minor and due_minor between 1000 and 10000000));
alter table private.commercial_test_order_terms
 add column monthly_revision integer generated always as (case when price_reason='monthly' then revision end) stored,
 add constraint commercial_terms_monthly_catalog_fk foreign key(package_id,monthly_revision,amount_minor) references private.commercial_test_monthly_catalogue(package_id,revision,amount_minor),
 drop constraint commercial_terms_exact_kind,
 add constraint commercial_terms_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and amount_minor between 50000 and 10000000 and renewal_minor>=amount_minor and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='flex' and exception_discount_bps is null and plan_id='commercial_test_flex' and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and duration_days between 1 and 30 and amount_minor=duration_days*flex_daily_minor and renewal_minor=amount_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and amount_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000) and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='monthly' and plan_id='commercial_test_monthly' and duration_days=30 and flex_daily_minor is null and exception_discount_bps is null and offer_id is null and amount_minor=renewal_minor and amount_minor between 1000 and 10000000));
alter table private.site_test_payment_orders drop constraint site_test_order_exact_price_contract,
 add constraint site_test_order_exact_price_contract check(
 (commercial_terms_id is null and ((plan_id='publish_1_month' and amount_minor=30000 and duration_days=30)
 or (plan_id='publish_3_months' and amount_minor=70000 and duration_days=90)
 or (plan_id='publish_6_months' and amount_minor=120000 and duration_days=180)))
 or (commercial_terms_id=id and commercial_terms_id is not null and plan_id in ('commercial_test_90d','commercial_test_365d','commercial_test_flex','commercial_test_monthly')));
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check,
 add constraint site_billing_accounts_amount_minor_check check(
 (pricing_version<>'bmw-commercial-test-v1' and amount_minor in (30000,70000,120000))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id in ('commercial_test_90d','commercial_test_365d') and amount_minor between 5000 and 10000000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_flex' and amount_minor between 1000 and 300000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_monthly' and amount_minor between 1000 and 10000000));
alter table public.site_billing_accounts drop constraint site_billing_accounts_plan_id_check,
 add constraint site_billing_accounts_plan_id_check check(
 (pricing_version<>'bmw-commercial-test-v1' and (billing_plan_id is null or billing_plan_id in ('publish_1_month','publish_3_months','publish_6_months')))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id is not null and billing_plan_id in ('commercial_test_90d','commercial_test_365d','commercial_test_flex'))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_monthly'));

create function private.commercial_test_review_monthly(p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; m private.commercial_test_monthly_catalogue%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=auth.uid()
 where x.id=p_draft and x.owner_user_id=auth.uid() and p.status in ('draft','published');
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=auth.uid() and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 select * into strict m from private.commercial_test_monthly_catalogue where package_id=d.package_id order by revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','days',30,'revision',m.revision,'due_minor',m.amount_minor,'renewal_minor',m.amount_minor,'price_reason','monthly');
end $$;
revoke all on function private.commercial_test_review_monthly(uuid) from public,anon,authenticated,service_role;

create function public.commercial_test_prepare_monthly_quote(p_draft uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price jsonb; saved private.commercial_test_quotes%rowtype; started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and p.status in ('draft','published');
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||d.package_id,0));
 started:=clock_timestamp();price:=private.commercial_test_review_monthly(p_draft);
 select * into saved from private.commercial_test_quotes where account_id=actor and draft_id=p_draft and project_id=d.project_id and package_id=d.package_id
 and price_reason='monthly' and days=30 and revision=(price->>'revision')::int and due_minor=(price->>'due_minor')::int and expires_at>started order by created_at desc limit 1;
 if not found then
 insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,created_at,expires_at)
 values(actor,d.project_id,p_draft,d.package_id,30,(price->>'revision')::int,(price->>'due_minor')::int,(price->>'renewal_minor')::int,'monthly',started,started+interval '15 minutes') returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'currency','INR','days',30,'revision',saved.revision,'due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason','monthly','expires_at',saved.expires_at);
end $$;
revoke all on function public.commercial_test_prepare_monthly_quote(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_monthly_quote(uuid) to authenticated;

create function private.commercial_test_guard_monthly_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.price_reason<>'monthly' then return new;end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
 where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
 and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason)
 is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason)) then raise exception 'monthly_frozen_quote_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_monthly_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_monthly_terms();
revoke all on function private.commercial_test_guard_monthly_terms() from public,anon,authenticated,service_role;

create function private.commercial_test_guard_monthly_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.plan_id='commercial_test_monthly' and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) then
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_monthly_release before insert or update of status on private.site_test_payment_orders for each row execute function private.commercial_test_guard_monthly_release();
revoke all on function private.commercial_test_guard_monthly_release() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.commercial_test_reserve_quote(p_quote uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  snapshot private.commercial_test_quotes%rowtype;
  reservation private.commercial_test_reservations%rowtype;
  current_quote jsonb;
begin
  if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
  if p_request is null or p_quote is null then raise exception 'Missing quote or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
  update private.commercial_test_reservations set status='expired'
    where account_id=actor and status='reserved' and expires_at<=clock_timestamp();
  select * into strict snapshot from private.commercial_test_quotes where id=p_quote and account_id=actor;
  select * into reservation from private.commercial_test_reservations where account_id=actor and request_id=p_request;
  if found then
    if reservation.quote_id<>p_quote then raise exception 'Request already used for a different quote'; end if;
  else
    if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=actor
       and o.status in ('pending','requesting','provider_unknown','created')) or
       exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=actor
       and o.status in ('reserved','provider_unknown','created')) then
       raise exception 'commercial_existing_order_requires_resolution';
    end if;
    if snapshot.expires_at<=clock_timestamp() then raise exception 'Refresh the expired quote'; end if;
    current_quote:=case when snapshot.price_reason='monthly' then public.commercial_test_prepare_monthly_quote(snapshot.draft_id) else public.commercial_test_prepare_quote(snapshot.draft_id,snapshot.days) end;
    if (current_quote->>'quote_id')::uuid<>p_quote then raise exception 'Refresh the changed quote'; end if;
    select * into reservation from private.commercial_test_reservations where account_id=actor and status='reserved';
    if found then
      if reservation.quote_id<>p_quote then raise exception 'Release the existing reservation first'; end if;
      -- A second request key must never alias a cancelled and later recreated reservation.
      if reservation.request_id<>p_request then raise exception 'An existing reservation already holds this quote'; end if;
    else
      insert into private.commercial_test_reservations(account_id,quote_id,request_id,status,expires_at)
        values(actor,p_quote,p_request,'reserved',snapshot.expires_at) returning * into reservation;
    end if;
  end if;
  return jsonb_build_object('id',reservation.id,'quote_id',p_quote,'status',reservation.status,'expires_at',reservation.expires_at);
end $function$;
create or replace function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 if q.price_reason='monthly' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||q.package_id,0));
 elsif q.price_reason='flex' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||q.package_id,0));
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=case when q.price_reason='monthly' then private.commercial_test_review_monthly(q.draft_id) else public.commercial_test_review_my_price(q.draft_id,q.days) end;
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or (current_price->>'daily_minor')::int is distinct from q.flex_daily_minor
 or (current_price->>'discount_bps')::int is distinct from q.exception_discount_bps
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='exceptional' then
   if (current_price->>'exception_offer_id')::uuid is distinct from q.offer_id then raise exception 'commercial_offer_changed';end if;
 elsif q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
      and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at,flex_daily_minor,exception_discount_bps)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case when q.price_reason='monthly' then 'commercial_test_monthly' when q.price_reason='flex' then 'commercial_test_flex' when q.days=90 then 'commercial_test_90d' when q.days=365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at,q.flex_daily_minor,q.exception_discount_bps) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;
create or replace function public.commercial_test_my_checkout_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled)
   and exists(select 1 from private.site_test_payment_lane_settings where singleton and enabled)
   and coalesce(private.site_preview_publishing_release_ready(),false)
   and coalesce(private.site_studio_schema_installation_ready(),false) into enabled_now;
 r:=public.commercial_test_my_reservation();
 if r is not null then
   select * into strict q from private.commercial_test_quotes x where x.id=(r->>'quote_id')::uuid and x.account_id=actor;
   if not exists(select 1 from public.site_projects p where p.id=q.project_id and p.owner_user_id=actor) then
     raise exception 'commercial_reservation_site_unavailable' using errcode='42501';
   end if;
   r:=r||jsonb_build_object('project_id',q.project_id,'draft_id',q.draft_id,'currency','INR',
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason,'flex_daily_minor',q.flex_daily_minor,'exception_discount_bps',q.exception_discount_bps);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'flex_enabled',enabled_now and exists(select 1 from private.commercial_test_flex_release where singleton and enabled),'exception_enabled',enabled_now and exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled),'monthly_enabled',enabled_now and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled),'reservation',r);
end $$;

-- SOURCE: supabase/proposals/commercial-test-scheduled-template-offers.sql blob 816e4318a980eaff896f886c161bfc5f3f01d57c
-- TESTING001 proposal only; install after monthly checkout and unified catalogue.
-- First eligible purchase campaigns for any registered fixed-term catalogue entry.
-- Independent private offers are not stacked. Ordinary Rs500 floor retained.
-- Existing submitted orders retain their immutable price. Unsubmitted stale quotes
-- must be reviewed again; expiring campaign quotes are capped to the deadline.
create table private.commercial_test_template_campaigns(
 id uuid primary key default gen_random_uuid(), package_id text not null, days integer not null check(days in (90,365)),
 revision integer not null, title text not null check(length(title) between 3 and 80),
 offer_minor integer not null check(offer_minor between 50000 and 10000000),
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 created_by uuid not null, created_at timestamptz not null default clock_timestamp(),
 reason text not null check(length(reason) between 8 and 500),
 foreign key(package_id,days,revision) references private.commercial_price_revisions(package_id,days,revision)
);
create table private.commercial_test_template_campaign_revocations(
 campaign_id uuid primary key references private.commercial_test_template_campaigns(id),
 revoked_by uuid not null, revoked_at timestamptz not null default clock_timestamp(),
 reason text not null check(length(reason) between 8 and 500)
);
alter table private.commercial_test_template_campaigns enable row level security;
alter table private.commercial_test_template_campaign_revocations enable row level security;
revoke all on private.commercial_test_template_campaigns,private.commercial_test_template_campaign_revocations from public,anon,authenticated,service_role;
create trigger campaign_immutable before update or delete on private.commercial_test_template_campaigns for each row execute function private.commercial_test_immutable_evidence();
create trigger campaign_revocation_immutable before update or delete on private.commercial_test_template_campaign_revocations for each row execute function private.commercial_test_immutable_evidence();
create index campaign_lookup on private.commercial_test_template_campaigns(package_id,days,revision,starts_at,ends_at);
create function private.commercial_test_active_campaign(p_package text,p_days integer,p_revision integer)
returns setof private.commercial_test_template_campaigns language sql volatile security definer set search_path='' as $$
 select c.* from private.commercial_test_template_campaigns c
 where c.package_id=p_package and c.days=p_days and c.revision=p_revision
 and c.starts_at<=clock_timestamp() and c.ends_at>clock_timestamp()
 and not exists(select 1 from private.commercial_test_template_campaign_revocations r where r.campaign_id=c.id)
 order by c.starts_at desc,c.id limit 1
$$;
revoke all on function private.commercial_test_active_campaign(text,integer,integer) from public,anon,authenticated,service_role;
create function public.commercial_test_schedule_template_offer(p_package text,p_days integer,p_revision integer,p_title text,p_offer_minor integer,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); p private.commercial_price_revisions%rowtype; start_at timestamptz:=coalesce(p_starts_at,clock_timestamp()); result uuid;
begin
 if actor is null then raise insufficient_privilege;end if;
 if p_days is null or p_days not in(90,365) or p_revision is null or p_offer_minor is null or p_offer_minor<50000 or p_ends_at is null or not isfinite(start_at) or not isfinite(p_ends_at) or p_ends_at<=greatest(start_at,clock_timestamp()) or start_at<clock_timestamp()-interval '5 minutes' or length(btrim(coalesce(p_title,''))) not between 3 and 80 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'invalid_template_campaign';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||p_package||':'||p_days::text,0));
 select * into strict p from private.commercial_price_revisions where package_id=p_package and days=p_days order by revision desc limit 1;
 if p.revision<>p_revision or p_offer_minor>p.standard_minor then raise exception 'campaign_price_or_revision_changed';end if;
 if exists(select 1 from private.commercial_test_template_campaigns c where c.package_id=p_package and c.days=p_days and c.revision=p_revision and c.starts_at<p_ends_at and c.ends_at>start_at and not exists(select 1 from private.commercial_test_template_campaign_revocations r where r.campaign_id=c.id)) then raise exception 'campaign_overlaps_existing';end if;
 insert into private.commercial_test_template_campaigns(package_id,days,revision,title,offer_minor,starts_at,ends_at,created_by,reason)
 values(p_package,p_days,p_revision,btrim(p_title),p_offer_minor,start_at,p_ends_at,actor,btrim(p_reason)) returning id into result;
 return result;
end $$;
create function public.commercial_test_stop_template_offer(p_campaign uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); c private.commercial_test_template_campaigns%rowtype;
begin
 if actor is null then raise insufficient_privilege;end if;
 if length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'invalid_campaign_reason';end if;
 select * into strict c from private.commercial_test_template_campaigns where id=p_campaign;
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||c.package_id||':'||c.days::text,0));
 insert into private.commercial_test_template_campaign_revocations(campaign_id,revoked_by,reason) values(c.id,actor,btrim(p_reason)) on conflict(campaign_id) do nothing;
 return true;
end $$;
create function public.commercial_test_list_template_offers()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return jsonb_build_object('catalogue',coalesce((select jsonb_agg(to_jsonb(p) order by p.package_id,p.days) from (select distinct on(package_id,days) package_id,days,revision,standard_minor,first_minor from private.commercial_price_revisions where days in(90,365) order by package_id,days,revision desc) p),'[]'::jsonb),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select c.id,c.package_id,c.days,c.revision,c.title,c.offer_minor,c.starts_at,c.ends_at,c.created_at,case when r.campaign_id is not null then 'revoked' when c.ends_at<=clock_timestamp() then 'expired' when c.revision<>(select max(p.revision) from private.commercial_price_revisions p where p.package_id=c.package_id and p.days=c.days) then 'superseded' when c.starts_at>clock_timestamp() then 'scheduled' else 'active' end as status from private.commercial_test_template_campaigns c left join private.commercial_test_template_campaign_revocations r on r.campaign_id=c.id order by c.created_at desc limit 100)x),'[]'::jsonb));
end $$;
revoke all on function public.commercial_test_schedule_template_offer(text,integer,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_template_offer(uuid,text),public.commercial_test_list_template_offers() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_schedule_template_offer(text,integer,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_template_offer(uuid,text),public.commercial_test_list_template_offers() to authenticated;
create or replace function private.commercial_test_account_catalogue_review(p_package text,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text:=p_package; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; exceptional private.commercial_test_exception_offers%rowtype; campaign private.commercial_test_template_campaigns%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if p_days is null or p_days not in (90,365) then raise exception 'fixed_review_term_invalid';end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 select * into campaign from private.commercial_test_active_campaign(package,p_days,price.revision);
 due:=case when first_purchase then coalesce(campaign.offer_minor,price.first_minor) else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 if exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled) then
 select e.* into exceptional from private.commercial_test_exception_offers e where e.customer_id=auth.uid() and e.package_id=package and e.days=p_days and e.revision=price.revision and e.standard_minor=price.standard_minor and e.created_at<=statement_timestamp() and (e.expires_at is null or e.expires_at>statement_timestamp()) and e.final_minor<due
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id)
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=e.id and h.state in ('held','redeemed')) order by e.final_minor,e.created_at desc,e.id limit 1;
 if found then return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,'due_minor',exceptional.final_minor,'renewal_minor',price.standard_minor,'price_reason','exceptional','exception_offer_id',exceptional.id,'discount_bps',exceptional.discount_bps,'effective_first_minor',coalesce(campaign.offer_minor,price.first_minor),'campaign',case when campaign.id is not null then jsonb_build_object('title',campaign.title,'ends_at',campaign.ends_at) end); end if;
 end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason,'campaign_ends_at',case when reason='introductory' then campaign.ends_at end,'effective_first_minor',coalesce(campaign.offer_minor,price.first_minor),'campaign',case when campaign.id is not null then jsonb_build_object('title',campaign.title,'ends_at',campaign.ends_at) end);
end $$;
revoke all on function private.commercial_test_account_catalogue_review(text,integer) from public,anon,authenticated,service_role;
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'review_only',true,'payment_enabled',false)
 into monthly from private.commercial_test_monthly_catalogue m where m.package_id=p_package order by m.revision desc limit 1;
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'max_days',30,'review_only',true,
 'payment_enabled',false) into flex from private.commercial_test_flex_prices f where f.package_id=p_package order by f.revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;
CREATE OR REPLACE FUNCTION public.commercial_test_prepare_quote(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,coalesce(o.id,e.id) as offer_id,least(coalesce(o.expires_at,e.expires_at),(q.value->>'campaign_ends_at')::timestamptz) as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
     and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
   order by f.created_at desc,f.id limit 1
 ) o on true
 left join private.commercial_test_exception_offers e on e.id=(q.value->>'exception_offer_id')::uuid and e.customer_id=actor
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason' in ('personal','exceptional') and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and (terms.offer_expiry is null or expires_at<=terms.offer_expiry)
   and offer_id is not distinct from terms.offer_id
   and flex_daily_minor is not distinct from (terms.price->>'daily_minor')::int
   and exception_discount_bps is not distinct from (terms.price->>'discount_bps')::int
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at,flex_daily_minor,exception_discount_bps)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry),(terms.price->>'daily_minor')::int,(terms.price->>'discount_bps')::int)
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at,'flex_daily_minor',saved.flex_daily_minor,'exception_discount_bps',saved.exception_discount_bps);
end $function$;

-- SOURCE: supabase/proposals/commercial-test-access-publishing.sql blob 87d2c03c108842a15ef61582caa4999429e26f49
-- Testing001-only complimentary publication integration. Install after all commercial proposals.
-- Existing grants remain valid if the new-activation release switch is closed.
-- BEGIN INSTALLED DEFINITION GUARD
do $$ begin
 if md5(pg_get_functiondef('private.claim_site_account_trial(uuid)'::regprocedure)) is distinct from 'c3b2c6b74e5903a8daeb95bd7ecbfdc8' then raise exception 'access_baseline_changed_claim_site_account_trial';end if;
 if md5(pg_get_functiondef('private.create_site_billing_trial_on_first_publication()'::regprocedure)) is distinct from 'cf0ff5afb039eb35f8be1697c0caee7a' then raise exception 'access_baseline_changed_create_site_billing_trial_on_first_publication';end if;
 if md5(pg_get_functiondef('private.publish_site_version_internal(uuid,bigint)'::regprocedure)) is distinct from '1917832cc93632f504ac2944693c3aac' then raise exception 'access_baseline_changed_publish_site_version_internal';end if;
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure)) is distinct from '388008137ecdbd3dda861d4ca559d6e4' then raise exception 'access_baseline_changed_site_project_has_preview_entitlement';end if;
 if md5(pg_get_functiondef('private.test_checkout_state(uuid,uuid,timestamptz)'::regprocedure)) is distinct from '876ad22d26222a1cab5d3eab7eb826b4' then raise exception 'access_baseline_changed_test_checkout_state';end if;
 if md5(pg_get_functiondef('public.expire_site_publication_entitlements(timestamptz,integer)'::regprocedure)) is distinct from '2c8525a1b59dad7a45066fdc06f65cff' then raise exception 'access_baseline_changed_expire_site_publication_entitlements';end if;
 if md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure)) is distinct from 'e139f804542947fd0fb1e6545b504cd2' then raise exception 'access_baseline_changed_site_project_has_public_entitlement';end if;
end $$;
-- END INSTALLED DEFINITION GUARD
create table private.commercial_test_access_publish_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_access_publish_release values(true,false);
alter table private.commercial_test_access_publish_release enable row level security;
revoke all on private.commercial_test_access_publish_release from public,anon,authenticated,service_role;
create function private.commercial_test_require_access_release()
returns void language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise exception 'access_publication_not_released' using errcode='55000';end if;
 perform 1 from private.commercial_test_access_publish_release where singleton and enabled for share;
 if not found then raise exception 'access_publication_not_released' using errcode='55000';end if;
end $$;
revoke all on function private.commercial_test_require_access_release() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_has_access_pass(p_account uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.commercial_test_access_claims c
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects s on s.id=c.project_id and s.owner_user_id=c.account_id
 join auth.users u on u.id=c.account_id
 where c.account_id=p_account and c.project_id=p_project and c.package_id=p_package
 and (u.banned_until is null or u.banned_until<=p_at) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=c.account_id)
 and t.starts_at<=p_at and t.expires_at>p_at
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id and r.revoked_at<=p_at))
$$;
-- Protect regular and Flex/exception order terms even if another route calls the conversion.
create function private.commercial_test_guard_access_bound_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.account_id and (b.project_id,b.package_id) is distinct from (new.project_id,new.package_id)) then raise exception 'access_account_already_bound';end if;
 return new;
end $$;
create trigger commercial_test_guard_access_bound_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_access_bound_terms();
revoke all on function private.commercial_test_guard_access_bound_terms() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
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
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  -- Preserve the existing publishing release gate while moving the owner
  -- barrier ahead of every claim lookup/return path.
  if not coalesce((select private.site_preview_publishing_release_ready()), false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode = '42501';
  end if;

  -- This helper takes the per-owner advisory transaction lock before checking
  -- deletion/suspension state. Keep it before BOTH existing and new claim paths.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  select p.owner_user_id into v_project_owner
    from public.site_projects p
   where p.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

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

  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner) then
    raise exception 'account_trial_unavailable_after_access_pass' using errcode='55000';
  end if;
  if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
  or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid')) then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  -- Any existing billing row OR any other published project means this
  -- account has history that requires explicit reconciliation.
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
  if v_claim.claimed_project_id is distinct from p_project_id then
    raise exception 'account_trial_already_claimed_for_another_site'
      using errcode = '55000';
  end if;

  return query select v_claim.claimed_project_id, v_claim.claimed_at,
                      v_claim.trial_ends_at, (v_inserted = 1);
end;
$function$;
CREATE OR REPLACE FUNCTION private.create_site_billing_trial_on_first_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_claim record;
  v_pass uuid;
  v_package text;
  v_existing_status text;
  v_existing_first_published_at timestamptz;
  v_existing_trial_ends_at timestamptz;
  v_existing_period_start timestamptz;
  v_existing_period_end timestamptz;
  v_existing_grace_ends_at timestamptz;
  v_existing_last_payment_at timestamptz;
  v_existing_subscription_id text;
  v_existing_order_id text;
  v_existing_payment_id text;
  v_existing_owner uuid;
  v_result_owner uuid;
  v_result_status text;
  v_result_first_published_at timestamptz;
  v_result_trial_ends_at timestamptz;
  v_result_period_start timestamptz;
  v_result_period_end timestamptz;
  v_result_grace_ends_at timestamptz;
  v_result_last_payment_at timestamptz;
  v_result_subscription_id text;
  v_result_order_id text;
  v_result_payment_id text;
  v_is_service_role boolean := coalesce(auth.jwt()->>'role', '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if (not v_is_service_role and new.owner_user_id is distinct from auth.uid())
       or not exists (
         select 1 from public.site_projects project
          where project.id = new.project_id
            and project.owner_user_id = new.owner_user_id
       ) or not exists (
         select 1 from public.site_versions version
          where version.id = new.version_id
            and version.project_id = new.project_id
            and version.owner_user_id = new.owner_user_id
       ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE'
        and (
          new.project_id is distinct from old.project_id
          or new.owner_user_id is distinct from old.owner_user_id
        ) then
    raise exception 'site_publication_identity_immutable'
      using errcode = '23514';
  elsif new.is_published is true then
    if not exists (
      select 1 from public.site_projects project
       where project.id = new.project_id
         and project.owner_user_id = new.owner_user_id
    ) or not exists (
      select 1 from public.site_versions version
       where version.id = new.version_id
         and version.project_id = new.project_id
         and version.owner_user_id = new.owner_user_id
    ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
    if not v_is_service_role and new.owner_user_id is distinct from auth.uid() then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  end if;

  if new.is_published is true then
    -- Trusted payment finalizers keep their existing paid proof path.
    if not v_is_service_role and new.owner_user_id=auth.uid() then
      select v.package_id into strict v_package from public.site_versions v where v.id=new.version_id and v.project_id=new.project_id and v.owner_user_id=new.owner_user_id;
      if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.owner_user_id and (b.project_id,b.package_id) is distinct from (new.project_id,v_package)) then
        raise exception 'access_account_already_bound' using errcode='55000';
      end if;
      if private.commercial_test_has_access_pass(new.owner_user_id,new.project_id,v_package,clock_timestamp()) then return new;end if;
      if exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
        select c.pass_id into v_pass from private.commercial_test_access_claims c
        where c.account_id=new.owner_user_id and c.project_id=new.project_id and c.package_id=v_package
        and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
        and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
        order by c.claimed_at desc,c.pass_id limit 1;
        if v_pass is not null then
          perform private.commercial_test_require_access_release();
          perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,null);
          if not exists(select 1 from public.site_versions v join public.site_drafts d on d.project_id=v.project_id and d.owner_user_id=v.owner_user_id
            where v.id=new.version_id and (v.package_id,v.package_version,v.schema_version,v.document)=(d.package_id,d.package_version,d.schema_version,d.document)
            and private.site_legal_action_allowed(d.owner_user_id,d.project_id,d.id,d.revision))
          then raise exception 'access_publication_not_verified';end if;
          perform private.commercial_test_activate_access_pass(v_pass,new.version_id);
          return new;
        end if;
      end if;
    end if;
    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id,
           b.razorpay_order_id, b.razorpay_payment_id
      into v_existing_owner, v_existing_status, v_existing_first_published_at,
           v_existing_trial_ends_at, v_existing_period_start, v_existing_period_end,
           v_existing_grace_ends_at, v_existing_last_payment_at, v_existing_subscription_id,
           v_existing_order_id, v_existing_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if found then
      if v_existing_owner is distinct from new.owner_user_id then
        raise exception 'site_operation_not_authorized' using errcode = '42501';
      end if;
      if tg_op = 'UPDATE' and v_existing_status = 'trialing' then
        select c.claimed_project_id, c.claimed_at, c.trial_ends_at
          into v_claim
          from private.site_account_trial_claims c
         where c.owner_user_id = new.owner_user_id
         for update;
        if found
           and v_claim.claimed_project_id = new.project_id
           and v_claim.claimed_at = v_existing_first_published_at
           and v_claim.trial_ends_at = v_existing_trial_ends_at
           and v_claim.trial_ends_at = v_claim.claimed_at + interval '24 hours'
           and v_claim.trial_ends_at > statement_timestamp() then
          return new;
        end if;
        raise exception 'account_trial_reconciliation_required'
          using errcode = '55000';
      end if;

      if (
        v_existing_status = 'active'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_period_end > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) or (
        v_existing_status = 'grace'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_grace_ends_at is not null
        and v_existing_grace_ends_at > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) then
        return new;
      end if;
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    if tg_op = 'UPDATE' and old.is_published is true then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    -- A trusted Test Mode payment finalizer publishes only after a captured
    -- payment is independently verified and durably recorded. Its service-role
    -- JWT has no auth.uid(); skip the interactive free-trial claim only when
    -- an exact owner/project/plan payment-evidence row is already present.
    if v_is_service_role and exists (
      select 1
        from private.site_test_payment_orders paid_order
        join private.site_test_payment_webhook_events payment_event
          on payment_event.order_id = paid_order.id
       where paid_order.project_id = new.project_id
         and paid_order.owner_user_id = new.owner_user_id
         and paid_order.status = 'created'
         and paid_order.verification_status = 'pending'
         and paid_order.provider_order_id is not null
         and paid_order.currency = 'INR'
         and (
           (paid_order.plan_id = 'publish_1_month' and paid_order.amount_minor = 30000 and paid_order.duration_days = 30)
           or (paid_order.plan_id = 'publish_3_months' and paid_order.amount_minor = 70000 and paid_order.duration_days = 90)
           or (paid_order.plan_id = 'publish_6_months' and paid_order.amount_minor = 120000 and paid_order.duration_days = 180)
         )
         and payment_event.provider_payment_id is not null
         and payment_event.processing_status = 'received'
         and payment_event.verification_source in ('webhook', 'checkout_api', 'reconciliation_api')
    ) then
      return new;
    end if;

    select c.claimed_project_id, c.claimed_at, c.trial_ends_at
      into v_claim
      from private.claim_site_account_trial(new.project_id) c;

    if not found
       or v_claim.claimed_project_id is distinct from new.project_id
       or v_claim.claimed_at is null
       or v_claim.trial_ends_at is null then
      raise exception 'account_trial_claim_unavailable' using errcode = '55000';
    end if;
    if v_claim.trial_ends_at <= statement_timestamp() then
      raise exception 'publishing_entitlement_expired' using errcode = '55000';
    end if;

    insert into public.site_billing_accounts (
      project_id, owner_user_id, billing_status, first_published_at, trial_ends_at
    ) values (
      new.project_id, new.owner_user_id, 'trialing', v_claim.claimed_at, v_claim.trial_ends_at
    )
    on conflict (project_id) do nothing;

    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id, b.razorpay_order_id,
           b.razorpay_payment_id
      into v_result_owner, v_result_status, v_result_first_published_at,
           v_result_trial_ends_at, v_result_period_start, v_result_period_end,
           v_result_grace_ends_at, v_result_last_payment_at, v_result_subscription_id,
           v_result_order_id, v_result_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if not found
       or v_result_owner is distinct from new.owner_user_id then
      raise exception 'site_billing_entitlement_unavailable'
        using errcode = '55000';
    end if;

    if not coalesce((
      (
        v_result_status = 'trialing'
        and v_result_first_published_at = v_claim.claimed_at
        and v_result_trial_ends_at = v_claim.trial_ends_at
        and v_result_trial_ends_at = v_result_first_published_at + interval '24 hours'
        and v_result_trial_ends_at > statement_timestamp()
      )
      or (
        v_result_status = 'active'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_period_end > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
      or (
        v_result_status = 'grace'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_grace_ends_at is not null
        and v_result_grace_ends_at > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
    ), false) then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;
  end if;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner and (b.project_id,b.package_id) is distinct from (v_draft.project_id,v_draft.package_id)) then
    raise exception 'access_account_already_bound' using errcode='55000';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  if not private.site_legal_action_allowed(v_owner,v_project_id,p_site_draft_id,p_expected_revision) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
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
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and p.status='published') then return false;end if;
 -- A pass-associated project must never inherit the unenforced legacy public bypass.
 if exists(select 1 from private.commercial_test_access_bindings b where b.project_id=p_project_id) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
CREATE OR REPLACE FUNCTION public.expire_site_publication_entitlements(p_now timestamp with time zone DEFAULT statement_timestamp(), p_limit integer DEFAULT 500)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
       and not exists(select 1 from public.site_publications s join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id where s.project_id=billing.project_id and s.owner_user_id=billing.owner_user_id
         and private.commercial_test_has_access_pass(billing.owner_user_id,billing.project_id,v.package_id,clock_timestamp()))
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

    -- Do not pause publication during independently granted active coverage.
    if v_has_publication and exists(select 1 from public.site_versions v where v.id=v_publication.version_id and v.project_id=v_candidate.project_id and v.owner_user_id=v_candidate.owner_user_id
      and private.commercial_test_has_access_pass(v_candidate.owner_user_id,v_candidate.project_id,v.package_id,clock_timestamp())) then continue;end if;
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

  if v_paused<p_limit then v_paused:=v_paused+private.commercial_test_expire_access_publications_internal(p_limit-v_paused);end if;
  return v_paused;
end;
$function$;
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
 if exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner and x.project_id=p_project_id) then
   return query select 'active'::text,'complimentary'::text,min(t.starts_at),(select max(z.expires_at) from private.commercial_test_access_periods z where z.pass_id=c.pass_id)
    from private.commercial_test_access_claims c join private.commercial_test_access_periods t on t.pass_id=c.pass_id
    where c.account_id=v_owner and c.project_id=p_project_id and t.starts_at<=v_now and t.expires_at>v_now
    and private.commercial_test_has_access_pass(v_owner,p_project_id,c.package_id,v_now) group by c.pass_id having count(*)>0;
   if found then return;end if;
   if exists(select 1 from private.commercial_test_access_claims c where c.account_id=v_owner and c.project_id=p_project_id
     and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
     and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id))
    and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
     return query select 'eligible'::text,'complimentary'::text,null::timestamptz,null::timestamptz;return;
   end if;
 end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner) and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;

-- Invitation discovery exposes only the intended account's pass, not recipient email or owner notes.
create function public.commercial_test_my_access_pass(p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); email text; d record; p record; release_enabled boolean;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published');
 if not found then raise exception 'access_site_not_eligible' using errcode='42501';end if;
 select exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) and coalesce(private.site_preview_publishing_release_ready(),false) and coalesce(private.site_studio_schema_installation_ready(),false) into release_enabled;
 select c.pass_id,c.claimed_at,a.duration_hours,a.claim_by,
 (select min(t.starts_at) from private.commercial_test_access_periods t where t.pass_id=c.pass_id and t.starts_at<=statement_timestamp() and t.expires_at>statement_timestamp()) as starts_at,
 (select max(t.expires_at) from private.commercial_test_access_periods t where t.pass_id=c.pass_id) as expires_at,
 exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id) as revoked
 into p from private.commercial_test_access_claims c join private.commercial_test_access_passes a on a.id=c.pass_id
 where c.account_id=actor and c.project_id=d.project_id and c.package_id=d.package_id
 order by c.claimed_at desc,c.pass_id limit 1;
 if found and not p.revoked and (p.expires_at is null or p.expires_at>statement_timestamp()) then
 return jsonb_build_object('enabled',release_enabled,'project_id',d.project_id,'draft_id',p_draft,'pass_id',p.pass_id,'duration_hours',p.duration_hours,'status',case when p.expires_at is null then 'claimed' else 'active' end,'starts_at',p.starts_at,'expires_at',p.expires_at);
 end if;
 if release_enabled and not exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then
 select lower(btrim(u.email)) into email from auth.users u where u.id=actor and u.email_confirmed_at is not null;
 select a.id as pass_id,a.duration_hours,a.claim_by into p from private.commercial_test_access_passes a where a.recipient_email=email and (a.allowed_package is null or a.allowed_package=d.package_id)
 and (a.claim_by is null or a.claim_by>statement_timestamp())
 and not exists(select 1 from private.commercial_test_access_claims c where c.pass_id=a.id)
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=a.id)
 order by a.created_at desc,a.id limit 1;
 if found then return jsonb_build_object('enabled',release_enabled,'project_id',d.project_id,'draft_id',p_draft,'pass_id',p.pass_id,'duration_hours',p.duration_hours,'status','invited','claim_by',p.claim_by,'starts_at',null,'expires_at',null);end if;
 end if;
 return jsonb_build_object('enabled',release_enabled,'project_id',d.project_id,'draft_id',p_draft,'status','none');
end $$;
revoke all on function public.commercial_test_my_access_pass(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_access_pass(uuid) to authenticated;

create function public.commercial_test_claim_my_access_pass(p_pass uuid,p_draft uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform private.commercial_test_require_access_release();
 select x.project_id,x.package_id,x.package_version,x.schema_version into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found then raise exception 'access_site_not_eligible';end if;
 if exists(select 1 from public.site_publications p join public.site_versions v on v.id=p.version_id where p.project_id=d.project_id and (v.package_id,v.package_version,v.schema_version) is distinct from (d.package_id,d.package_version,d.schema_version)) then raise exception 'access_site_not_eligible';end if;
 return private.commercial_test_claim_access_pass(p_pass,p_draft);
end $$;
revoke all on function public.commercial_test_claim_my_access_pass(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_claim_my_access_pass(uuid,uuid) to authenticated;

-- Expired/revoked pass-only publications have no ordinary billing row. Public
-- reads deny access immediately; this bounded service job only reconciles flags.
create function private.commercial_test_expire_access_publications_internal(p_limit integer)
returns integer language plpgsql security definer set search_path='' as $$
declare c record; n integer:=0;
begin
 if p_limit is null or p_limit not between 1 and 2000 then raise exception 'invalid_expiry_batch';end if;
 for c in select b.account_id,b.project_id from private.commercial_test_access_bindings b join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.account_id
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 where p.status='published' and not exists(select 1 from public.site_billing_accounts x where x.project_id=p.id)
 and not private.commercial_test_has_access_pass(b.account_id,b.project_id,b.package_id,clock_timestamp())
 order by b.account_id,b.project_id limit p_limit
 loop
 perform pg_advisory_xact_lock(hashtextextended(c.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||c.project_id::text,0));
 if not exists(select 1 from auth.users u where u.id=c.account_id) or exists(select 1 from private.account_deletion_jobs j where j.user_id=c.account_id) then continue;end if;
 if exists(select 1 from public.site_billing_accounts x where x.project_id=c.project_id) or exists(select 1 from private.commercial_test_access_bindings b where b.account_id=c.account_id and b.project_id=c.project_id and private.commercial_test_has_access_pass(b.account_id,b.project_id,b.package_id,clock_timestamp())) then continue;end if;
 update public.site_publications s set is_published=false,updated_at=clock_timestamp() where s.project_id=c.project_id and s.owner_user_id=c.account_id and s.is_published;
 if found then update public.site_projects p set status='draft',updated_at=clock_timestamp() where p.id=c.project_id and p.owner_user_id=c.account_id and p.status='published';n:=n+1;end if;
 end loop;
 return n;
end $$;
revoke all on function private.commercial_test_expire_access_publications_internal(integer) from public,anon,authenticated,service_role;
create function public.commercial_test_expire_access_publications(p_limit integer default 100)
returns integer language plpgsql security definer set search_path='' as $$
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 500 then raise exception 'invalid_expiry_batch';end if;
 return private.commercial_test_expire_access_publications_internal(p_limit);
end $$;
revoke all on function public.commercial_test_expire_access_publications(integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_expire_access_publications(integer) to service_role;

CREATE OR REPLACE FUNCTION private.test_checkout_state(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare b public.site_billing_accounts%rowtype; p public.site_projects%rowtype;
begin
 select * into p from public.site_projects s where s.id=p_project and s.owner_user_id=p_owner;
 if not found or p.status not in ('draft','published') then return 'review'; end if;
 if not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.project_id=p_project and d.owner_user_id=p_owner and r.is_active) then return 'review'; end if;
 if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project and o.status in ('pending','requesting','provider_unknown','created','paid')) then return 'review'; end if;
 select * into b from public.site_billing_accounts s where s.project_id=p_project and s.owner_user_id=p_owner;
 if not found then
 if p.status='draft' and not exists(select 1 from public.site_publications s where s.project_id=p_project)
 and not exists(select 1 from public.site_billing_accounts s where s.project_id=p_project)
 and not exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project and o.status='paid') then return 'new'; end if;
 -- A published or paused complimentary-only site is not an orphaned billing record.
 if exists(select 1 from private.commercial_test_access_bindings bnd join private.commercial_test_access_claims c on c.account_id=bnd.account_id and c.project_id=bnd.project_id and c.package_id=bnd.package_id
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id and t.kind='activation'
 join public.site_publications s on s.project_id=c.project_id and s.owner_user_id=c.account_id
 join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id and v.package_id=c.package_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 where c.account_id=p_owner and c.project_id=p_project and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published)))
 and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner) then return 'complimentary';end if;
 return 'review'; end if;
 if not exists(select 1 from public.site_publications s join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id
 where s.project_id=p_project and s.owner_user_id=p_owner and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published))) then return 'review'; end if;
 if private.test_billing_has_trial_proof(p_project,p_owner,p_at) then return 'trial'; end if;
 if private.test_billing_has_verified_capture(p_project,p_owner,p_at) then
 if b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>p_at then return 'active'; end if;
 if b.billing_status in ('active','paused','cancelled','completed') and b.billing_period_end<=p_at then return 'renewal'; end if;
 end if;
 return 'review';
end;
$function$
;
create or replace function private.commercial_test_checkout_state_allowed(p_project uuid,p_owner uuid,p_at timestamptz,p_commercial boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare state text;
begin
 state:=private.test_checkout_state(p_project,p_owner,p_at);
 if not p_commercial then return state in ('new','trial','renewal'); end if;
 if state in ('new','trial','complimentary') then return true; end if;
 if state in ('active','renewal') then
   return exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner);
 end if;
 return false;
end $$;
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
 elsif v_state='complimentary' then
 -- No fabricated trial or legacy billing row. Paid time begins at verified capture.
 -- Keep the same published version and retain independently granted free coverage.
 if not v_commercial or b.project_id is not null or pub.version_id is null then raise exception 'access_paid_conversion_conflict';end if;
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
 values(o.id,o.provider_order_id,p_provider_payment_id,pub.version_id,o.duration_days,v_start,v_end,v_at,v_coverage_start,null,null);
 insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
 values(v_project,v_owner,'active',null,null,o.amount_minor,'INR',v_pricing,o.plan_id,o.provider_order_id,p_provider_payment_id,v_start,v_end,v_at);
 update public.site_publications x set is_published=true,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner and x.version_id=pub.version_id;
 if not found then raise exception 'access_paid_publication_restore_conflict';end if;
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

-- SOURCE: supabase/proposals/commercial-test-growth-owner.sql blob 195470e7d1bd9b300fafe53fff30094bff505848
-- Growth Studio owner control surface, Testing001 only, installed LAST.
-- Default closed: no owner commands available until actual publishing, checkout and
-- exceptional pricing integration have passed end-to-end acceptance.
create table private.commercial_test_growth_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_growth_release values(true,false);
alter table private.commercial_test_growth_release enable row level security;
revoke all on private.commercial_test_growth_release from public,anon,authenticated,service_role;

create function private.commercial_test_require_growth_write()
returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 perform 1 from private.commercial_test_growth_release where singleton and enabled for share;
 if not found then raise exception 'growth_studio_not_released' using errcode='55000';end if;
end $$;
revoke all on function private.commercial_test_require_growth_write() from public,anon,authenticated,service_role;

create function public.commercial_test_growth_overview(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path='' as $$
declare at_time timestamptz:=clock_timestamp(); n int:=least(greatest(coalesce(p_limit,50),1),100);
begin
 perform private.commercial_test_require_exception_owner();
 return jsonb_build_object(
 'enabled',exists(select 1 from private.commercial_test_growth_release where singleton and enabled),
 'catalog',(select coalesce(jsonb_agg(to_jsonb(x) order by x.package_id,x.days),'[]'::jsonb) from
 (select distinct on(package_id,days) package_id,days,revision,standard_minor from private.commercial_price_revisions order by package_id,days,revision desc) x),
 'passes',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) from (
  select p.id,p.recipient_email,p.allowed_package,p.duration_hours,p.claim_by,p.reason,p.created_at,c.project_id,c.package_id,c.claimed_at,
   z.ends_at,r.revoked_at,case when r.pass_id is not null then 'revoked' when c.pass_id is null and p.claim_by<=at_time then 'claim_expired'
    when c.pass_id is null then 'invited' when z.ends_at is null then 'claimed' when z.ends_at<=at_time then 'expired' else 'active' end status
  from private.commercial_test_access_passes p left join private.commercial_test_access_claims c on c.pass_id=p.id
  left join private.commercial_test_access_revocations r on r.pass_id=p.id
  left join lateral(select max(t.expires_at) ends_at from private.commercial_test_access_periods t where t.pass_id=p.id) z on true
  order by p.created_at desc,p.id limit n) x),
 'offers',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) from (
  select o.id,u.email as recipient_email,o.package_id,o.days,o.revision,o.standard_minor,o.discount_bps,o.final_minor,o.reason,o.created_at,o.expires_at,r.revoked_at,
   case when r.exception_id is not null then 'revoked' when o.expires_at<=at_time then 'expired' else 'configured' end status
  from private.commercial_test_exception_offers o left join auth.users u on u.id=o.customer_id
  left join private.commercial_test_exception_revocations r on r.kind='offer' and r.exception_id=o.id
  order by o.created_at desc,o.id limit n) x),
 'rates',(select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at desc,x.id),'[]'::jsonb) from (
  select e.id,u.email as recipient_email,e.rate_bps,e.reason,e.starts_at,e.ends_at,r.revoked_at,
   case when r.exception_id is not null then 'revoked' when e.ends_at<=at_time then 'expired' else 'configured' end status
  from private.commercial_test_exception_rates e left join private.bmw_affiliates a on a.id=e.affiliate_id left join auth.users u on u.id=a.owner_user_id
  left join private.commercial_test_exception_revocations r on r.kind='rate' and r.exception_id=e.id
  order by e.starts_at desc,e.id limit n) x));
end $$;
revoke all on function public.commercial_test_growth_overview(integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_growth_overview(integer) to authenticated;

create function public.commercial_test_growth_issue_pass(p_email text,p_package text,p_hours int,p_claim_by timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_growth_write();
 return private.commercial_test_issue_access_pass(p_email,p_package,p_hours,p_claim_by,p_reason);
end $$;
create function public.commercial_test_growth_offer(p_email text,p_package text,p_days int,p_revision int,p_discount_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare customer uuid;
begin
 perform private.commercial_test_require_growth_write();
 select id into strict customer from auth.users where lower(btrim(email))=lower(btrim(p_email)) and email_confirmed_at is not null;
 return private.commercial_test_create_exception_offer(customer,p_package,p_days,p_revision,p_discount_bps,p_expiry,p_reason);
end $$;
create function public.commercial_test_growth_rate(p_email text,p_rate_bps int,p_expiry timestamptz,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare partner uuid;
begin
 perform private.commercial_test_require_growth_write();
 select a.id into strict partner from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 where lower(btrim(u.email))=lower(btrim(p_email)) and u.email_confirmed_at is not null and a.status='active';
 return private.commercial_test_create_exception_rate(partner,p_rate_bps,p_expiry,p_reason);
end $$;
create function public.commercial_test_growth_extend(p_pass uuid,p_request uuid,p_hours int,p_reason text)
returns timestamptz language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_growth_write();
 return private.commercial_test_extend_access_pass(p_pass,p_request,p_hours,p_reason);
end $$;
create function public.commercial_test_growth_revoke(p_kind text,p_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_growth_write();
 if p_kind='pass' then return private.commercial_test_revoke_access_pass(p_id,p_reason);end if;
 return private.commercial_test_revoke_exception(p_kind,p_id,p_reason);
end $$;
revoke all on function public.commercial_test_growth_issue_pass(text,text,int,timestamptz,text),public.commercial_test_growth_offer(text,text,int,int,int,timestamptz,text),public.commercial_test_growth_rate(text,int,timestamptz,text),public.commercial_test_growth_extend(uuid,uuid,int,text),public.commercial_test_growth_revoke(text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_growth_issue_pass(text,text,int,timestamptz,text),public.commercial_test_growth_offer(text,text,int,int,int,timestamptz,text),public.commercial_test_growth_rate(text,int,timestamptz,text),public.commercial_test_growth_extend(uuid,uuid,int,text),public.commercial_test_growth_revoke(text,uuid,text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-customer-plan-availability.sql blob 4ff9b1135e42c8eb624a47ae3fe1446b86c998a2
-- TESTING001 proposal, apply after scheduled offers and monthly/Flex checkout.
-- Review-only availability hints; checkout, quote, legal, account and provider
-- checks remain authoritative. Never activates a release flag.
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb; checkout_enabled boolean;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled) into checkout_enabled;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'review_only',true,'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled))
 into monthly from private.commercial_test_monthly_catalogue m where m.package_id=p_package order by m.revision desc limit 1;
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'max_days',30,'review_only',true,
 'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_flex_release where singleton and enabled)) into flex from private.commercial_test_flex_prices f where f.package_id=p_package order by f.revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'payment_enabled',checkout_enabled,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-affiliate-application.sql blob 0262872cd8ed3b7a6bfcc6f2c75f13d82fec1539
-- TESTING001 ONLY; not an approved production partner agreement.
-- Preserve existing active affiliates, financial records and owner decisions.
-- Pending accounts must supply an application before approval. Old direct
-- registration is revoked only when this reviewed proposal is installed.
create table private.bmw_test_affiliate_applications(
 affiliate_id uuid primary key references private.bmw_affiliates(id) on delete cascade,
 full_name text not null check(length(full_name) between 2 and 100),
 contact_phone text not null check(contact_phone ~ '^[+]?[0-9]{10,15}$'),
 city text not null check(length(city) between 2 and 100),
 promotion_method text not null check(promotion_method in ('social','personal','local','marketing','education','other')),
 profile_url text check(profile_url is null or (length(profile_url)<=500 and profile_url ~ '^https://[^[:space:]]+$')),
 promotion_summary text not null check(length(promotion_summary) between 20 and 1000),
 terms_version text not null check(terms_version='partner-application-test-v1'),
 submitted_at timestamptz not null default clock_timestamp()
);
alter table private.bmw_test_affiliate_applications enable row level security;
revoke all on private.bmw_test_affiliate_applications from public,anon,authenticated,service_role;

create function public.bmw_test_affiliate_apply(p_name text,p_phone text,p_city text,p_method text,p_profile text,p_summary text,p_adult boolean,p_consent boolean,p_terms_version text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); a private.bmw_affiliates%rowtype; registered uuid;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if not exists(select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null and u.email is not null) then raise exception 'affiliate_verified_email_required';end if;
 if p_adult is distinct from true or p_consent is distinct from true or p_terms_version is distinct from 'partner-application-test-v1' or
 length(btrim(coalesce(p_name,''))) not between 2 and 100 or coalesce(p_phone,'') !~ '^[+]?[0-9]{10,15}$' or
 length(btrim(coalesce(p_city,''))) not between 2 and 100 or p_method is null or p_method not in ('social','personal','local','marketing','education','other') or
 (nullif(btrim(coalesce(p_profile,'')),'') is not null and (length(btrim(p_profile))>500 or btrim(p_profile) !~ '^https://[^[:space:]]+$')) or
 length(btrim(coalesce(p_summary,''))) not between 20 and 1000 then raise exception 'affiliate_application_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate-apply:'||actor::text,0));
 -- Existing register function checks the program release and creates pending only.
 registered:=private.bmw_affiliate_register();
 select * into strict a from private.bmw_affiliates where id=registered for update;
 if a.owner_user_id is distinct from actor or a.status<>'pending' then raise exception 'affiliate_application_not_pending';end if;
 insert into private.bmw_test_affiliate_applications(affiliate_id,full_name,contact_phone,city,promotion_method,profile_url,promotion_summary,terms_version)
 values(a.id,btrim(p_name),p_phone,btrim(p_city),p_method,nullif(btrim(coalesce(p_profile,'')),''),btrim(p_summary),p_terms_version)
 on conflict(affiliate_id) do nothing;
 return a.id;
end $$;
create function public.bmw_test_affiliate_application_status()
returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.bmw_affiliates%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into a from private.bmw_affiliates where owner_user_id=auth.uid();
 return jsonb_build_object('status',a.status,'application_submitted',exists(select 1 from private.bmw_test_affiliate_applications where affiliate_id=a.id));
end $$;
create function public.bmw_test_affiliate_application_review(p_affiliate uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.bmw_affiliate_require_operator();
 return (select to_jsonb(x) from private.bmw_test_affiliate_applications x where x.affiliate_id=p_affiliate);
end $$;
create function private.bmw_test_require_affiliate_application()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='pending' and new.status='active' and not exists(select 1 from private.bmw_test_affiliate_applications where affiliate_id=new.id) then raise exception 'affiliate_application_required';end if;
 return new;
end $$;
create trigger bmw_test_require_affiliate_application before update of status on private.bmw_affiliates for each row execute function private.bmw_test_require_affiliate_application();
revoke all on function private.bmw_test_require_affiliate_application() from public,anon,authenticated,service_role;
revoke all on function public.bmw_affiliate_register(),private.bmw_affiliate_register() from public,anon,authenticated,service_role;
revoke all on function public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text),public.bmw_test_affiliate_application_status(),public.bmw_test_affiliate_application_review(uuid) from public,anon,authenticated,service_role;
grant execute on function public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text),public.bmw_test_affiliate_application_status(),public.bmw_test_affiliate_application_review(uuid) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-verified-refunds.sql blob 938ea89107ae21be8bd4325057579418f6d6d05f
-- TESTING001 proposal; apply after commercial settlement. No payment/refund
-- creation or entitlement changes. A service-only provider API adapter supplies facts.
create table private.commercial_test_verified_refunds(
 refund_id text primary key check(refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.commercial_test_order_terms(order_id),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor between 1 and 10000000),
 currency text not null check(currency='INR'),
 provider_created_at timestamptz not null,
 first_verified_at timestamptz not null default clock_timestamp(),
 check(provider_created_at<=first_verified_at)
);
alter table private.commercial_test_verified_refunds enable row level security;
revoke all on private.commercial_test_verified_refunds from public,anon,authenticated,service_role;
create trigger commercial_test_verified_refunds_immutable before update or delete on private.commercial_test_verified_refunds for each row execute function private.commercial_test_immutable_evidence();
create index commercial_test_verified_refunds_order_idx on private.commercial_test_verified_refunds(order_id);
create function public.commercial_test_record_verified_refund(p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o private.site_test_payment_orders%rowtype; prior private.commercial_test_verified_refunds%rowtype; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'refund_requires_read_committed';end if;
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_provider_order is null or p_provider_order !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_capture_amount is null or p_amount not between 1 and p_capture_amount or p_capture_amount>10000000 or p_currency is distinct from 'INR' or p_created_at is null or not isfinite(p_created_at) or p_created_at>clock_timestamp() then raise exception 'refund_evidence_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||p_refund,0));
 select o1.* into strict o from private.site_test_payment_orders o1
 join private.commercial_test_order_terms t on t.order_id=o1.id and t.payment_mode='test' and t.amount_minor=o1.amount_minor and t.currency=o1.currency
 join private.commercial_test_settlements s on s.order_id=o1.id and s.provider_payment_id=o1.provider_payment_id and s.provider_order_id=o1.provider_order_id and s.paid_at=o1.paid_at
 where o1.provider_payment_id=p_payment and o1.provider_order_id=p_provider_order and o1.commercial_terms_id=o1.id and o1.status='paid' and o1.verification_status='verified' and o1.currency=p_currency and o1.amount_minor=p_capture_amount;
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
 select * into prior from private.commercial_test_verified_refunds where refund_id=p_refund;
 if found then
  if (prior.order_id,prior.provider_payment_id,prior.amount_minor,prior.currency,prior.provider_created_at) is distinct from (o.id,p_payment,p_amount,p_currency,p_created_at) then raise exception 'refund_identity_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'order_id',o.id);
 end if;
 -- Provider refund creation can precede local settlement reconciliation, so do
 -- not misclassify a valid refund using local paid_at as provider capture time.
 select coalesce(sum(amount_minor),0) into cumulative from private.commercial_test_verified_refunds where order_id=o.id;
 if cumulative+p_amount>o.amount_minor then raise exception 'refund_exceeds_capture';end if;
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at) values(p_refund,o.id,p_payment,p_amount,p_currency,p_created_at);
 return jsonb_build_object('recorded',true,'duplicate',false,'order_id',o.id);
end $$;
revoke all on function public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz) to service_role;
-- Review view, not a payable balance or entitlement mutation.
create view private.commercial_test_verified_refund_totals with (security_invoker=true) as
 select t.order_id,t.amount_minor captured_minor,coalesce(sum(r.amount_minor),0)::bigint refunded_minor,
 t.amount_minor-coalesce(sum(r.amount_minor),0)::bigint remaining_minor,count(r.refund_id) refund_count
 from private.commercial_test_order_terms t join private.commercial_test_settlements s on s.order_id=t.order_id
 left join private.commercial_test_verified_refunds r on r.order_id=t.order_id
 where t.payment_mode='test' group by t.order_id,t.amount_minor;
revoke all on private.commercial_test_verified_refund_totals from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-verified-commission-review.sql blob b4588c82d086eeff9178a678a35aa8ab57deaa04
-- TESTING001 proposal after verified refunds and affiliate candidate ledger.
-- Review-only gross basis. Never feeds legacy withdrawal or payout commands.
-- Holds are provisional; provider disputes, fees and payout reconciliation
-- still must be resolved before actual commission eligibility is activated.
create view private.commercial_test_verified_commission_review with (security_invoker=true) as
 select c.order_id,c.affiliate_id,c.paid_at,c.amount_minor,c.rate_bps,
 r.refunded_minor,r.remaining_minor,r.refund_count,
 c.gross_simulated_commission_minor,
 case when c.candidate_status='basis_and_refund_validation_required'
 and c.gross_simulated_commission_minor=(c.amount_minor::bigint*c.rate_bps/10000)
 and r.captured_minor=c.amount_minor and r.remaining_minor between 0 and c.amount_minor
 then r.remaining_minor*c.rate_bps/10000 end as net_review_minor,
 c.paid_at+interval '360 hours' as proposed_hold_until,
 case when c.candidate_status is distinct from 'basis_and_refund_validation_required' or c.gross_simulated_commission_minor is distinct from (c.amount_minor::bigint*c.rate_bps/10000) or r.captured_minor is distinct from c.amount_minor or r.remaining_minor is null or r.remaining_minor not between 0 and c.amount_minor then 'evidence_review'
 when r.remaining_minor=0 then 'fully_refunded'
 when c.paid_at+interval '360 hours'>statement_timestamp() then 'proposed_hold'
 else 'payout_policy_review' end as review_status,
 false as payable
 from private.commercial_test_affiliate_candidates c
 left join private.commercial_test_verified_refund_totals r on r.order_id=c.order_id;
revoke all on private.commercial_test_verified_commission_review from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-owner-monthly-prices.sql blob 46911e0964e50a087fe32c0dfa2eb6920d9e91b6
-- Testing001 only; apply after monthly checkout. Owner-controlled catalogue
-- revisions are separate from campaign discounts. No release flag is enabled.
alter table private.commercial_test_monthly_catalogue
 add column changed_by uuid,
 add column reason text,
 add constraint commercial_monthly_revision_audit check(
  (revision=1 and changed_by is null and reason is null) or
  (changed_by is not null and reason is not null and length(btrim(reason)) between 8 and 500)
 );
create function public.commercial_test_owner_monthly_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,amount_minor,created_at,reason
 from private.commercial_test_monthly_catalogue order by package_id,revision desc) x),'[]'::jsonb);
end $$;
create function public.commercial_test_owner_revise_monthly(p_package text,p_revision integer,p_amount_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_monthly_catalogue%rowtype;
begin
 if actor is null then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_package is null or p_revision is null or p_amount_minor is null or p_amount_minor not between 1000 and 10000000 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'monthly_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||p_package,0));
 select * into price from private.commercial_test_monthly_catalogue where package_id=p_package order by revision desc limit 1;
 if not found then raise exception 'monthly_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'monthly_catalog_changed' using errcode='40001';end if;
 if price.amount_minor=p_amount_minor then return price.revision;end if;
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor,changed_by,reason)
 values(p_package,price.revision+1,p_amount_minor,actor,btrim(p_reason));
 return price.revision+1;
end $$;
revoke all on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-short-campaigns.sql blob 6d5fbe77b5d56b06ea0e35a545643793b2239845
-- TESTING001 only. Timed first-paid-purchase short-plan rates. Apply last.
-- Campaign rates are immutable ordinary catalogue revisions with separate
-- metadata. Existing exact-price foreign keys and payment contracts stay intact.
alter table private.commercial_test_monthly_catalogue
 add column campaign_base_revision integer,
 add column campaign_title text,
 add column campaign_starts_at timestamptz,
 add column campaign_ends_at timestamptz,
 add foreign key(package_id,campaign_base_revision) references private.commercial_test_monthly_catalogue(package_id,revision),
 add check((campaign_base_revision is null and campaign_title is null and campaign_starts_at is null and campaign_ends_at is null) or
 (campaign_base_revision is not null and campaign_base_revision<revision and campaign_title is not null and length(campaign_title) between 3 and 80 and campaign_starts_at is not null and campaign_ends_at is not null and campaign_ends_at>campaign_starts_at));
alter table private.commercial_test_flex_prices
 add column campaign_base_revision integer,
 add column campaign_title text,
 add column campaign_starts_at timestamptz,
 add column campaign_ends_at timestamptz,
 add foreign key(package_id,campaign_base_revision) references private.commercial_test_flex_prices(package_id,revision),
 add check((campaign_base_revision is null and campaign_title is null and campaign_starts_at is null and campaign_ends_at is null) or
 (campaign_base_revision is not null and campaign_base_revision<revision and campaign_title is not null and length(campaign_title) between 3 and 80 and campaign_starts_at is not null and campaign_ends_at is not null and campaign_ends_at>campaign_starts_at));
create table private.commercial_test_short_campaign_stops(
 kind text not null check(kind in ('monthly','flex')),package_id text not null,revision integer not null,
 stopped_by uuid not null,reason text not null check(length(btrim(reason)) between 8 and 500),
 stopped_at timestamptz not null default clock_timestamp(),primary key(kind,package_id,revision)
);
alter table private.commercial_test_short_campaign_stops enable row level security;
revoke all on private.commercial_test_short_campaign_stops from public,anon,authenticated,service_role;
create trigger short_campaign_stop_immutable before update or delete on private.commercial_test_short_campaign_stops for each row execute function private.commercial_test_immutable_evidence();
create view private.commercial_test_short_rates with (security_invoker=true) as
 select 'monthly'::text kind,package_id,revision,amount_minor rate_minor,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at,created_at from private.commercial_test_monthly_catalogue
 union all
 select 'flex',package_id,revision,daily_minor,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at,created_at from private.commercial_test_flex_prices;
revoke all on private.commercial_test_short_rates from public,anon,authenticated,service_role;
create function private.commercial_test_short_effective_revision(p_package text,p_kind text)
returns integer language sql stable security definer set search_path='' as $$
 with base as (select revision from private.commercial_test_short_rates where kind=p_kind and package_id=p_package and campaign_base_revision is null order by revision desc limit 1)
 select coalesce((select c.revision from private.commercial_test_short_rates c,base b
 where c.kind=p_kind and c.package_id=p_package and c.campaign_base_revision=b.revision
 and c.campaign_starts_at<=statement_timestamp() and c.campaign_ends_at>statement_timestamp()
 and auth.uid() is not null and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=auth.uid())
 and not exists(select 1 from private.site_test_payment_orders a where a.owner_user_id=auth.uid() and a.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders a where a.owner_user_id=auth.uid() and a.status='paid')
 and not exists(select 1 from private.site_publishing_orders a where a.owner_user_id=auth.uid() and a.status='paid')
 and not exists(select 1 from private.commercial_test_short_campaign_stops s where (s.kind,s.package_id,s.revision)=(c.kind,c.package_id,c.revision))
 order by c.revision desc limit 1),(select revision from base))
$$;
revoke all on function private.commercial_test_short_effective_revision(text,text) from public,anon,authenticated,service_role;
create function public.commercial_test_schedule_short_offer(p_kind text,p_package text,p_base_revision integer,p_title text,p_rate_minor integer,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); base record; started timestamptz:=coalesce(p_starts_at,clock_timestamp()); next_revision integer;
begin
 if actor is null then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_kind is null or p_kind not in ('monthly','flex') or p_package is null or p_base_revision is null or p_rate_minor is null or p_rate_minor<1000 or p_ends_at is null or not isfinite(started) or not isfinite(p_ends_at) or p_ends_at<=greatest(started,clock_timestamp()) or started<clock_timestamp()-interval '5 minutes' or length(btrim(coalesce(p_title,''))) not between 3 and 80 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'short_campaign_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-'||p_kind||'-price:'||p_package,0));
 select * into strict base from private.commercial_test_short_rates where kind=p_kind and package_id=p_package and campaign_base_revision is null order by revision desc limit 1;
 if base.revision<>p_base_revision or p_rate_minor>=base.rate_minor then raise exception 'short_campaign_price_or_revision_changed';end if;
 if exists(select 1 from private.commercial_test_short_rates c where c.kind=p_kind and c.package_id=p_package and c.campaign_base_revision=base.revision and c.campaign_starts_at<p_ends_at and c.campaign_ends_at>started and not exists(select 1 from private.commercial_test_short_campaign_stops s where (s.kind,s.package_id,s.revision)=(c.kind,c.package_id,c.revision))) then raise exception 'short_campaign_overlap';end if;
 select max(revision)+1 into next_revision from private.commercial_test_short_rates where kind=p_kind and package_id=p_package;
 if p_kind='monthly' then
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor,changed_by,reason,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at) values(p_package,next_revision,p_rate_minor,actor,btrim(p_reason),base.revision,btrim(p_title),started,p_ends_at);
 else
 insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,changed_by,reason,campaign_base_revision,campaign_title,campaign_starts_at,campaign_ends_at) values(p_package,next_revision,p_rate_minor,actor,btrim(p_reason),base.revision,btrim(p_title),started,p_ends_at);
 end if;
 return next_revision;
end $$;
create function public.commercial_test_stop_short_offer(p_kind text,p_package text,p_revision integer,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner();
begin
 if actor is null then raise insufficient_privilege;end if;
 if p_kind is null or p_kind not in ('monthly','flex') or p_package is null or p_revision is null or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'short_campaign_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-'||p_kind||'-price:'||p_package,0));
 if not exists(select 1 from private.commercial_test_short_rates where kind=p_kind and package_id=p_package and revision=p_revision and campaign_base_revision is not null) then raise exception 'short_campaign_not_found';end if;
 insert into private.commercial_test_short_campaign_stops(kind,package_id,revision,stopped_by,reason) values(p_kind,p_package,p_revision,actor,btrim(p_reason)) on conflict do nothing;
 return true;
end $$;
create function public.commercial_test_list_short_offers()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return jsonb_build_object('catalogue',coalesce((select jsonb_agg(to_jsonb(x) order by x.kind,x.package_id) from (select distinct on(kind,package_id) kind,package_id,revision,rate_minor from private.commercial_test_short_rates where campaign_base_revision is null order by kind,package_id,revision desc)x),'[]'::jsonb),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select c.kind,c.package_id,c.revision,c.rate_minor,c.campaign_title,c.campaign_starts_at,c.campaign_ends_at,c.created_at,case when s.revision is not null then 'revoked' when c.campaign_ends_at<=statement_timestamp() then 'expired' when c.campaign_base_revision<>(select max(b.revision) from private.commercial_test_short_rates b where b.kind=c.kind and b.package_id=c.package_id and b.campaign_base_revision is null) then 'superseded' when c.campaign_starts_at>statement_timestamp() then 'scheduled' else 'active' end status from private.commercial_test_short_rates c left join private.commercial_test_short_campaign_stops s on (s.kind,s.package_id,s.revision)=(c.kind,c.package_id,c.revision) where c.campaign_base_revision is not null order by c.created_at desc limit 100)x),'[]'::jsonb));
end $$;
revoke all on function public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_short_offer(text,text,integer,text),public.commercial_test_list_short_offers() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text),public.commercial_test_stop_short_offer(text,text,integer,text),public.commercial_test_list_short_offers() to authenticated;


create or replace function private.commercial_test_review_monthly(p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; m private.commercial_test_monthly_catalogue%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=auth.uid()
 where x.id=p_draft and x.owner_user_id=auth.uid() and p.status in ('draft','published');
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=auth.uid() and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 select * into strict m from private.commercial_test_monthly_catalogue where package_id=d.package_id and revision=private.commercial_test_short_effective_revision(d.package_id,'monthly');
 return jsonb_build_object('review_only',true,'currency','INR','days',30,'revision',m.revision,'due_minor',m.amount_minor,'renewal_minor',m.amount_minor,'price_reason','monthly','campaign_ends_at',m.campaign_ends_at);
end $$;
revoke all on function private.commercial_test_review_monthly(uuid) from public,anon,authenticated,service_role;

create or replace function public.commercial_test_prepare_monthly_quote(p_draft uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price jsonb; saved private.commercial_test_quotes%rowtype; started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and p.status in ('draft','published');
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||d.package_id,0));
 started:=clock_timestamp();price:=private.commercial_test_review_monthly(p_draft);
 select * into saved from private.commercial_test_quotes where account_id=actor and draft_id=p_draft and project_id=d.project_id and package_id=d.package_id
 and price_reason='monthly' and days=30 and revision=(price->>'revision')::int and due_minor=(price->>'due_minor')::int and expires_at>started and ((price->>'campaign_ends_at') is null or expires_at<=(price->>'campaign_ends_at')::timestamptz) order by created_at desc limit 1;
 if not found then
 insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,created_at,expires_at)
 values(actor,d.project_id,p_draft,d.package_id,30,(price->>'revision')::int,(price->>'due_minor')::int,(price->>'renewal_minor')::int,'monthly',started,least(started+interval '15 minutes',(price->>'campaign_ends_at')::timestamptz)) returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'currency','INR','days',30,'revision',saved.revision,'due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason','monthly','expires_at',saved.expires_at);
end $$;
revoke all on function public.commercial_test_prepare_monthly_quote(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_monthly_quote(uuid) to authenticated;

create or replace function public.commercial_test_review_my_price(p_draft uuid,p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare package text; flex private.commercial_test_flex_prices%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package and f.revision=private.commercial_test_short_effective_revision(package,'flex');
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor,'campaign_ends_at',flex.campaign_ends_at);
 end if;
 return private.commercial_test_account_catalogue_review(package,p_days);
end $$;
revoke all on function public.commercial_test_review_my_price(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer) to authenticated;

create or replace function public.commercial_test_review_flex(p_draft uuid,p_days integer default null,p_budget_minor integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price private.commercial_test_flex_prices%rowtype; result jsonb; long_price private.commercial_price_revisions%rowtype; first_paid boolean; long_due int;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'account_unavailable' using errcode='42501';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'flex_requires_read_committed' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select x.project_id,x.package_id into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published');
 if not found then raise exception 'flex_site_unavailable' using errcode='42501';end if;
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=actor and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
 if not private.site_legal_public_access_allowed(d.project_id) or not private.site_legal_action_allowed(actor,d.project_id,null,null) then raise exception 'flex_site_unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||d.package_id,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=d.package_id and x.revision=private.commercial_test_short_effective_revision(d.package_id,'flex');
 if not found then raise exception 'flex_template_unavailable';end if;
 result:=private.commercial_test_flex_calculate(price.daily_minor,p_days,p_budget_minor);
 select * into strict long_price from private.commercial_price_revisions x where x.package_id=d.package_id and x.days=90 order by revision desc limit 1;
 first_paid:=not exists(select 1 from private.commercial_test_acquisitions x where x.account_id=actor)
 and not exists(select 1 from private.site_test_payment_orders x where x.owner_user_id=actor and x.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders x where x.owner_user_id=actor and x.status='paid')
 and not exists(select 1 from private.site_publishing_orders x where x.owner_user_id=actor and x.status='paid');
 long_due:=case when first_paid then long_price.first_minor else long_price.standard_minor end;
 return result||jsonb_build_object('review_only',true,'payment_enabled',false,'project_id',d.project_id,'draft_id',p_draft,
  'package_id',d.package_id,'revision',price.revision,'reviewed_at',clock_timestamp(),'first_paid_purchase',first_paid,
  'comparison_90d_minor',long_due,'comparison_90d_revision',long_price.revision,'comparison_90d_introductory',long_due<long_price.standard_minor,
  'commission_rule','first_eligible_paid_purchase_only','auto_renew',false);
end $$;
revoke all on function public.commercial_test_review_flex(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_flex(uuid,integer,integer) to authenticated;

create or replace function public.commercial_test_owner_monthly_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,amount_minor,created_at,reason
 from private.commercial_test_monthly_catalogue where campaign_base_revision is null order by package_id,revision desc) x),'[]'::jsonb);
end $$;
create or replace function public.commercial_test_owner_revise_monthly(p_package text,p_revision integer,p_amount_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_monthly_catalogue%rowtype;
begin
 if actor is null then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_package is null or p_revision is null or p_amount_minor is null or p_amount_minor not between 1000 and 10000000 or length(btrim(coalesce(p_reason,''))) not between 8 and 500 then raise exception 'monthly_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||p_package,0));
 select * into price from private.commercial_test_monthly_catalogue where package_id=p_package and campaign_base_revision is null order by revision desc limit 1;
 if not found then raise exception 'monthly_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'monthly_catalog_changed' using errcode='40001';end if;
 if price.amount_minor=p_amount_minor then return price.revision;end if;
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor,changed_by,reason)
 values(p_package,(select max(revision)+1 from private.commercial_test_monthly_catalogue where package_id=p_package),p_amount_minor,actor,btrim(p_reason)) returning revision into price.revision;
 return price.revision;
end $$;
revoke all on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_monthly_prices(),public.commercial_test_owner_revise_monthly(text,integer,integer,text) to authenticated;

create or replace function public.commercial_test_owner_flex_prices()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_require_exception_owner();
 return (select jsonb_agg(to_jsonb(x) order by x.package_id) from
 (select distinct on(package_id) package_id,revision,daily_minor,created_at,reason from private.commercial_test_flex_prices where campaign_base_revision is null order by package_id,revision desc) x);
end $$;
create or replace function public.commercial_test_owner_revise_flex(p_package text,p_revision integer,p_daily_minor integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.commercial_test_require_exception_owner(); price private.commercial_test_flex_prices%rowtype;
begin
 if p_daily_minor is null or p_daily_minor not between 1000 and 10000 or p_reason is null or length(btrim(p_reason)) not between 8 and 500 then raise exception 'flex_price_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||p_package,0));
 select * into price from private.commercial_test_flex_prices x where x.package_id=p_package and x.campaign_base_revision is null order by revision desc limit 1;
 if not found then raise exception 'flex_template_unavailable';end if;
 if price.revision is distinct from p_revision then raise exception 'flex_catalog_changed' using errcode='40001';end if;
 if price.daily_minor=p_daily_minor then return price.revision;end if;
 insert into private.commercial_test_flex_prices(package_id,revision,daily_minor,changed_by,reason)
 values(p_package,(select max(revision)+1 from private.commercial_test_flex_prices where package_id=p_package),p_daily_minor,actor,btrim(p_reason)) returning revision into price.revision;
 return price.revision;
end $$;
revoke all on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_owner_flex_prices(),public.commercial_test_owner_revise_flex(text,integer,integer,text) to authenticated;

-- TESTING001 proposal, apply after scheduled offers and monthly/Flex checkout.
-- Review-only availability hints; checkout, quote, legal, account and provider
-- checks remain authoritative. Never activates a release flag.
create or replace function public.commercial_test_template_catalogue(p_package text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare prices jsonb; monthly jsonb; flex jsonb; checkout_enabled boolean;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled) into checkout_enabled;
 select coalesce(jsonb_agg(jsonb_build_object('days',r.days,'revision',r.revision,'first_minor',(q.value->>'effective_first_minor')::int,
 'standard_minor',r.standard_minor,'account_price',jsonb_build_object('due_minor',q.value->'due_minor','price_reason',q.value->'price_reason','discount_bps',q.value->'discount_bps'),'campaign',q.value->'campaign') order by r.days),'[]'::jsonb) into prices
 from (select distinct on (days) days,revision,first_minor,standard_minor from private.commercial_price_revisions
 where package_id=p_package and days in (90,365) order by days,revision desc) r
 cross join lateral (select private.commercial_test_account_catalogue_review(p_package,r.days) as value) q;
 select jsonb_build_object('kind','monthly','sku','commercial_test_monthly','days',30,'revision',m.revision,'amount_minor',m.amount_minor,'regular_minor',b.amount_minor,'campaign',case when m.campaign_base_revision is not null then jsonb_build_object('title',m.campaign_title,'ends_at',m.campaign_ends_at) end,'review_only',true,'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled))
 into monthly from private.commercial_test_monthly_catalogue m join private.commercial_test_monthly_catalogue b on b.package_id=m.package_id and b.revision=coalesce(m.campaign_base_revision,m.revision) where m.package_id=p_package and m.revision=private.commercial_test_short_effective_revision(p_package,'monthly');
 select jsonb_build_object('kind','flex','sku','commercial_test_flex','revision',f.revision,'daily_minor',f.daily_minor,'regular_minor',b.daily_minor,'campaign',case when f.campaign_base_revision is not null then jsonb_build_object('title',f.campaign_title,'ends_at',f.campaign_ends_at) end,'max_days',30,'review_only',true,
 'payment_enabled',checkout_enabled and exists(select 1 from private.commercial_test_flex_release where singleton and enabled)) into flex from private.commercial_test_flex_prices f join private.commercial_test_flex_prices b on b.package_id=f.package_id and b.revision=coalesce(f.campaign_base_revision,f.revision) where f.package_id=p_package and f.revision=private.commercial_test_short_effective_revision(p_package,'flex');
 return jsonb_build_object('review_only',true,'currency','INR','package_id',p_package,'payment_enabled',checkout_enabled,'prices',prices,'monthly',monthly,'flex',flex);
end $$;
revoke all on function public.commercial_test_template_catalogue(text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_template_catalogue(text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-upgrade-review.sql blob ae2d0dc524c65c650ac9644847beac856d537def
-- Review-only commercial Test Mode upgrade pricing. No charge, reservation, or entitlement mutation.
-- Depends on all prior commercial proposals including verified refunds and short campaigns.
-- 90-day or annual targets use the current standard price, never an introductory or private offer.
-- Credit only proven unused purchased time, including queued early-renewal segments.
-- Historical legacy predecessors whose unused paid amount cannot be proven are held for review.
create function private.commercial_test_upgrade_segment_credit(
 p_amount_minor integer,p_start timestamptz,p_end timestamptz,p_as_of timestamptz
) returns bigint language plpgsql immutable set search_path='' as $$
declare duration_seconds numeric; remaining_seconds numeric;
begin
 if p_amount_minor is null or p_amount_minor<=0 or p_start is null or p_end is null
 or p_as_of is null or not isfinite(p_start) or not isfinite(p_end) or not isfinite(p_as_of)
 or p_end<=p_start then raise exception 'commercial_upgrade_credit_input_invalid' using errcode='22023'; end if;
 duration_seconds:=extract(epoch from p_end-p_start);
 remaining_seconds:=greatest(0,extract(epoch from p_end-greatest(p_start,p_as_of)));
 return floor(p_amount_minor::numeric*remaining_seconds/duration_seconds)::bigint;
end $$;
revoke all on function private.commercial_test_upgrade_segment_credit(integer,timestamptz,timestamptz,timestamptz) from public,anon,authenticated,service_role;

create function public.commercial_test_review_upgrade(p_project uuid,p_target_days integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); as_of timestamptz; b public.site_billing_accounts%rowtype;
 pub public.site_publications%rowtype; v public.site_versions%rowtype;
 c private.commercial_test_settlements%rowtype; t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype; price private.commercial_price_revisions%rowtype;
 provider text; seen uuid[]:='{}'; expected_end timestamptz; credit bigint:=0; piece bigint;
 segments jsonb:='[]'; target_end timestamptz; captures int; exact_capture bool;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_project is null then raise exception 'commercial_upgrade_project_required' using errcode='22023'; end if;
 if p_target_days is null or p_target_days not in (90,365) then raise exception 'commercial_upgrade_target_unavailable';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 -- Reuse the account-level barrier: no competing financial intent may alter the source.
 perform private.commercial_test_assert_new_intent(actor,p_project,null);
 select * into b from public.site_billing_accounts x where x.project_id=p_project and x.owner_user_id=actor for share;
 if not found or b.pricing_version is distinct from 'bmw-commercial-test-v1' or b.billing_plan_id is null or b.billing_plan_id not in ('commercial_test_monthly','commercial_test_flex','commercial_test_90d') or (b.billing_plan_id='commercial_test_90d' and p_target_days<>365) then
   raise exception 'commercial_upgrade_source_not_eligible' using errcode='55000';
 end if;
 if not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=actor and not a.needs_review) then
   raise exception 'commercial_upgrade_acquisition_review_required' using errcode='55000';
 end if;
 select * into pub from public.site_publications x where x.project_id=p_project and x.owner_user_id=actor and x.is_published for share;
 if not found then raise exception 'commercial_upgrade_publication_required' using errcode='55000'; end if;
 select * into v from public.site_versions x where x.id=pub.version_id and x.project_id=p_project and x.owner_user_id=actor;
 if not found then raise exception 'commercial_upgrade_template_mismatch' using errcode='55000'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||v.package_id||':'||p_target_days::text,0));
 select * into price from private.commercial_price_revisions x where x.package_id=v.package_id and x.days=p_target_days order by x.revision desc limit 1 for share;
 if not found then raise exception 'commercial_upgrade_target_unavailable' using errcode='55000'; end if;
 as_of:=clock_timestamp();
 if private.test_checkout_state(p_project,actor,as_of) is distinct from 'active'
 or not private.site_legal_public_access_allowed(p_project)
 or not private.site_legal_action_allowed(actor,p_project,null,null) then
   raise exception 'commercial_upgrade_source_not_eligible' using errcode='55000';
 end if;
 target_end:=as_of+make_interval(hours=>p_target_days*24);
 if b.billing_period_end is null or b.billing_period_end>=target_end then raise exception 'commercial_upgrade_would_not_extend_access' using errcode='55000'; end if;
 provider:=b.razorpay_order_id;
 expected_end:=b.billing_period_end;
 loop
   select * into c from private.commercial_test_settlements x where x.provider_order_id=provider;
   if not found then raise exception 'commercial_upgrade_prior_period_requires_review' using errcode='55000'; end if;
   if c.order_id=any(seen) or cardinality(seen)>=32 or c.expires_at is distinct from expected_end then
     raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000';
   end if;
   seen:=array_append(seen,c.order_id);
   select * into strict t from private.commercial_test_order_terms x where x.order_id=c.order_id;
   select * into strict o from private.site_test_payment_orders x where x.id=c.order_id;
   if t.account_id is distinct from actor or t.project_id is distinct from p_project or t.package_id is distinct from v.package_id
   or t.payment_mode<>'test' or t.currency<>'INR' or o.currency<>'INR'
   or o.owner_user_id is distinct from actor or o.project_id is distinct from p_project
   or o.commercial_terms_id is distinct from t.order_id or o.client_request_id is distinct from t.request_id
   or o.amount_minor is distinct from t.amount_minor or o.plan_id is distinct from t.plan_id
   or o.duration_days is distinct from t.duration_days or c.duration_days is distinct from t.duration_days
   or o.status<>'paid' or o.verification_status<>'verified' or o.webhook_status<>'processed' or o.replaced_by is not null
   or o.provider_order_id is distinct from c.provider_order_id or o.provider_payment_id is distinct from c.provider_payment_id
   or o.paid_at is distinct from c.paid_at or c.paid_at>as_of
   or o.finalized_version_id is distinct from c.version_id or o.finalized_published_at is null
   or c.expires_at is distinct from c.starts_at+make_interval(hours=>c.duration_days*24)
   then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   select count(distinct e.provider_payment_id)::int,
     coalesce(bool_or(e.provider_payment_id=c.provider_payment_id and e.processing_status='processed' and e.processed_at<=as_of and e.event_created_at<=as_of),false)
   into captures,exact_capture from private.site_test_payment_webhook_events e
    where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api') and e.processing_status in ('received','processed');
   if captures<>1 or not exact_capture then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   -- Review-only: provider inventory and dispute completeness are not established.
   -- Do not credit a known refund or a payment flagged for reconciliation.
   if exists(select 1 from private.site_customer_support_tickets k where k.owner_user_id=actor and k.test_refund_payment_id=c.provider_payment_id)
   or exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=c.order_id)
   then raise exception 'commercial_upgrade_refund_review_required' using errcode='55000'; end if;
   if c.duration_days>=p_target_days then raise exception 'commercial_upgrade_target_not_longer';end if;
   piece:=private.commercial_test_upgrade_segment_credit(t.amount_minor,c.starts_at,c.expires_at,as_of);
   credit:=credit+piece;
   segments:=segments||jsonb_build_array(jsonb_build_object('order_id',c.order_id,'amount_minor',t.amount_minor,
     'starts_at',c.starts_at,'expires_at',c.expires_at,'unused_credit_minor',piece));
   -- Previous purchased segment only contributes if it has not ended.
   -- A null prior link with a future start can be unused free trial time, never cash credit.
   exit when c.starts_at<=as_of or c.prior_provider_order_id is null;
   if c.prior_expires_at is distinct from c.starts_at then raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000'; end if;
   provider:=c.prior_provider_order_id;
   expected_end:=c.starts_at;
 end loop;
 if credit>=price.standard_minor then raise exception 'commercial_upgrade_credit_requires_review' using errcode='55000'; end if;
 return jsonb_build_object('review_only',true,'payment_enabled',false,'currency','INR','project_id',p_project,
   'package_id',v.package_id,'package_version',v.package_version,'schema_version',v.schema_version,'published_version_id',pub.version_id,
   'source_plan_id',b.billing_plan_id,'source_expires_at',b.billing_period_end,'source_order_id',seen[1],
   'target_plan_id',case when p_target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end,'target_days',p_target_days,'target_revision',price.revision,'target_amount_minor',price.standard_minor,
   'unused_credit_minor',credit,'amount_due_minor',price.standard_minor-credit,'credit_segments',segments,
   'quote_as_of',as_of,'illustrative_target_expires_at',target_end,'commission_minor',0,
   'requires_verified_refund_check',true);
end $$;
revoke all on function public.commercial_test_review_upgrade(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_upgrade(uuid,integer) to authenticated;
-- Compatibility wrapper for the existing annual-only review fixture.
create function public.commercial_test_review_upgrade(p_project uuid) returns jsonb language sql security invoker set search_path='' as $$select public.commercial_test_review_upgrade(p_project,365)$$;
revoke all on function public.commercial_test_review_upgrade(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_upgrade(uuid) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-upgrade-reservation.sql blob a26e8c0300381f6a52dd7bd0e92d459f417d1913
-- Testing001 proposal only. Review/reserve/cancel credit, NEVER submit a provider order.
-- This is not a payment release: no provider adapter or entitlement writer is installed.
create table private.commercial_test_upgrade_reservation_release(
 singleton boolean primary key check(singleton),enabled boolean not null default false
);
insert into private.commercial_test_upgrade_reservation_release values(true,false);
alter table private.commercial_test_upgrade_reservation_release enable row level security;
revoke all on private.commercial_test_upgrade_reservation_release from public,anon,authenticated,service_role;

create table private.commercial_test_upgrade_reservations(
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null,project_id uuid not null,request_id uuid not null,
 source_order_id uuid not null references private.commercial_test_order_terms(order_id),
 package_id text not null,target_days integer not null check(target_days in(90,365)),
 target_revision integer not null check(target_revision>0),
 target_amount_minor integer not null check(target_amount_minor between 50000 and 10000000),
 credit_minor integer not null check(credit_minor>0),
 amount_due_minor integer not null check(amount_due_minor>0),
 review jsonb not null check(jsonb_typeof(review)='object'),
 created_at timestamptz not null,expires_at timestamptz not null,
 unique(account_id,request_id),
 check(amount_due_minor=target_amount_minor-credit_minor),
 check(expires_at>created_at and expires_at<=created_at+interval '10 minutes'),
 foreign key(package_id,target_days,target_revision) references private.commercial_price_revisions(package_id,days,revision)
);
create index commercial_upgrade_reservation_account_idx on private.commercial_test_upgrade_reservations(account_id,expires_at);
create table private.commercial_test_upgrade_reservation_cancels(
 reservation_id uuid primary key references private.commercial_test_upgrade_reservations(id),
 cancelled_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_upgrade_reservations enable row level security;
alter table private.commercial_test_upgrade_reservation_cancels enable row level security;
revoke all on private.commercial_test_upgrade_reservations,private.commercial_test_upgrade_reservation_cancels from public,anon,authenticated,service_role;
create trigger commercial_upgrade_reservation_immutable before update or delete on private.commercial_test_upgrade_reservations for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_cancel_immutable before update or delete on private.commercial_test_upgrade_reservation_cancels for each row execute function private.commercial_test_immutable_evidence();

create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;

 if exists(select 1 from private.commercial_test_upgrade_reservations u where u.account_id=p_owner and u.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=u.id)) then
   raise exception 'commercial_existing_upgrade_reservation_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
revoke all on function private.commercial_test_assert_new_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;


create function private.commercial_test_upgrade_reservation_result(r private.commercial_test_upgrade_reservations)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('reservation_id',r.id,'project_id',r.project_id,'request_id',r.request_id,'target_days',r.target_days,'target_revision',r.target_revision,'target_amount_minor',r.target_amount_minor,'unused_credit_minor',r.credit_minor,'amount_due_minor',r.amount_due_minor,'currency','INR','expires_at',r.expires_at,
 'status',case when exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id) then 'cancelled' when r.expires_at<=statement_timestamp() then 'expired' else 'reserved' end,
 'payment_enabled',false,'review_only',true,'requires_verified_refund_check',true)
$$;
revoke all on function private.commercial_test_upgrade_reservation_result(private.commercial_test_upgrade_reservations) from public,anon,authenticated,service_role;
create function public.commercial_test_reserve_upgrade_review(p_project uuid,p_target_days integer,p_request uuid,p_expected_source_order uuid,p_expected_revision integer,p_expected_due_minor integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r private.commercial_test_upgrade_reservations%rowtype; q jsonb; at_time timestamptz; until_time timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_project is null or p_target_days is null or p_target_days not in(90,365) or p_request is null or p_expected_source_order is null or p_expected_revision is null or p_expected_revision<1 or p_expected_due_minor is null or p_expected_due_minor<=0 then raise exception 'commercial_upgrade_reservation_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 select * into r from private.commercial_test_upgrade_reservations where account_id=actor and request_id=p_request;
 if found then
  if (r.project_id,r.target_days,r.source_order_id,r.target_revision,r.amount_due_minor) is distinct from (p_project,p_target_days,p_expected_source_order,p_expected_revision,p_expected_due_minor) then raise exception 'commercial_upgrade_request_conflict';end if;
  return private.commercial_test_upgrade_reservation_result(r);
 end if;
 perform 1 from private.commercial_test_upgrade_reservation_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_reservation_disabled';end if;
 q:=public.commercial_test_review_upgrade(p_project,p_target_days);
 if (q->>'source_order_id')::uuid is distinct from p_expected_source_order or (q->>'target_revision')::integer is distinct from p_expected_revision or (q->>'amount_due_minor')::integer is distinct from p_expected_due_minor then raise exception 'commercial_upgrade_review_changed';end if;
 -- Zero credit is an ordinary new purchase, not an upgrade reservation.
 if coalesce((q->>'unused_credit_minor')::int,0)<=0 then raise exception 'commercial_upgrade_credit_unavailable';end if;
 at_time:=clock_timestamp();
 until_time:=least(at_time+interval '10 minutes',(q->>'source_expires_at')::timestamptz);
 if until_time<=at_time then raise exception 'commercial_upgrade_review_expired';end if;
 insert into private.commercial_test_upgrade_reservations(account_id,project_id,request_id,source_order_id,package_id,target_days,target_revision,target_amount_minor,credit_minor,amount_due_minor,review,created_at,expires_at)
 values(actor,p_project,p_request,p_expected_source_order,q->>'package_id',p_target_days,p_expected_revision,(q->>'target_amount_minor')::int,(q->>'unused_credit_minor')::int,p_expected_due_minor,q,at_time,until_time) returning * into r;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
create function public.commercial_test_cancel_upgrade_review(p_reservation uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into r from private.commercial_test_upgrade_reservations where id=p_reservation and account_id=actor;
 if not found then raise insufficient_privilege;end if;
 -- No provider order can exist in this proposal. Once submission is supported,
 -- cancellation must additionally prove no provider submission occurred.
 insert into private.commercial_test_upgrade_reservation_cancels(reservation_id) values(r.id) on conflict do nothing;
 return true;
end $$;
create function public.commercial_test_my_upgrade_review_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into r from private.commercial_test_upgrade_reservations x where x.account_id=actor and x.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=x.id) order by x.created_at desc limit 1;
 if not found then return null;end if;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
revoke all on function public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer),public.commercial_test_cancel_upgrade_review(uuid),public.commercial_test_my_upgrade_review_reservation() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer),public.commercial_test_cancel_upgrade_review(uuid),public.commercial_test_my_upgrade_review_reservation() to authenticated;

-- SOURCE: supabase/proposals/commercial-test-upgrade-submission-guard.sql blob 943179fc49ee7464d2e430c602ed403fd5567781
-- Uninstalled Testing001 proposal. Depends on commercial-test-upgrade-reservation.sql.
-- Deliberately no public RPC, provider submission, release toggle or resolution path.
-- Future trusted adapter must establish provider refund/dispute completeness BEFORE
-- inserting an intent, commit the intent BEFORE network I/O, and resolve it only
-- through an independently verified settlement/reconciliation transaction.
-- Until that resolver exists this is a permanent fail-closed quarantine.
create table private.commercial_test_upgrade_submission_intents(
 reservation_id uuid primary key references private.commercial_test_upgrade_reservations(id),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_upgrade_submission_intents enable row level security;
revoke all on private.commercial_test_upgrade_submission_intents from public,anon,authenticated,service_role;
create trigger commercial_upgrade_submission_immutable before update or delete
 on private.commercial_test_upgrade_submission_intents for each row
 execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_guard_upgrade_submission() returns trigger
language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=r.account_id)
 or r.expires_at<=clock_timestamp()
 or exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id)
 or exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations u on u.id=i.reservation_id where u.account_id=r.account_id)
 then raise exception 'commercial_upgrade_submission_not_eligible' using errcode='55000'; end if;
 new.recorded_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_submission() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_submission_guard before insert
 on private.commercial_test_upgrade_submission_intents for each row execute function private.commercial_test_guard_upgrade_submission();

create function private.commercial_test_guard_upgrade_submission_cancel() returns trigger
language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 select account_id into strict owner_id from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 if exists(select 1 from private.commercial_test_upgrade_submission_intents where reservation_id=new.reservation_id)
 then raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000'; end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_submission_cancel() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_submission_cancel_guard before insert
 on private.commercial_test_upgrade_reservation_cancels for each row execute function private.commercial_test_guard_upgrade_submission_cancel();

create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;

 if exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id where r.account_id=p_owner) then
   raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_upgrade_reservations u where u.account_id=p_owner and u.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=u.id)) then
   raise exception 'commercial_existing_upgrade_reservation_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
revoke all on function private.commercial_test_assert_new_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;

-- A submitted reservation must remain discoverable even after review expiry.
-- Submission quarantine is not a payment or an entitlement; no cancellation
-- or new financial intent is authorized by this recovery representation.
create or replace function private.commercial_test_upgrade_reservation_result(r private.commercial_test_upgrade_reservations)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('reservation_id',r.id,'project_id',r.project_id,'request_id',r.request_id,'target_days',r.target_days,'target_revision',r.target_revision,'target_amount_minor',r.target_amount_minor,'unused_credit_minor',r.credit_minor,'amount_due_minor',r.amount_due_minor,'currency','INR','expires_at',r.expires_at,
 'status',case when exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=r.id) then 'submission_pending'
 when exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id) then 'cancelled'
 when r.expires_at<=statement_timestamp() then 'expired' else 'reserved' end,
 'reconciliation_required',exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=r.id),
 'payment_enabled',false,'review_only',true,'requires_verified_refund_check',true)
$$;
revoke all on function private.commercial_test_upgrade_reservation_result(private.commercial_test_upgrade_reservations) from public,anon,authenticated,service_role;

create or replace function public.commercial_test_my_upgrade_review_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into r from private.commercial_test_upgrade_reservations x where x.account_id=actor
 and (exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=x.id)
 or (x.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=x.id)))
 order by exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=x.id) desc,x.created_at desc limit 1;
 if not found then return null;end if;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
revoke all on function public.commercial_test_my_upgrade_review_reservation() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_upgrade_review_reservation() to authenticated;

-- SOURCE: supabase/proposals/commercial-test-upgrade-provider-evidence.sql blob 51cfcf2c072fd6c857ff2eb5162c262409a8ab72
-- Uninstalled Testing001 proposal; depends on upgrade-submission-guard.
-- Evidence only. No entitlement mutation or release of quarantine.
-- A future trusted provider adapter must verify credentials, capture status,
-- amount, currency and order ownership independently before recording facts.
create table private.commercial_test_upgrade_provider_orders(
 reservation_id uuid primary key references private.commercial_test_upgrade_submission_intents(reservation_id),
 provider_order_id text not null unique check(provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor between 1 and 10000000),
 currency text not null check(currency='INR'),
 recorded_at timestamptz not null default clock_timestamp()
);
create table private.commercial_test_upgrade_captures(
 reservation_id uuid primary key references private.commercial_test_upgrade_provider_orders(reservation_id),
 provider_payment_id text not null unique check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor between 1 and 10000000),
 currency text not null check(currency='INR'),
 provider_captured_at timestamptz not null,
 verified_at timestamptz not null default clock_timestamp(),
 check(isfinite(provider_captured_at) and provider_captured_at<=verified_at)
);
alter table private.commercial_test_upgrade_provider_orders enable row level security;
alter table private.commercial_test_upgrade_captures enable row level security;
revoke all on private.commercial_test_upgrade_provider_orders,private.commercial_test_upgrade_captures from public,anon,authenticated,service_role;
create trigger commercial_upgrade_provider_order_immutable before update or delete on private.commercial_test_upgrade_provider_orders for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_capture_immutable before update or delete on private.commercial_test_upgrade_captures for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_guard_upgrade_provider_evidence() returns trigger
language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed' using errcode='40001';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if new.amount_minor is distinct from r.amount_due_minor or new.currency is distinct from 'INR'
 then raise exception 'commercial_upgrade_provider_amount_mismatch' using errcode='23514';end if;
 if tg_table_name='commercial_test_upgrade_provider_orders' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-order:'||new.provider_order_id,0));
   if exists(select 1 from private.site_test_payment_orders o where o.provider_order_id=new.provider_order_id)
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.provider_order_id=new.provider_order_id)
   then raise exception 'commercial_upgrade_provider_order_collision' using errcode='23514';end if;
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-payment:'||new.provider_payment_id,0));
   if exists(select 1 from private.site_test_payment_orders o where o.provider_payment_id=new.provider_payment_id)
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.provider_payment_id=new.provider_payment_id)
   then raise exception 'commercial_upgrade_provider_payment_collision' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_provider_evidence() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_provider_order_guard before insert on private.commercial_test_upgrade_provider_orders for each row execute function private.commercial_test_guard_upgrade_provider_evidence();
create trigger commercial_upgrade_capture_guard before insert on private.commercial_test_upgrade_captures for each row execute function private.commercial_test_guard_upgrade_provider_evidence();
-- No grants or public RPC until the provider adapter and collision
-- guards have passed runtime and concurrency tests. Capture evidence alone must never
-- unlock publishing, consume credit, or unblock a quarantined submission.

-- Symmetric guard: legacy test writers must serialize on the same provider IDs.
-- Only changed non-null IDs are checked, preserving historical records and retries.
create function private.commercial_test_guard_legacy_upgrade_collision() returns trigger
language plpgsql security definer set search_path='' as $$
declare check_order boolean; check_payment boolean;
begin
 if tg_op='INSERT' then
   check_order:=new.provider_order_id is not null;
   check_payment:=new.provider_payment_id is not null;
 else
   check_order:=new.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id;
   check_payment:=new.provider_payment_id is not null and new.provider_payment_id is distinct from old.provider_payment_id;
 end if;
 if not check_order and not check_payment then return new;end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 if check_order then
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-order:'||new.provider_order_id,0));
   if exists(select 1 from private.commercial_test_upgrade_provider_orders o where o.provider_order_id=new.provider_order_id)
   then raise exception 'commercial_upgrade_provider_order_collision' using errcode='23514';end if;
 end if;
 if check_payment then
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-payment:'||new.provider_payment_id,0));
   if exists(select 1 from private.commercial_test_upgrade_captures c where c.provider_payment_id=new.provider_payment_id)
   then raise exception 'commercial_upgrade_provider_payment_collision' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_legacy_upgrade_collision() from public,anon,authenticated,service_role;
create trigger commercial_legacy_test_upgrade_collision_guard before insert or update of provider_order_id,provider_payment_id
 on private.site_test_payment_orders for each row execute function private.commercial_test_guard_legacy_upgrade_collision();
create trigger commercial_legacy_upgrade_collision_guard before insert or update of provider_order_id,provider_payment_id
 on private.site_test_payment_upgrade_orders for each row execute function private.commercial_test_guard_legacy_upgrade_collision();


-- SOURCE: supabase/proposals/commercial-test-upgrade-capture-preflight.sql blob c0bee51bfcc510976899677f2aea1d28dbe3ff35
-- Uninstalled Testing001 candidate. Depends on all 28 rehearsed proposals.
-- Private, read-only preflight for an eventual atomic finalizer. NOT an authorization,
-- provider adapter, credit debit, settlement, entitlement activation or quarantine resolver.
-- A future trusted adapter must establish complete external refund/dispute evidence
-- and independently verify capture. Local absence of refunds is not that evidence.
create function private.commercial_test_validate_upgrade_capture(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r private.commercial_test_upgrade_reservations%rowtype;
 i private.commercial_test_upgrade_submission_intents%rowtype;
 po private.commercial_test_upgrade_provider_orders%rowtype;
 cp private.commercial_test_upgrade_captures%rowtype;
 actor uuid; as_of timestamptz; b public.site_billing_accounts%rowtype;
 pub public.site_publications%rowtype; v public.site_versions%rowtype;
 c private.commercial_test_settlements%rowtype; t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype; price private.commercial_price_revisions%rowtype;
 provider text; seen uuid[]:='{}'; expected_end timestamptz; credit bigint:=0; piece bigint;
 segments jsonb:='[]'; captures int; exact_capture bool; target_end timestamptz;
begin
 if p_reservation is null or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_preflight_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 actor:=r.account_id;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=actor)
 or exists(select 1 from private.commercial_test_access_bindings x where x.account_id=actor and x.project_id<>r.project_id)
 or exists(select 1 from private.commercial_test_upgrade_reservation_cancels x where x.reservation_id=r.id)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict i from private.commercial_test_upgrade_submission_intents where reservation_id=r.id;
 select * into strict po from private.commercial_test_upgrade_provider_orders where reservation_id=r.id;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 -- Capture timestamps are provider seconds; preserve evidence on all late captures
 -- but require manual review rather than automatically consuming stale credit.
 if po.amount_minor is distinct from r.amount_due_minor or cp.amount_minor is distinct from r.amount_due_minor
 or po.currency is distinct from 'INR' or cp.currency is distinct from 'INR'
 or i.recorded_at<r.created_at or i.recorded_at>r.expires_at
 or cp.provider_captured_at<date_trunc('second',i.recorded_at) or cp.provider_captured_at>r.expires_at
 or cp.verified_at>clock_timestamp() or cp.provider_captured_at>cp.verified_at
 then raise exception 'commercial_upgrade_capture_requires_review';end if;
 as_of:=(r.review->>'quote_as_of')::timestamptz;
 if as_of is null or not isfinite(as_of) or as_of>r.created_at
 or r.review->>'project_id' is distinct from r.project_id::text
 or r.review->>'package_id' is distinct from r.package_id
 or r.review->>'source_order_id' is distinct from r.source_order_id::text
 or r.review->>'target_revision' is distinct from r.target_revision::text
 or r.review->>'target_days' is distinct from r.target_days::text
 or r.review->>'target_amount_minor' is distinct from r.target_amount_minor::text
 or r.review->>'unused_credit_minor' is distinct from r.credit_minor::text
 or r.review->>'amount_due_minor' is distinct from r.amount_due_minor::text
 or r.review->>'currency' is distinct from 'INR'
 or r.review->>'commission_minor' is distinct from '0'
 then raise exception 'commercial_upgrade_frozen_review_invalid';end if;
 select * into strict b from public.site_billing_accounts x where x.project_id=r.project_id and x.owner_user_id=actor for update;
 if b.pricing_version is distinct from 'bmw-commercial-test-v1'
 or b.billing_plan_id is distinct from r.review->>'source_plan_id'
 or b.billing_period_end is distinct from (r.review->>'source_expires_at')::timestamptz
 or not private.commercial_test_billing_matches_settlement(b)
 or not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=actor and not a.needs_review)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict pub from public.site_publications x where x.project_id=r.project_id and x.owner_user_id=actor and x.is_published for update;
 select * into strict v from public.site_versions x where x.id=pub.version_id and x.project_id=r.project_id and x.owner_user_id=actor;
 if v.package_id is distinct from r.package_id or v.package_version is distinct from r.review->>'package_version'
 or v.schema_version::text is distinct from r.review->>'schema_version'
 or pub.version_id::text is distinct from r.review->>'published_version_id'
 or not coalesce(private.site_legal_public_access_allowed(r.project_id),false)
 or not coalesce(private.site_legal_action_allowed(actor,r.project_id,null,null),false)
 then raise exception 'commercial_upgrade_preflight_source_changed';end if;
 select * into strict price from private.commercial_price_revisions x where x.package_id=r.package_id and x.days=r.target_days and x.revision=r.target_revision for share;
 if price.standard_minor is distinct from r.target_amount_minor then raise exception 'commercial_upgrade_frozen_review_invalid';end if;
 -- Use the exact immutable revision and quote timestamp, not today's price.
 provider:=b.razorpay_order_id;
 expected_end:=b.billing_period_end;
 loop
   select * into c from private.commercial_test_settlements x where x.provider_order_id=provider;
   if not found then raise exception 'commercial_upgrade_prior_period_requires_review' using errcode='55000'; end if;
   if c.order_id=any(seen) or cardinality(seen)>=32 or c.expires_at is distinct from expected_end then
     raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000';
   end if;
   seen:=array_append(seen,c.order_id);
   select * into strict t from private.commercial_test_order_terms x where x.order_id=c.order_id;
   select * into strict o from private.site_test_payment_orders x where x.id=c.order_id;
   if t.account_id is distinct from actor or t.project_id is distinct from r.project_id or t.package_id is distinct from v.package_id
   or t.payment_mode<>'test' or t.currency<>'INR' or o.currency<>'INR'
   or o.owner_user_id is distinct from actor or o.project_id is distinct from r.project_id
   or o.commercial_terms_id is distinct from t.order_id or o.client_request_id is distinct from t.request_id
   or o.amount_minor is distinct from t.amount_minor or o.plan_id is distinct from t.plan_id
   or o.duration_days is distinct from t.duration_days or c.duration_days is distinct from t.duration_days
   or o.status<>'paid' or o.verification_status<>'verified' or o.webhook_status<>'processed' or o.replaced_by is not null
   or o.provider_order_id is distinct from c.provider_order_id or o.provider_payment_id is distinct from c.provider_payment_id
   or o.paid_at is distinct from c.paid_at or c.paid_at>as_of
   or o.finalized_version_id is distinct from c.version_id or o.finalized_published_at is null
   or c.expires_at is distinct from c.starts_at+make_interval(hours=>c.duration_days*24)
   then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   select count(distinct e.provider_payment_id)::int,
     coalesce(bool_or(e.provider_payment_id=c.provider_payment_id and e.processing_status='processed' and e.processed_at<=as_of and e.event_created_at<=as_of),false)
   into captures,exact_capture from private.site_test_payment_webhook_events e
    where e.order_id=o.id and e.verification_source in ('webhook','checkout_api','reconciliation_api') and e.processing_status in ('received','processed');
   if captures<>1 or not exact_capture then raise exception 'commercial_upgrade_source_evidence_invalid' using errcode='55000'; end if;
   -- Review-only: provider inventory and dispute completeness are not established.
   -- Do not credit a known refund or a payment flagged for reconciliation.
   -- Serialize with the existing verified-refund recorder for each source order.
   perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
   if exists(select 1 from private.site_customer_support_tickets k where k.owner_user_id=actor and k.test_refund_payment_id=c.provider_payment_id)
   or exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=c.order_id)
   then raise exception 'commercial_upgrade_refund_review_required' using errcode='55000'; end if;
   if c.duration_days>=r.target_days then raise exception 'commercial_upgrade_target_not_longer';end if;
   piece:=private.commercial_test_upgrade_segment_credit(t.amount_minor,c.starts_at,c.expires_at,as_of);
   credit:=credit+piece;
   segments:=segments||jsonb_build_array(jsonb_build_object('order_id',c.order_id,'amount_minor',t.amount_minor,
     'starts_at',c.starts_at,'expires_at',c.expires_at,'unused_credit_minor',piece));
   -- Previous purchased segment only contributes if it has not ended.
   -- A null prior link with a future start can be unused free trial time, never cash credit.
   exit when c.starts_at<=as_of or c.prior_provider_order_id is null;
   if c.prior_expires_at is distinct from c.starts_at then raise exception 'commercial_upgrade_period_chain_invalid' using errcode='55000'; end if;
   provider:=c.prior_provider_order_id;
   expected_end:=c.starts_at;
 end loop;
 if seen[1] is distinct from r.source_order_id or segments is distinct from r.review->'credit_segments'
 or credit<>r.credit_minor or credit<=0 or credit>=price.standard_minor or price.standard_minor-credit<>cp.amount_minor
 then raise exception 'commercial_upgrade_frozen_credit_mismatch';end if;
 target_end:=cp.provider_captured_at+make_interval(hours=>r.target_days*24);
 if target_end<=b.billing_period_end then raise exception 'commercial_upgrade_would_not_extend_access';end if;
 return jsonb_build_object('reservation_id',r.id,'account_id',actor,'project_id',r.project_id,
 'source_order_id',r.source_order_id,'provider_order_id',po.provider_order_id,'provider_payment_id',cp.provider_payment_id,
 'target_amount_minor',r.target_amount_minor,'credit_minor',credit,'captured_minor',cp.amount_minor,
 'credit_segments',segments,'target_expires_at',target_end,'commission_minor',0,
 'requires_external_refund_dispute_verification',true,'settlement_authorized',false);
end $$;
revoke all on function private.commercial_test_validate_upgrade_capture(uuid) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-upgrade-credit-ledger.sql blob 814ebe6e3c8f52831074fd1d23a752c775b7e5a0
-- Uninstalled Testing001 candidate. Depends on commercial-test-upgrade-capture-preflight.
-- Immutable accounting foundation ONLY. The future finalizer must stage these
-- records in the SAME transaction as the guarded billing transition and resolution.
-- There is deliberately no public RPC, grant, release toggle, external clearance,
-- entitlement writer, or consumer of these records. Do not install independently.
create table private.commercial_test_upgrade_settlements(
 reservation_id uuid primary key references private.commercial_test_upgrade_captures(reservation_id),
 account_id uuid not null, project_id uuid not null, package_id text not null,
 source_order_id uuid not null references private.commercial_test_settlements(order_id),
 target_days integer not null check(target_days in(90,365)),
 target_revision integer not null check(target_revision>0),
 target_amount_minor integer not null check(target_amount_minor between 50000 and 10000000),
 consumed_credit_minor integer not null check(consumed_credit_minor>0),
 captured_minor integer not null check(captured_minor>0),
 provider_order_id text not null unique, provider_payment_id text not null unique,
 currency text not null check(currency='INR'),
 starts_at timestamptz not null, expires_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 check(target_amount_minor=consumed_credit_minor+captured_minor),
 check(isfinite(starts_at) and isfinite(expires_at) and expires_at=starts_at+make_interval(hours=>target_days*24)),
 foreign key(package_id,target_days,target_revision) references private.commercial_price_revisions(package_id,days,revision)
);
create table private.commercial_test_upgrade_credit_consumptions(
 source_order_id uuid primary key references private.commercial_test_settlements(order_id),
 reservation_id uuid not null references private.commercial_test_upgrade_settlements(reservation_id),
 ordinal integer not null check(ordinal between 1 and 32),
 source_amount_minor integer not null check(source_amount_minor>0),
 source_starts_at timestamptz not null, source_expires_at timestamptz not null,
 credit_minor integer not null check(credit_minor between 0 and source_amount_minor),
 check(isfinite(source_starts_at) and isfinite(source_expires_at) and source_expires_at>source_starts_at),
 unique(reservation_id,ordinal)
);
-- Even a zero-rounded segment is retired: it belongs to the replaced chain.
alter table private.commercial_test_upgrade_settlements enable row level security;
alter table private.commercial_test_upgrade_credit_consumptions enable row level security;
revoke all on private.commercial_test_upgrade_settlements,private.commercial_test_upgrade_credit_consumptions from public,anon,authenticated,service_role;
create trigger commercial_upgrade_settlement_immutable before update or delete
 on private.commercial_test_upgrade_settlements for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_credit_immutable before update or delete
 on private.commercial_test_upgrade_credit_consumptions for each row execute function private.commercial_test_immutable_evidence();

-- Backstop direct inserts as well as the private staging function. The preflight
-- obtains the owner, project and source-refund locks and revalidates the frozen quote.
create function private.commercial_test_guard_upgrade_settlement_insert()
returns trigger language plpgsql security definer set search_path='' as $$
declare q jsonb; r private.commercial_test_upgrade_reservations%rowtype;
 cp private.commercial_test_upgrade_captures%rowtype;
begin
 q:=private.commercial_test_validate_upgrade_capture(new.reservation_id);
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 if (new.account_id,new.project_id,new.package_id,new.source_order_id,new.target_days,new.target_revision,new.target_amount_minor,new.consumed_credit_minor,new.captured_minor,new.provider_order_id,new.provider_payment_id,new.currency,new.starts_at,new.expires_at)
 is distinct from (r.account_id,r.project_id,r.package_id,r.source_order_id,r.target_days,r.target_revision,r.target_amount_minor,(q->>'credit_minor')::integer,cp.amount_minor,q->>'provider_order_id',q->>'provider_payment_id','INR'::text,cp.provider_captured_at,(q->>'target_expires_at')::timestamptz)
 then raise exception 'commercial_upgrade_settlement_mismatch' using errcode='23514';end if;
 new.recorded_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_settlement_insert() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_settlement_guard before insert on private.commercial_test_upgrade_settlements
 for each row execute function private.commercial_test_guard_upgrade_settlement_insert();

-- Deferred consistency prevents partial ledger writes or extra credit segments
-- even if a future privileged writer does not use the staging helper.
create function private.commercial_test_assert_upgrade_ledger_complete(p_reservation uuid)
returns void language plpgsql security definer set search_path='' as $$
declare s private.commercial_test_upgrade_settlements%rowtype;
 r private.commercial_test_upgrade_reservations%rowtype; segments jsonb; total bigint; n integer; first_source uuid;
begin
 select * into strict s from private.commercial_test_upgrade_settlements where reservation_id=p_reservation;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 select coalesce(jsonb_agg(jsonb_build_object('order_id',c.source_order_id,'amount_minor',c.source_amount_minor,
 'starts_at',c.source_starts_at,'expires_at',c.source_expires_at,'unused_credit_minor',c.credit_minor) order by c.ordinal),'[]'::jsonb),
 coalesce(sum(c.credit_minor),0),count(*)::integer into segments,total,n
 from private.commercial_test_upgrade_credit_consumptions c where c.reservation_id=p_reservation;
 select source_order_id into first_source from private.commercial_test_upgrade_credit_consumptions where reservation_id=p_reservation and ordinal=1;
 if n not between 1 and 32 or total<>s.consumed_credit_minor or total<>r.credit_minor
 or first_source is distinct from s.source_order_id or segments is distinct from r.review->'credit_segments'
 or exists(select 1 from generate_series(1,n) k where not exists(select 1 from private.commercial_test_upgrade_credit_consumptions c where c.reservation_id=p_reservation and c.ordinal=k))
 then raise exception 'commercial_upgrade_ledger_incomplete' using errcode='23514';end if;
end $$;
revoke all on function private.commercial_test_assert_upgrade_ledger_complete(uuid) from public,anon,authenticated,service_role;
create function private.commercial_test_upgrade_ledger_constraint()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform private.commercial_test_assert_upgrade_ledger_complete(new.reservation_id);
 return null;
end $$;
revoke all on function private.commercial_test_upgrade_ledger_constraint() from public,anon,authenticated,service_role;
create constraint trigger commercial_upgrade_settlement_complete after insert on private.commercial_test_upgrade_settlements
 deferrable initially deferred for each row execute function private.commercial_test_upgrade_ledger_constraint();
create constraint trigger commercial_upgrade_credit_complete after insert on private.commercial_test_upgrade_credit_consumptions
 deferrable initially deferred for each row execute function private.commercial_test_upgrade_ledger_constraint();

-- No caller-supplied amount, provider identifier, or credit list. This helper
-- is internal to a future atomic finalizer; replay reads the immutable ledger
-- and never issues a payment, extends time, or authorizes settlement.
create function private.commercial_test_stage_upgrade_ledger(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
 s private.commercial_test_upgrade_settlements%rowtype; cp private.commercial_test_upgrade_captures%rowtype;
 po private.commercial_test_upgrade_provider_orders%rowtype; replay boolean;
begin
 if p_reservation is null or current_setting('transaction_isolation')<>'read committed'
 then raise exception 'commercial_upgrade_ledger_request_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 select * into s from private.commercial_test_upgrade_settlements where reservation_id=r.id;
 replay:=found;
 if not replay then
  select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
  select * into strict po from private.commercial_test_upgrade_provider_orders where reservation_id=r.id;
  insert into private.commercial_test_upgrade_settlements(reservation_id,account_id,project_id,package_id,source_order_id,target_days,target_revision,target_amount_minor,consumed_credit_minor,captured_minor,provider_order_id,provider_payment_id,currency,starts_at,expires_at)
  values(r.id,r.account_id,r.project_id,r.package_id,r.source_order_id,r.target_days,r.target_revision,r.target_amount_minor,r.credit_minor,cp.amount_minor,po.provider_order_id,cp.provider_payment_id,cp.currency,cp.provider_captured_at,cp.provider_captured_at+make_interval(hours=>r.target_days*24)) returning * into s;
  insert into private.commercial_test_upgrade_credit_consumptions(source_order_id,reservation_id,ordinal,source_amount_minor,source_starts_at,source_expires_at,credit_minor)
  select (x->>'order_id')::uuid,r.id,ord::integer,(x->>'amount_minor')::integer,(x->>'starts_at')::timestamptz,(x->>'expires_at')::timestamptz,(x->>'unused_credit_minor')::integer
  from jsonb_array_elements(r.review->'credit_segments') with ordinality as a(x,ord);
 end if;
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 return jsonb_build_object('reservation_id',s.reservation_id,'ledger_staged',true,'duplicate',replay,
 'target_amount_minor',s.target_amount_minor,'consumed_credit_minor',s.consumed_credit_minor,'captured_minor',s.captured_minor,
 'expires_at',s.expires_at,'settlement_authorized',false,'commission_minor',0);
end $$;
revoke all on function private.commercial_test_stage_upgrade_ledger(uuid) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-upgrade-activation.sql blob ebc67c861d4af9512d63761570ccfd616b78fdca
-- Uninstalled Testing001 candidate. Requires the captured-credit preflight and credit ledger.
-- No grants or provider adapter. Keep this gate disabled until all renewal, history,
-- refund/dispute, recovery and independent concurrency paths pass. Never fabricate clearance.
create table private.commercial_test_upgrade_activation_release(
 singleton boolean primary key check(singleton), enabled boolean not null default false);
insert into private.commercial_test_upgrade_activation_release values(true,false);
create table private.commercial_test_upgrade_clearances(
 id uuid primary key default gen_random_uuid(),
 reservation_id uuid not null references private.commercial_test_upgrade_captures(reservation_id),
 verified_at timestamptz not null check(isfinite(verified_at)),
 facts jsonb not null check(jsonb_typeof(facts)='array'),
 evidence_digest text not null check(evidence_digest ~ '^[0-9a-f]{64}$')
);
-- Each clearance is an immutable trusted-adapter attestation of fresh provider facts.
-- Multiple snapshots allow a stale clearance to be replaced without editing history.
-- The digest identifies archived independent evidence; it does not verify that evidence.
create index commercial_upgrade_clearance_reservation_idx on private.commercial_test_upgrade_clearances(reservation_id,verified_at);
create table private.commercial_test_upgrade_activations(
 reservation_id uuid primary key references private.commercial_test_upgrade_settlements(reservation_id),
 clearance_id uuid not null unique references private.commercial_test_upgrade_clearances(id),
 activated_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_upgrade_activation_release enable row level security;
alter table private.commercial_test_upgrade_clearances enable row level security;
alter table private.commercial_test_upgrade_activations enable row level security;
revoke all on private.commercial_test_upgrade_activation_release,private.commercial_test_upgrade_clearances,private.commercial_test_upgrade_activations from public,anon,authenticated,service_role;
create trigger commercial_upgrade_clearance_immutable before update or delete on private.commercial_test_upgrade_clearances for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_activation_immutable before update or delete on private.commercial_test_upgrade_activations for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_require_upgrade_clearance(p_reservation uuid,p_clearance uuid)
returns void language plpgsql security definer set search_path='' as $$
declare e private.commercial_test_upgrade_clearances%rowtype; r private.commercial_test_upgrade_reservations%rowtype; cp private.commercial_test_upgrade_captures%rowtype; expected jsonb; received jsonb;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 select * into e from private.commercial_test_upgrade_clearances where id=p_clearance and reservation_id=r.id;
 if not found or e.verified_at<cp.verified_at or e.verified_at>clock_timestamp() or e.verified_at<clock_timestamp()-interval '2 minutes'
 then raise exception 'commercial_upgrade_clearance_unavailable';end if;
 -- Compare every credited source plus the captured difference, including exact
 -- amount/currency/order/payment identity and independently complete inventories.
 select jsonb_agg(jsonb_build_object('provider_order_id',x.provider_order_id,'provider_payment_id',x.provider_payment_id,
 'captured_minor',x.amount_minor,'currency','INR','mode','test','refunded_minor',0,'pending_refunds',0,
 'open_disputes',0,'refund_inventory_complete',true,'dispute_inventory_complete',true) order by x.provider_payment_id)
 into expected from (
  select s.provider_order_id,s.provider_payment_id,t.amount_minor from jsonb_array_elements(r.review->'credit_segments') a(x)
  join private.commercial_test_settlements s on s.order_id=(a.x->>'order_id')::uuid
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  union all
  select po.provider_order_id,cp.provider_payment_id,cp.amount_minor from private.commercial_test_upgrade_provider_orders po where po.reservation_id=r.id
 ) x;
 select jsonb_agg(a.x order by a.x->>'provider_payment_id') into received from jsonb_array_elements(e.facts) a(x);
 if expected is null or received is distinct from expected or jsonb_array_length(expected)<>jsonb_array_length(r.review->'credit_segments')+1
 then raise exception 'commercial_upgrade_clearance_mismatch';end if;
end $$;
revoke all on function private.commercial_test_require_upgrade_clearance(uuid,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_billing_matches_upgrade(b public.site_billing_accounts)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.commercial_test_upgrade_settlements s
 join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
 join private.commercial_test_upgrade_captures c on c.reservation_id=s.reservation_id
 join private.commercial_test_upgrade_provider_orders o on o.reservation_id=s.reservation_id
 where b.pricing_version='bmw-commercial-test-v1' and b.project_id=s.project_id and b.owner_user_id=s.account_id
 and b.billing_plan_id=case when s.target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end
 and b.amount_minor=s.target_amount_minor and b.currency=s.currency and s.currency='INR'
 and b.razorpay_order_id=s.provider_order_id and b.razorpay_payment_id=s.provider_payment_id
 and b.billing_period_start=s.starts_at and b.billing_period_end=s.expires_at and b.last_payment_at=s.starts_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and c.provider_payment_id=s.provider_payment_id and o.provider_order_id=s.provider_order_id
 and c.amount_minor=s.captured_minor and o.amount_minor=s.captured_minor and c.currency=s.currency and o.currency=s.currency
 and c.provider_captured_at=s.starts_at);
$$;
revoke all on function private.commercial_test_billing_matches_upgrade(public.site_billing_accounts) from public,anon,authenticated,service_role;

create or replace function private.commercial_test_billing_matches_settlement(b public.site_billing_accounts)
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
   and o.replaced_by is null
   and not exists(select 1 from private.commercial_test_upgrade_credit_consumptions c
      join private.commercial_test_upgrade_activations a on a.reservation_id=c.reservation_id
      where c.source_order_id=s.order_id))
 or private.commercial_test_billing_matches_upgrade(b);
$$;
revoke all on function private.commercial_test_billing_matches_settlement(public.site_billing_accounts) from public,anon,authenticated,service_role;
create or replace function private.commercial_test_has_verified_capture(p_project uuid,p_owner uuid,p_at timestamptz)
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
      and e.processed_at<=p_at and e.event_created_at<=p_at and e.verification_source in ('webhook','checkout_api','reconciliation_api')))
 or exists(select 1 from public.site_billing_accounts b
   join private.commercial_test_upgrade_settlements s on s.project_id=b.project_id and s.account_id=b.owner_user_id
   join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
   join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
   join public.site_versions v on v.id=pub.version_id and v.project_id=pub.project_id and v.owner_user_id=pub.owner_user_id and v.package_id=s.package_id
   where b.project_id=p_project and b.owner_user_id=p_owner and s.starts_at<=p_at and a.activated_at<=p_at
   and private.commercial_test_billing_matches_upgrade(b)
   and b.razorpay_order_id=s.provider_order_id and b.razorpay_payment_id=s.provider_payment_id);
$$;
revoke all on function private.commercial_test_has_verified_capture(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- A receipt is authorized only under the same source locks and with fresh evidence.
create function private.commercial_test_guard_upgrade_activation()
returns trigger language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform 1 from private.commercial_test_upgrade_activation_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_activation_disabled';end if;
 if not exists(select 1 from auth.users u where u.id=r.account_id and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'account_unavailable' using errcode='42501';end if;
 perform private.commercial_test_validate_upgrade_capture(r.id);
 perform private.commercial_test_require_upgrade_clearance(r.id,new.clearance_id);
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 new.activated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_activation() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_activation_guard before insert on private.commercial_test_upgrade_activations
 for each row execute function private.commercial_test_guard_upgrade_activation();

-- Header, credit and billing must commit together; a staged ledger alone is invalid
-- once this candidate is present. Deferred checks also cover direct privileged writes.
create function private.commercial_test_assert_upgrade_activation_complete()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from private.commercial_test_upgrade_settlements s join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
 join public.site_billing_accounts b on b.project_id=s.project_id and b.owner_user_id=s.account_id
 where s.reservation_id=new.reservation_id and private.commercial_test_billing_matches_upgrade(b)
 and b.razorpay_order_id=s.provider_order_id and b.razorpay_payment_id=s.provider_payment_id and b.billing_status='active')
 then raise exception 'commercial_upgrade_activation_incomplete' using errcode='23514';end if;
 return null;
end $$;
revoke all on function private.commercial_test_assert_upgrade_activation_complete() from public,anon,authenticated,service_role;
create constraint trigger commercial_upgrade_ledger_requires_activation after insert on private.commercial_test_upgrade_settlements
 deferrable initially deferred for each row execute function private.commercial_test_assert_upgrade_activation_complete();
create constraint trigger commercial_upgrade_receipt_requires_billing after insert on private.commercial_test_upgrade_activations
 deferrable initially deferred for each row execute function private.commercial_test_assert_upgrade_activation_complete();

-- Internal candidate; do not grant. No new network calls, no publication content
-- mutation, no repeat commission, no quarantine release until recovery is integrated.
create function private.commercial_test_activate_upgrade(p_reservation uuid,p_clearance uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype; s private.commercial_test_upgrade_settlements%rowtype;
 a private.commercial_test_upgrade_activations%rowtype; replay boolean;
begin
 if p_reservation is null or p_clearance is null or current_setting('transaction_isolation')<>'read committed'
 then raise exception 'commercial_upgrade_activation_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 select * into a from private.commercial_test_upgrade_activations where reservation_id=r.id;
 replay:=found;
 if replay then
  if a.clearance_id is distinct from p_clearance then raise exception 'commercial_upgrade_activation_replay_conflict';end if;
 else
  perform 1 from private.commercial_test_upgrade_activation_release where singleton and enabled for share;
  if not found then raise exception 'commercial_upgrade_activation_disabled';end if;
  perform private.commercial_test_require_upgrade_clearance(r.id,p_clearance);
  perform private.commercial_test_stage_upgrade_ledger(r.id);
  insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id) values(r.id,p_clearance) returning * into a;
  select * into strict s from private.commercial_test_upgrade_settlements where reservation_id=r.id;
  update public.site_billing_accounts b set billing_status='active',amount_minor=s.target_amount_minor,currency=s.currency,
   pricing_version='bmw-commercial-test-v1',billing_plan_id=case when s.target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end,
   razorpay_order_id=s.provider_order_id,razorpay_payment_id=s.provider_payment_id,
   razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,
   billing_period_start=s.starts_at,billing_period_end=s.expires_at,last_payment_at=s.starts_at,
   grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,updated_at=clock_timestamp()
   where b.project_id=s.project_id and b.owner_user_id=s.account_id;
  if not found then raise exception 'commercial_upgrade_activation_billing_missing';end if;
 end if;
 select * into strict s from private.commercial_test_upgrade_settlements where reservation_id=r.id;
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 return jsonb_build_object('reservation_id',r.id,'activated',true,'duplicate',replay,'activated_at',a.activated_at,
 'captured_minor',s.captured_minor,'consumed_credit_minor',s.consumed_credit_minor,'target_amount_minor',s.target_amount_minor,
 'expires_at',s.expires_at,'commission_minor',0,'recovery_release_pending',true);
end $$;
revoke all on function private.commercial_test_activate_upgrade(uuid,uuid) from public,anon,authenticated,service_role;

-- Preserve the current ordinary/complimentary entitlement reader; recognize
-- an activated upgrade as the new paid period rather than returning zero rows.
create function private.commercial_test_paid_coverage_start(b public.site_billing_accounts)
returns timestamptz language sql stable security definer set search_path='' as $$
 select case when private.commercial_test_billing_matches_upgrade(b) then
  (select s.starts_at from private.commercial_test_upgrade_settlements s
   where s.project_id=b.project_id and s.account_id=b.owner_user_id and s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id)
 else (select s.coverage_starts_at from private.commercial_test_settlements s
   where s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id
   and private.commercial_test_billing_matches_settlement(b)) end;
$$;
revoke all on function private.commercial_test_paid_coverage_start(public.site_billing_accounts) from public,anon,authenticated,service_role;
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
     return query select 'active'::text,'paid'::text,private.commercial_test_paid_coverage_start(b),b.billing_period_end
     where private.commercial_test_paid_coverage_start(b) is not null;
   else
     return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end;
   end if;
   return;
 end if;
 if exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner and x.project_id=p_project_id) then
   return query select 'active'::text,'complimentary'::text,min(t.starts_at),(select max(z.expires_at) from private.commercial_test_access_periods z where z.pass_id=c.pass_id)
    from private.commercial_test_access_claims c join private.commercial_test_access_periods t on t.pass_id=c.pass_id
    where c.account_id=v_owner and c.project_id=p_project_id and t.starts_at<=v_now and t.expires_at>v_now
    and private.commercial_test_has_access_pass(v_owner,p_project_id,c.package_id,v_now) group by c.pass_id having count(*)>0;
   if found then return;end if;
   if exists(select 1 from private.commercial_test_access_claims c where c.account_id=v_owner and c.project_id=p_project_id
     and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
     and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id))
    and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
     return query select 'eligible'::text,'complimentary'::text,null::timestamptz,null::timestamptz;return;
   end if;
 end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner) and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;

-- SOURCE: supabase/proposals/commercial-test-upgrade-history.sql blob 35fb48e92c0cd0078eb1f9e6e13a13b770e9818a
-- Uninstalled candidate after commercial-test-upgrade-activation.sql.
-- Preserve existing API shape and pagination; add distinct commercial_upgrade lane.
-- Quoted/captured/recorded amounts are difference cash, not full target value.
-- Submission is not payment; captured evidence is not fulfillment.
create or replace function public.get_my_commercial_test_billing_history(
 p_project_id uuid default null,
 p_limit integer default 50,
 p_before_created_at timestamptz default null,
 p_before_order_id uuid default null,
 p_before_lane text default null
) returns table(
 project_id uuid, order_id uuid, source_lane text, order_kind text,
 plan_id text, quoted_amount_minor integer, captured_amount_minor integer,
 recorded_paid_amount_minor integer, currency text, duration_days integer,
 order_status text, payment_status text, price_reason text,
 receipt_reference text, provider_order_reference_masked text, provider_payment_reference_masked text,
 order_created_at timestamptz, provider_order_created_at timestamptz,
 first_verified_event_at timestamptz, fulfilled_at timestamptz,
 purchased_starts_at timestamptz, purchased_expires_at timestamptz,
 period_source text, is_current_billing_order boolean,
 refund_review_status text, capture_count integer
) language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 at_time timestamptz:=statement_timestamp();
 page_size int:=least(greatest(coalesce(p_limit,50),1),100);
begin
 if actor is null or not coalesce(private.is_active_account(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_project_id is not null and not exists(
   select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=actor
 ) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 if (p_before_created_at is null)::int+(p_before_order_id is null)::int+(p_before_lane is null)::int not in (0,3)
   or (p_before_lane is not null and p_before_lane not in ('test_base','test_upgrade','legacy_publishing','commercial_upgrade')) then
   raise exception 'invalid_billing_history_cursor' using errcode='22023';
 end if;

 return query
 with orders as (
   select o.project_id,o.id,'test_base'::text lane,'publishing'::text kind,o.plan_id,
     o.amount_minor,o.currency,o.duration_days,o.status,o.receipt,o.provider_order_id,o.provider_payment_id,
     o.created_at,o.provider_order_created_at,o.paid_at,o.verification_status,o.webhook_status,
     o.commercial_terms_id,o.replaced_by,o.finalized_version_id
   from private.site_test_payment_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   union all
   select o.project_id,o.id,'test_upgrade','upgrade',o.target_plan_id,o.amount_due_minor::integer,'INR',
     o.target_duration_days,o.status,o.receipt,o.provider_order_id,o.provider_payment_id,
     o.created_at,null::timestamptz,o.paid_at,null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.site_test_payment_upgrade_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   union all
   select r.project_id,r.id,'commercial_upgrade','upgrade',
     case when r.target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end,
     r.amount_due_minor,'INR',r.target_days,
     case when a.reservation_id is not null then 'paid' when po.reservation_id is not null then 'created' else 'provider_unknown' end,
     r.id::text,po.provider_order_id,cp.provider_payment_id,
     i.recorded_at,po.recorded_at,a.activated_at,null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.commercial_test_upgrade_submission_intents i
   join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id
   join public.site_projects p on p.id=r.project_id and p.owner_user_id=actor
   left join private.commercial_test_upgrade_provider_orders po on po.reservation_id=r.id
   left join private.commercial_test_upgrade_captures cp on cp.reservation_id=r.id
   left join private.commercial_test_upgrade_activations a on a.reservation_id=r.id
   where r.account_id=actor and (p_project_id is null or r.project_id=p_project_id)
   union all
   select o.project_id,o.id,'legacy_publishing','publishing',o.plan_id,o.amount_minor,o.currency,o.duration_days,
     o.status,o.receipt,o.provider_order_id,o.provider_payment_id,o.created_at,o.provider_order_created_at,o.paid_at,
     null::text,null::text,null::uuid,null::uuid,null::uuid
   from private.site_publishing_orders o
   join public.site_projects p on p.id=o.project_id and p.owner_user_id=actor
   where o.owner_user_id=actor and (p_project_id is null or o.project_id=p_project_id)
   -- Suppress only an exact historical mirror, not conflicting financial facts.
   and not exists(select 1 from private.site_test_payment_orders x
      where x.owner_user_id=actor and x.project_id=o.project_id and x.commercial_terms_id is null
       and (x.id=o.id or (x.provider_order_id is not null and x.provider_order_id=o.provider_order_id))
       and x.provider_order_id is not distinct from o.provider_order_id
       and x.provider_payment_id is not distinct from o.provider_payment_id
       and x.plan_id=o.plan_id and x.amount_minor=o.amount_minor and x.currency=o.currency
       and x.duration_days=o.duration_days and x.status=o.status and x.paid_at is not distinct from o.paid_at)
 ), page as (
   select x.* from orders x
   where p_before_created_at is null or
    (x.created_at,x.id,x.lane)<(p_before_created_at,p_before_order_id,p_before_lane)
   order by x.created_at desc,x.id desc,x.lane desc limit page_size
 ), facts as (
   select x.*,t.price_reason as frozen_reason,
     coalesce(s.starts_at,us.starts_at) as frozen_start,coalesce(s.expires_at,us.expires_at) as frozen_end,
     coalesce(x.lane='commercial_upgrade' and ua.reservation_id=x.id and ua.activated_at=x.paid_at
       and us.reservation_id=x.id and us.project_id=x.project_id and us.account_id=actor
       and us.captured_minor=x.amount_minor and us.currency=x.currency and us.target_days=x.duration_days
       and us.provider_order_id=x.provider_order_id and us.provider_payment_id=x.provider_payment_id
       and us.expires_at=us.starts_at+make_interval(hours=>x.duration_days*24),false) as upgrade_match,
     (x.lane='test_base' and x.commercial_terms_id=x.id and t.order_id=x.id
        and t.account_id=actor and t.project_id=x.project_id and t.payment_mode='test'
        and t.plan_id=x.plan_id and t.amount_minor=x.amount_minor and t.currency=x.currency
        and t.duration_days=x.duration_days) as commercial_terms_match,
     (s.order_id=x.id and s.provider_order_id=x.provider_order_id
       and s.provider_payment_id=x.provider_payment_id and s.paid_at=x.paid_at
       and s.version_id=x.finalized_version_id and s.duration_days=x.duration_days
       and s.expires_at=s.starts_at+make_interval(hours=>x.duration_days*24)) as settlement_match,
     ev.n as captures,ev.event_at,ev.processed_match,ev.payment_ref,ev.review_status,
     b.billing_period_start as current_start,b.billing_period_end as current_end,
     coalesce(b.razorpay_order_id=x.provider_order_id and b.razorpay_payment_id=x.provider_payment_id
       and b.billing_plan_id=x.plan_id and b.currency=x.currency
       and b.last_payment_at=case when x.lane='commercial_upgrade' then us.starts_at else x.paid_at end
       and x.status='paid' and x.paid_at is not null
       and (x.lane='test_upgrade' or (x.lane='commercial_upgrade' and b.amount_minor=us.target_amount_minor) or (x.lane<>'commercial_upgrade' and b.amount_minor=x.amount_minor)),false) as current_order,
     case when b.project_id is null then false else private.test_billing_has_verified_capture(b.project_id,b.owner_user_id,at_time) end as current_test_proof
   from page x
   left join private.commercial_test_order_terms t on x.lane='test_base' and t.order_id=x.commercial_terms_id
   left join private.commercial_test_settlements s on x.lane='test_base' and s.order_id=t.order_id
   left join private.commercial_test_upgrade_settlements us on x.lane='commercial_upgrade' and us.reservation_id=x.id
   left join private.commercial_test_upgrade_activations ua on x.lane='commercial_upgrade' and ua.reservation_id=x.id
   left join public.site_billing_accounts b on b.project_id=x.project_id and b.owner_user_id=actor
   left join lateral (
      select count(distinct e.payment_id)::int as n,min(e.event_at) as event_at,
       coalesce(bool_or(e.payment_id=x.provider_payment_id and e.processed_at is not null and e.processed_at<=at_time and e.state='processed'),false) as processed_match,
       case when count(distinct e.payment_id)=1 then min(e.payment_id) end as payment_ref,
       case when coalesce(bool_or(k.status in ('new','in_progress')),false) then 'open'
            when coalesce(bool_or(k.status in ('resolved','closed')),false) then 'closed'
            else null end as review_status
      from (
         select e.provider_payment_id as payment_id,e.event_created_at as event_at,e.processed_at,e.processing_status as state
          from private.site_test_payment_webhook_events e
          where x.lane='test_base' and e.order_id=x.id
            and e.received_at<=at_time and e.event_created_at<=at_time
            and e.verification_source in ('webhook','checkout_api','reconciliation_api')
            and e.processing_status in ('received','processed')
         union all
         select e.provider_payment_id,e.event_created_at,e.processed_at,e.processing_status
          from private.site_test_payment_upgrade_webhook_events e
          where x.lane='test_upgrade' and e.upgrade_order_id=x.id
            and e.created_at<=at_time and e.event_created_at<=at_time
            and e.verification_source in ('webhook','checkout_api','reconciliation_api')
            and e.processing_status in ('received','processed')
         union all
         select cp.provider_payment_id,cp.verified_at,ua.activated_at,
            case when ua.reservation_id is not null then 'processed' else 'received' end
          from private.commercial_test_upgrade_captures cp
          join private.commercial_test_upgrade_provider_orders po on po.reservation_id=cp.reservation_id
          left join private.commercial_test_upgrade_activations ua on ua.reservation_id=cp.reservation_id
          where x.lane='commercial_upgrade' and cp.reservation_id=x.id and cp.verified_at<=at_time
            and cp.amount_minor=x.amount_minor and po.amount_minor=x.amount_minor
            and cp.currency=x.currency and po.currency=x.currency and po.provider_order_id=x.provider_order_id
            and cp.provider_payment_id=x.provider_payment_id
      ) e left join private.site_customer_support_tickets k
          on k.test_refund_payment_id=e.payment_id and k.owner_user_id=actor and k.project_id=x.project_id
   ) ev on true
 ), verified as (
   select f.*,
    coalesce(f.lane in ('test_base','test_upgrade','commercial_upgrade') and f.status='paid'
      and f.paid_at<=at_time and f.captures=1 and f.processed_match
      and f.provider_order_id is not null and f.provider_payment_id is not null and f.currency='INR'
      and (f.lane='test_upgrade' or (f.lane='commercial_upgrade' and f.upgrade_match) or (f.lane='test_base' and f.verification_status='verified' and f.webhook_status='processed'))
      and f.replaced_by is null
      and (f.commercial_terms_id is null or (f.commercial_terms_match and f.settlement_match)),false) as verified_paid
   from facts f
 )
 select v.project_id,v.id,v.lane,v.kind,v.plan_id,v.amount_minor,
   case when v.captures=1 and v.currency='INR'
     and (v.commercial_terms_id is null or v.commercial_terms_match) then v.amount_minor end,
   case when v.verified_paid or (v.lane='legacy_publishing' and v.status='paid' and v.paid_at<=at_time
      and v.provider_order_id is not null and v.provider_payment_id is not null) then v.amount_minor end,
   v.currency,v.duration_days,v.status,
   case
    when v.captures>1 or (v.commercial_terms_id is not null and not coalesce(v.commercial_terms_match,false)) then 'payment_review'
    when v.review_status is not null or (v.replaced_by is not null and v.captures>0) then 'refund_review'
    when v.verified_paid then 'paid'
    when v.captures=1 then 'captured_pending_fulfillment'
    when v.lane='legacy_publishing' and v.status='paid' and v.paid_at<=at_time
      and v.provider_order_id is not null and v.provider_payment_id is not null then 'historical_recorded_paid'
    when v.status='paid' then 'checking_payment'
    when v.status='failed' then 'failed'
    when v.status in ('requesting','provider_unknown') then 'checking_payment'
    when v.status='created' then 'awaiting_payment'
    else 'preparing'
   end,
   case when v.lane='commercial_upgrade' then 'upgrade' when v.commercial_terms_match then v.frozen_reason end,
   case when length(v.receipt)>12 then left(v.receipt,8)||'…'||right(v.receipt,4) else '…' end,
   case when v.provider_order_id is null then null when length(v.provider_order_id)>11 then left(v.provider_order_id,7)||'…'||right(v.provider_order_id,4) else '…' end,
   case when coalesce(v.provider_payment_id,v.payment_ref) is null then null
     when length(coalesce(v.provider_payment_id,v.payment_ref))>10 then
       left(coalesce(v.provider_payment_id,v.payment_ref),6)||'…'||right(coalesce(v.provider_payment_id,v.payment_ref),4)
     else '…' end,
   v.created_at,v.provider_order_created_at,v.event_at,
   case when v.verified_paid then v.paid_at end,
   case when v.verified_paid and (v.upgrade_match or (v.commercial_terms_match and v.settlement_match)) then v.frozen_start
        when v.verified_paid and v.current_order and v.current_test_proof then v.current_start end,
   case when v.verified_paid and (v.upgrade_match or (v.commercial_terms_match and v.settlement_match)) then v.frozen_end
        when v.verified_paid and v.current_order and v.current_test_proof then v.current_end end,
   case when v.verified_paid and (v.upgrade_match or (v.commercial_terms_match and v.settlement_match)) then 'frozen_settlement'
        when v.verified_paid and v.current_order and v.current_test_proof then 'verified_current_billing'
        else 'unavailable' end,
   v.current_order and v.current_test_proof and v.verified_paid,
   v.review_status,v.captures
 from verified v
 order by v.created_at desc,v.id desc,v.lane desc;
end $$;
revoke all on function public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text) to authenticated;

-- SOURCE: supabase/proposals/commercial-test-upgrade-recovery-renewal.sql blob 9bba80f28723913ef163a0d0034071c559a72ada
-- Uninstalled candidate after activation and upgrade history.
-- Only a committed activation receipt resolves the submission quarantine.
-- Unknown, captured-but-unfulfilled and late payments remain blocked indefinitely.
-- A second upgrade funded by an earlier upgrade still requires separate review/implementation.
create or replace function private.commercial_test_guard_upgrade_submission() returns trigger
language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if not exists(select 1 from public.site_projects p where p.id=r.project_id and p.owner_user_id=r.account_id)
 or r.expires_at<=clock_timestamp()
 or exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id)
 or exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations u on u.id=i.reservation_id where u.account_id=r.account_id and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=i.reservation_id))
 then raise exception 'commercial_upgrade_submission_not_eligible' using errcode='55000'; end if;
 new.recorded_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_submission() from public,anon,authenticated,service_role;
create or replace function private.commercial_test_assert_new_intent(
 p_owner uuid,p_project uuid,p_reservation uuid default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_bound_here boolean; v_has_history boolean;
begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
 end if;

 if exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id where r.account_id=p_owner and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=i.reservation_id)) then
   raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_upgrade_reservations u where u.account_id=p_owner and u.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=u.id) and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=u.id)) then
   raise exception 'commercial_existing_upgrade_reservation_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $$;
revoke all on function private.commercial_test_assert_new_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;
create or replace function private.commercial_test_upgrade_reservation_result(r private.commercial_test_upgrade_reservations)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('reservation_id',r.id,'project_id',r.project_id,'request_id',r.request_id,'target_days',r.target_days,'target_revision',r.target_revision,'target_amount_minor',r.target_amount_minor,'unused_credit_minor',r.credit_minor,'amount_due_minor',r.amount_due_minor,'currency','INR','expires_at',r.expires_at,
 'status',case when exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=r.id) then 'settled' when exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=r.id) then 'submission_pending'
 when exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=r.id) then 'cancelled'
 when r.expires_at<=statement_timestamp() then 'expired' else 'reserved' end,
 'reconciliation_required',exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=r.id) and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=r.id),
 'payment_enabled',false,'review_only',true,'requires_verified_refund_check',not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=r.id))
$$;
revoke all on function private.commercial_test_upgrade_reservation_result(private.commercial_test_upgrade_reservations) from public,anon,authenticated,service_role;
create or replace function public.commercial_test_my_upgrade_review_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();r private.commercial_test_upgrade_reservations%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select * into r from private.commercial_test_upgrade_reservations x where x.account_id=actor
 and exists(select 1 from public.site_projects p where p.id=x.project_id and p.owner_user_id=actor)
 and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=x.id)
 and (exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=x.id)
 or (x.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=x.id)))
 order by exists(select 1 from private.commercial_test_upgrade_submission_intents i where i.reservation_id=x.id) desc,x.created_at desc limit 1;
 if not found then return null;end if;
 return private.commercial_test_upgrade_reservation_result(r);
end $$;
revoke all on function public.commercial_test_my_upgrade_review_reservation() from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_my_upgrade_review_reservation() to authenticated;
-- Ordinary paid renewal retains already purchased upgrade coverage.
-- Never copy upgrade target value into a new cash settlement.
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
 if exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id where r.account_id=v_owner and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=i.reservation_id)) then raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000';end if;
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
     v_coverage_start:=private.commercial_test_paid_coverage_start(b);
     if v_coverage_start is null then raise exception 'commercial_renewal_prior_period_unavailable';end if;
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
 elsif v_state='complimentary' then
 -- No fabricated trial or legacy billing row. Paid time begins at verified capture.
 -- Keep the same published version and retain independently granted free coverage.
 if not v_commercial or b.project_id is not null or pub.version_id is null then raise exception 'access_paid_conversion_conflict';end if;
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at,prior_provider_order_id,prior_expires_at)
 values(o.id,o.provider_order_id,p_provider_payment_id,pub.version_id,o.duration_days,v_start,v_end,v_at,v_coverage_start,null,null);
 insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
 values(v_project,v_owner,'active',null,null,o.amount_minor,'INR',v_pricing,o.plan_id,o.provider_order_id,p_provider_payment_id,v_start,v_end,v_at);
 update public.site_publications x set is_published=true,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner and x.version_id=pub.version_id;
 if not found then raise exception 'access_paid_publication_restore_conflict';end if;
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

create or replace function private.commercial_test_activate_upgrade(p_reservation uuid,p_clearance uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype; s private.commercial_test_upgrade_settlements%rowtype;
 a private.commercial_test_upgrade_activations%rowtype; replay boolean;
begin
 if p_reservation is null or p_clearance is null or current_setting('transaction_isolation')<>'read committed'
 then raise exception 'commercial_upgrade_activation_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 select * into a from private.commercial_test_upgrade_activations where reservation_id=r.id;
 replay:=found;
 if replay then
  if a.clearance_id is distinct from p_clearance then raise exception 'commercial_upgrade_activation_replay_conflict';end if;
 else
  perform 1 from private.commercial_test_upgrade_activation_release where singleton and enabled for share;
  if not found then raise exception 'commercial_upgrade_activation_disabled';end if;
  perform private.commercial_test_require_upgrade_clearance(r.id,p_clearance);
  perform private.commercial_test_stage_upgrade_ledger(r.id);
  insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id) values(r.id,p_clearance) returning * into a;
  select * into strict s from private.commercial_test_upgrade_settlements where reservation_id=r.id;
  update public.site_billing_accounts b set billing_status='active',amount_minor=s.target_amount_minor,currency=s.currency,
   pricing_version='bmw-commercial-test-v1',billing_plan_id=case when s.target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end,
   razorpay_order_id=s.provider_order_id,razorpay_payment_id=s.provider_payment_id,
   razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,
   billing_period_start=s.starts_at,billing_period_end=s.expires_at,last_payment_at=s.starts_at,
   grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,updated_at=clock_timestamp()
   where b.project_id=s.project_id and b.owner_user_id=s.account_id;
  if not found then raise exception 'commercial_upgrade_activation_billing_missing';end if;
 end if;
 select * into strict s from private.commercial_test_upgrade_settlements where reservation_id=r.id;
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 return jsonb_build_object('reservation_id',r.id,'activated',true,'duplicate',replay,'activated_at',a.activated_at,
 'captured_minor',s.captured_minor,'consumed_credit_minor',s.consumed_credit_minor,'target_amount_minor',s.target_amount_minor,
 'expires_at',s.expires_at,'commission_minor',0,'recovery_release_pending',false);
end $$;
revoke all on function private.commercial_test_activate_upgrade(uuid,uuid) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-payout-simulation.sql blob 07f50d5fa26ec0d5bf20924cdd7780e9871f96f5
-- Private, Test Mode gross-basis accounting simulation ONLY.
-- Install after commercial-test-affiliate-candidates.sql, before enabling any commercial payouts.
-- This is deliberately not connected to existing payout RPCs, actual transfers, refund APIs,
-- or Live Mode. An authorized verified-event adapter and approved eligible basis are required.
-- Low-value Flex/exceptional captures and frozen premium rates use the same non-payable candidate evidence.
-- This widens only the simulation ledger; the ordinary catalogue and payout minimum remain unchanged.
create table private.commercial_test_commission_simulations(
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 affiliate_id uuid not null,
 captured_minor integer not null check(captured_minor between 1 and 10000000),
 rate_bps integer not null check(rate_bps between 100 and 5000),
 basis text not null check(basis='gross_test_simulation_v1'),
 recorded_at timestamptz not null,
 unique(order_id,affiliate_id)
);
create table private.commercial_test_refund_simulations(
 adjustment_id text primary key check(adjustment_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 order_id uuid not null references private.commercial_test_commission_simulations(order_id),
 provider_payment_id text not null check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor>0),
 observed_at timestamptz not null,
 recorded_at timestamptz not null,
 check(observed_at<=recorded_at)
);
create table private.commercial_test_payout_simulations(
 id uuid primary key default gen_random_uuid(),
 affiliate_id uuid not null,
 request_id uuid not null,
 amount_minor bigint not null check(amount_minor>=50000),
 commission_count bigint not null check(commission_count>0),
 refund_count bigint not null check(refund_count>=0),
 net_at_request bigint not null check(net_at_request>=amount_minor),
 already_recorded_minor bigint not null check(already_recorded_minor>=0),
 status text not null check(status in ('requested','reviewing','rejected','recorded_simulated')),
 requested_at timestamptz not null,
 resolved_at timestamptz,
 simulated_reference text unique,
 unique(affiliate_id,request_id),
 check((status in ('rejected','recorded_simulated'))=(resolved_at is not null)),
 check((status='recorded_simulated')=(simulated_reference is not null)),
 check(simulated_reference is null or simulated_reference ~ '^SIM-[A-Z0-9_-]{8,100}$'),
 check(amount_minor=net_at_request-already_recorded_minor)
);
create unique index commercial_test_one_simulated_payout on private.commercial_test_payout_simulations(affiliate_id)
 where status in ('requested','reviewing');
alter table private.commercial_test_commission_simulations enable row level security;
alter table private.commercial_test_refund_simulations enable row level security;
alter table private.commercial_test_payout_simulations enable row level security;
revoke all on private.commercial_test_commission_simulations,private.commercial_test_refund_simulations,private.commercial_test_payout_simulations from public,anon,authenticated,service_role;
create trigger commercial_test_commission_simulation_immutable before update or delete on private.commercial_test_commission_simulations
 for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_test_refund_simulation_immutable before update or delete on private.commercial_test_refund_simulations
 for each row execute function private.commercial_test_immutable_evidence();

-- Gross amount less cumulative refunded amount, then round down exactly once.
-- Never round each individual refund independently.
create view private.commercial_test_commission_simulation_balances with (security_invoker=true) as
 select c.order_id,c.affiliate_id,c.captured_minor,c.rate_bps,
 coalesce(r.refunded_minor,0) refunded_minor,
 c.captured_minor::bigint*c.rate_bps/10000 original_minor,
 (c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 net_minor,
 c.captured_minor::bigint*c.rate_bps/10000-(c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 reversed_minor,
 coalesce(r.refund_count,0) refund_count,
 coalesce(v.candidate_status='basis_and_refund_validation_required' and v.amount_minor=c.captured_minor and v.rate_bps=c.rate_bps and v.payable=false and v.gross_simulated_commission_minor=c.captured_minor::bigint*c.rate_bps/10000,false) evidence_clear
 from private.commercial_test_commission_simulations c
 left join private.commercial_test_affiliate_candidates v on v.order_id=c.order_id and v.affiliate_id=c.affiliate_id
 left join lateral (select sum(f.amount_minor) refunded_minor,count(*) refund_count
  from private.commercial_test_refund_simulations f where f.order_id=c.order_id) r on true;
revoke all on private.commercial_test_commission_simulation_balances from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_balance(p_affiliate uuid)
returns table(commission_count bigint,refund_count bigint,original_minor bigint,reversed_minor bigint,
 net_minor bigint,recorded_minor bigint,reserved_minor bigint,available_minor bigint,recovery_debt_minor bigint,review_required boolean)
language sql stable set search_path='' as $$
 with c as (select count(*) n,coalesce(sum(b.refund_count),0)::bigint refunds,
   coalesce(sum(b.original_minor),0)::bigint original,coalesce(sum(b.reversed_minor),0)::bigint reversed,
   coalesce(sum(b.net_minor),0)::bigint net,coalesce(bool_or(not b.evidence_clear),false) review
   from private.commercial_test_commission_simulation_balances b where b.affiliate_id=p_affiliate),
 p as (select coalesce(sum(x.amount_minor) filter(where x.status='recorded_simulated'),0)::bigint recorded,
   coalesce(sum(x.amount_minor) filter(where x.status in ('requested','reviewing')),0)::bigint reserved
   from private.commercial_test_payout_simulations x where x.affiliate_id=p_affiliate)
 select c.n,c.refunds,c.original,c.reversed,c.net,p.recorded,p.reserved,
  case when c.review then 0 else greatest(c.net-p.recorded-p.reserved,0) end,
  greatest(p.recorded-c.net,0),c.review
 from c cross join p
$$;
revoke all on function private.commercial_test_simulation_balance(uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_add_commission(p_order uuid)
returns boolean language plpgsql set search_path='' as $$
declare c record; existing private.commercial_test_commission_simulations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 select * into strict c from private.commercial_test_affiliate_candidates v where v.order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||c.affiliate_id::text,0));
 select * into existing from private.commercial_test_commission_simulations s where s.order_id=p_order;
 if found then
   if (existing.affiliate_id,existing.captured_minor,existing.rate_bps) is distinct from (c.affiliate_id,c.amount_minor,c.rate_bps) then raise exception 'simulation_commission_identity_conflict'; end if;
   return false;
 end if;
 select * into strict c from private.commercial_test_affiliate_candidates v where v.order_id=p_order;
 if c.candidate_status is distinct from 'basis_and_refund_validation_required' or c.gross_simulated_commission_minor is distinct from (c.amount_minor::bigint*c.rate_bps/10000)::integer or c.payable is distinct from false then
   raise exception 'simulation_commission_requires_review';
 end if;
 insert into private.commercial_test_commission_simulations values(p_order,c.affiliate_id,c.amount_minor,c.rate_bps,'gross_test_simulation_v1',clock_timestamp());
 return true;
end $$;
revoke all on function private.commercial_test_simulation_add_commission(uuid) from public,anon,authenticated,service_role;

-- Synthetic processed refund fact. The future verified adapter must independently establish
-- provider mode, payment association, currency, amount and processed status. This private
-- function accepts no user-supplied refund claim and must not be exposed as a public RPC.
create function private.commercial_test_simulation_record_refund(
 p_adjustment text,p_order uuid,p_payment text,p_amount int,p_observed timestamptz
) returns boolean language plpgsql set search_path='' as $$
declare c private.commercial_test_commission_simulations%rowtype; f private.commercial_test_refund_simulations%rowtype; paid timestamptz; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 if p_adjustment is null or p_adjustment !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_amount is null or p_amount<=0 or p_observed is null or p_observed>clock_timestamp() then raise exception 'simulation_refund_invalid'; end if;
 select * into strict c from private.commercial_test_commission_simulations where order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||c.affiliate_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-refund:'||p_adjustment,0));
 select * into f from private.commercial_test_refund_simulations where adjustment_id=p_adjustment;
 if found then
   if (f.order_id,f.provider_payment_id,f.amount_minor,f.observed_at) is distinct from (p_order,p_payment,p_amount,p_observed) then raise exception 'simulation_refund_identity_conflict'; end if;
   return false;
 end if;
 select o.paid_at into strict paid from private.site_test_payment_orders o join private.commercial_test_settlements s on s.order_id=o.id
 where o.id=p_order and o.commercial_terms_id=p_order and o.status='paid' and o.verification_status='verified'
 and o.provider_payment_id=p_payment and s.provider_payment_id=p_payment and s.provider_order_id=o.provider_order_id
 and s.paid_at=o.paid_at and o.amount_minor=c.captured_minor and o.currency='INR';
 if p_observed<paid then raise exception 'simulation_refund_before_capture'; end if;
 select coalesce(sum(amount_minor),0) into cumulative from private.commercial_test_refund_simulations where order_id=p_order;
 if cumulative+p_amount>c.captured_minor then raise exception 'simulation_refund_exceeds_capture'; end if;
 insert into private.commercial_test_refund_simulations values(p_adjustment,p_order,p_payment,p_amount,p_observed,clock_timestamp());
 return true;
end $$;
revoke all on function private.commercial_test_simulation_record_refund(text,uuid,text,integer,timestamptz) from public,anon,authenticated,service_role;

create function private.commercial_test_guard_simulated_payout()
returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'simulation_payout_retained'; end if;
 if (to_jsonb(old)-'status'-'resolved_at'-'simulated_reference') is distinct from (to_jsonb(new)-'status'-'resolved_at'-'simulated_reference') then
   raise exception 'simulation_payout_facts_immutable';
 end if;
 if not ((old.status='requested' and new.status in ('reviewing','rejected')) or (old.status='reviewing' and new.status in ('recorded_simulated','rejected'))) then
   raise exception 'simulation_payout_invalid_transition';
 end if;
 return new;
end $$;
create trigger commercial_test_guard_simulated_payout before update or delete on private.commercial_test_payout_simulations
 for each row execute function private.commercial_test_guard_simulated_payout();
revoke all on function private.commercial_test_guard_simulated_payout() from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_request_payout(p_affiliate uuid,p_request uuid)
returns uuid language plpgsql set search_path='' as $$
declare b record; p uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 if p_affiliate is null or p_request is null then raise exception 'simulation_payout_identity_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||p_affiliate::text,0));
 select id into p from private.commercial_test_payout_simulations where affiliate_id=p_affiliate and request_id=p_request;
 if found then return p; end if;
 if exists(select 1 from private.commercial_test_payout_simulations where affiliate_id=p_affiliate and status in ('requested','reviewing')) then raise exception 'simulation_payout_already_reserved'; end if;
 select * into b from private.commercial_test_simulation_balance(p_affiliate);
 if b.review_required then raise exception 'simulation_payout_review_required'; end if;
 if b.available_minor<50000 then raise exception 'simulation_minimum_500'; end if;
 insert into private.commercial_test_payout_simulations(affiliate_id,request_id,amount_minor,commission_count,refund_count,net_at_request,already_recorded_minor,status,requested_at)
 values(p_affiliate,p_request,b.available_minor,b.commission_count,b.refund_count,b.net_minor,b.recorded_minor,'requested',clock_timestamp()) returning id into p;
 return p;
end $$;
revoke all on function private.commercial_test_simulation_request_payout(uuid,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_simulation_transition_payout(p_id uuid,p_next text,p_reference text default null)
returns boolean language plpgsql set search_path='' as $$
declare partner uuid; p private.commercial_test_payout_simulations%rowtype; b record;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'simulation_requires_read_committed' using errcode='40001'; end if;
 select affiliate_id into strict partner from private.commercial_test_payout_simulations where id=p_id;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||partner::text,0));
 select * into strict p from private.commercial_test_payout_simulations where id=p_id for update;
 if p.status=p_next then
   if p.simulated_reference is distinct from p_reference then raise exception 'simulation_payout_reference_conflict'; end if;
   return false;
 end if;
 if p_next='reviewing' and p.status='requested' and p_reference is null then
   update private.commercial_test_payout_simulations set status='reviewing' where id=p_id;
 elsif p_next='rejected' and p.status in ('requested','reviewing') and p_reference is null then
   update private.commercial_test_payout_simulations set status='rejected',resolved_at=clock_timestamp() where id=p_id;
 elsif p_next='recorded_simulated' and p.status='reviewing' and p_reference is not null and p_reference ~ '^SIM-[A-Z0-9_-]{8,100}$' then
   select * into b from private.commercial_test_simulation_balance(partner);
   if b.review_required or (b.commission_count,b.refund_count,b.net_minor,b.recorded_minor,b.reserved_minor)
     is distinct from (p.commission_count,p.refund_count,p.net_at_request,p.already_recorded_minor,p.amount_minor) then
     raise exception 'simulation_payout_balance_changed';
   end if;
   update private.commercial_test_payout_simulations set status='recorded_simulated',resolved_at=clock_timestamp(),simulated_reference=p_reference where id=p_id;
 else raise exception 'simulation_payout_invalid_transition'; end if;
 return true;
end $$;
revoke all on function private.commercial_test_simulation_transition_payout(uuid,text,text) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-upgrade-review-bridge.sql blob 6467ce0f4e1de0270a972c0395f664a431a21b23
-- Uninstalled Testing001 candidate after the 33-module package.
-- Review-only service-role bridge. Do not expose customer-supplied payment facts.
-- The service role is trusted infrastructure, not cryptographic provider proof.
-- No activation RPC, order creation, settlement, refund or payout.
create table private.commercial_test_upgrade_review_bridge_release(
 singleton boolean primary key check(singleton),enabled boolean not null default false);
insert into private.commercial_test_upgrade_review_bridge_release values(true,false);
create table private.commercial_test_upgrade_review_jobs(
 id uuid primary key default gen_random_uuid(),
 reservation_id uuid not null references private.commercial_test_upgrade_captures(reservation_id),
 expected_payments jsonb not null check(jsonb_typeof(expected_payments)='array' and jsonb_array_length(expected_payments) between 2 and 33),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 check(isfinite(created_at) and expires_at=created_at+interval '2 minutes')
);
create index commercial_upgrade_review_jobs_reservation_idx on private.commercial_test_upgrade_review_jobs(reservation_id,created_at desc);
create table private.commercial_test_upgrade_review_archives(
 job_id uuid primary key references private.commercial_test_upgrade_review_jobs(id),
 clearance_id uuid not null unique references private.commercial_test_upgrade_clearances(id),
 reviewed_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 facts jsonb not null check(jsonb_typeof(facts)='array'),
 trace jsonb not null check(jsonb_typeof(trace)='array' and jsonb_array_length(trace) between 1 and 500),
 evidence_digest text not null check(evidence_digest ~ '^[0-9a-f]{64}$'),
 check(isfinite(reviewed_at) and reviewed_at<=recorded_at)
);
alter table private.commercial_test_upgrade_review_bridge_release enable row level security;
alter table private.commercial_test_upgrade_review_jobs enable row level security;
alter table private.commercial_test_upgrade_review_archives enable row level security;
revoke all on private.commercial_test_upgrade_review_bridge_release,private.commercial_test_upgrade_review_jobs,private.commercial_test_upgrade_review_archives from public,anon,authenticated,service_role;
create trigger commercial_upgrade_review_job_immutable before update or delete on private.commercial_test_upgrade_review_jobs for each row execute function private.commercial_test_immutable_evidence();
create trigger commercial_upgrade_review_archive_immutable before update or delete on private.commercial_test_upgrade_review_archives for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_upgrade_review_expected(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q jsonb;r private.commercial_test_upgrade_reservations%rowtype;cp private.commercial_test_upgrade_captures%rowtype; facts jsonb;n int;np int;no int;
begin
 q:=private.commercial_test_validate_upgrade_capture(p_reservation);
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 select * into strict cp from private.commercial_test_upgrade_captures where reservation_id=r.id;
 if exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=r.id) then raise exception 'commercial_upgrade_already_activated';end if;
 if not exists(select 1 from auth.users u where u.id=r.account_id and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'account_unavailable' using errcode='42501';end if;
 select jsonb_agg(jsonb_build_object('provider_order_id',x.provider_order_id,'provider_payment_id',x.provider_payment_id,'captured_minor',x.amount_minor,'currency','INR') order by x.provider_payment_id),count(*)::int,count(distinct x.provider_payment_id)::int,count(distinct x.provider_order_id)::int into facts,n,np,no
 from (
  select s.provider_order_id,s.provider_payment_id,t.amount_minor from jsonb_array_elements(r.review->'credit_segments') a(x)
  join private.commercial_test_settlements s on s.order_id=(a.x->>'order_id')::uuid
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  union all
  select po.provider_order_id,cp.provider_payment_id,cp.amount_minor from private.commercial_test_upgrade_provider_orders po where po.reservation_id=r.id
 ) x;
 if n not between 2 and 33 or n<>np or n<>no or n<>jsonb_array_length(r.review->'credit_segments')+1 then raise exception 'commercial_upgrade_review_expected_invalid';end if;
 return facts;
end $$;
revoke all on function private.commercial_test_upgrade_review_expected(uuid) from public,anon,authenticated,service_role;

create function public.commercial_test_prepare_upgrade_provider_review(p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;j private.commercial_test_upgrade_review_jobs%rowtype;f jsonb;at_time timestamptz;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise insufficient_privilege;end if;
 if p_reservation is null or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_review_request_invalid';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform 1 from private.commercial_test_upgrade_review_bridge_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_review_bridge_disabled';end if;
 f:=private.commercial_test_upgrade_review_expected(r.id);
 if exists(select 1 from private.commercial_test_upgrade_review_jobs j1 where j1.reservation_id=r.id and j1.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_review_archives a where a.job_id=j1.id)) then raise exception 'commercial_upgrade_review_in_progress';end if;
 at_time:=clock_timestamp();
 insert into private.commercial_test_upgrade_review_jobs(reservation_id,expected_payments,created_at,expires_at) values(r.id,f,at_time,at_time+interval '2 minutes') returning * into j;
 return jsonb_build_object('job_id',j.id,'reservation_id',r.id,'expected_payments',f,'expires_at',j.expires_at,'settlement_authorized',false);
end $$;
revoke all on function public.commercial_test_prepare_upgrade_provider_review(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_upgrade_provider_review(uuid) to service_role;

-- Trace contains only sanitized request paths, successful response status and
-- SHA-256 of the normalized financial subset. It is an audit trail, not a
-- signature from Razorpay or an independently reconstructible raw archive.
create function public.commercial_test_record_upgrade_provider_review(p_job uuid,p_verified_at timestamptz,p_facts jsonb,p_trace jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j private.commercial_test_upgrade_review_jobs%rowtype;r private.commercial_test_upgrade_reservations%rowtype;
 a private.commercial_test_upgrade_review_archives%rowtype;cid uuid;digest text;at_time timestamptz;expected jsonb;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise insufficient_privilege;end if;
 if p_job is null or p_verified_at is null or not isfinite(p_verified_at) or p_facts is null or jsonb_typeof(p_facts)<>'array' or jsonb_array_length(p_facts) not between 2 and 33
 or p_trace is null or jsonb_typeof(p_trace)<>'array' or jsonb_array_length(p_trace) not between 1 and 500 or octet_length(p_trace::text)>200000
 or current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_upgrade_review_record_invalid';end if;
 select * into strict j from private.commercial_test_upgrade_review_jobs where id=p_job;
 select * into strict r from private.commercial_test_upgrade_reservations where id=j.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 select * into a from private.commercial_test_upgrade_review_archives where job_id=j.id;
 if found then
  if (a.reviewed_at,a.facts,a.trace) is distinct from (p_verified_at,p_facts,p_trace) then raise exception 'commercial_upgrade_review_replay_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'job_id',j.id,'clearance_id',a.clearance_id,'settlement_authorized',false);
 end if;
 perform 1 from private.commercial_test_upgrade_review_bridge_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_review_bridge_disabled';end if;
 at_time:=clock_timestamp();
 if at_time>j.expires_at or p_verified_at<j.created_at or p_verified_at>at_time or p_verified_at<at_time-interval '2 minutes' then raise exception 'commercial_upgrade_review_expired';end if;
 expected:=private.commercial_test_upgrade_review_expected(r.id);
 if expected is distinct from j.expected_payments then raise exception 'commercial_upgrade_review_expected_changed';end if;
 -- Only reviewed paths for expected payments/orders and bounded dispute scans.
 if exists(select 1 from jsonb_array_elements(p_trace) t(x) where jsonb_typeof(t.x)<>'object' or not (t.x ?& array['path','status','digest'])
  or (t.x - array['path','status','digest'])<>'{}'::jsonb
  or t.x->>'status' is distinct from '200' or coalesce(t.x->>'digest','') !~ '^[0-9a-f]{64}$'
  or not (coalesce(t.x->>'path','') ~ '^disputes\?count=100&skip=(0|[1-9]00)$'
   or exists(select 1 from jsonb_array_elements(expected) e(x) where t.x->>'path' in ('payments/'||(e.x->>'provider_payment_id'),'orders/'||(e.x->>'provider_order_id'),'orders/'||(e.x->>'provider_order_id')||'/payments')
    or (left(t.x->>'path',length('payments/'||(e.x->>'provider_payment_id')||'/refunds?count=100&skip='))='payments/'||(e.x->>'provider_payment_id')||'/refunds?count=100&skip=' and t.x->>'path' ~ 'skip=(0|[1-9]00)$'))))
 then raise exception 'commercial_upgrade_review_trace_invalid';end if;
 -- Trace coverage is a defense against accidentally omitting a review step,
 -- not a substitute for the trusted provider adapter's completeness checks.
 if (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='disputes?count=100&skip=0')<>2
 or exists(select 1 from jsonb_array_elements(expected) e(x) where
  (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='payments/'||(e.x->>'provider_payment_id'))<>5
  or (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='orders/'||(e.x->>'provider_order_id'))<>1
  or (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='orders/'||(e.x->>'provider_order_id')||'/payments')<>1
  or (select count(*) from jsonb_array_elements(p_trace) t(x) where t.x->>'path'='payments/'||(e.x->>'provider_payment_id')||'/refunds?count=100&skip=0')<>1)
 then raise exception 'commercial_upgrade_review_trace_incomplete';end if;
 digest:=encode(sha256(convert_to(jsonb_build_object('job_id',j.id,'reservation_id',r.id,'reviewed_at',p_verified_at,'facts',p_facts,'trace',p_trace)::text,'UTF8')),'hex');
 insert into private.commercial_test_upgrade_clearances(reservation_id,verified_at,facts,evidence_digest) values(r.id,p_verified_at,p_facts,digest) returning id into cid;
 perform private.commercial_test_require_upgrade_clearance(r.id,cid);
 insert into private.commercial_test_upgrade_review_archives(job_id,clearance_id,reviewed_at,facts,trace,evidence_digest) values(j.id,cid,p_verified_at,p_facts,p_trace,digest);
 return jsonb_build_object('recorded',true,'duplicate',false,'job_id',j.id,'clearance_id',cid,'settlement_authorized',false);
end $$;
revoke all on function public.commercial_test_record_upgrade_provider_review(uuid,timestamptz,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_record_upgrade_provider_review(uuid,timestamptz,jsonb,jsonb) to service_role;

-- SOURCE: supabase/proposals/commercial-test-upgrade-archive-binding.sql blob e9f18cc31f3821f182aad4da9bdf01b9881a7934
-- Uninstalled candidate, after activation and review bridge proposals.
-- No new grants or release changes; clearance recording remains independent.
create function private.commercial_test_require_archived_upgrade_review(p_reservation uuid,p_clearance uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(
  select 1 from private.commercial_test_upgrade_clearances c
  join private.commercial_test_upgrade_review_archives a on a.clearance_id=c.id
  join private.commercial_test_upgrade_review_jobs j on j.id=a.job_id
  where c.id=p_clearance and c.reservation_id=p_reservation and j.reservation_id=p_reservation
   and a.reviewed_at=c.verified_at and a.facts=c.facts and a.evidence_digest=c.evidence_digest
   and a.reviewed_at>=j.created_at and a.recorded_at>=a.reviewed_at and a.recorded_at<=j.expires_at
 ) then raise exception 'commercial_upgrade_archived_review_required';end if;
end $$;
revoke all on function private.commercial_test_require_archived_upgrade_review(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function private.commercial_test_guard_upgrade_activation()
returns trigger language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform 1 from private.commercial_test_upgrade_activation_release where singleton and enabled for share;
 if not found then raise exception 'commercial_upgrade_activation_disabled';end if;
 if not exists(select 1 from auth.users u where u.id=r.account_id and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id))
 then raise exception 'account_unavailable' using errcode='42501';end if;
 perform private.commercial_test_validate_upgrade_capture(r.id);
 perform private.commercial_test_require_upgrade_clearance(r.id,new.clearance_id);
 perform private.commercial_test_require_archived_upgrade_review(r.id,new.clearance_id);
 perform private.commercial_test_assert_upgrade_ledger_complete(r.id);
 new.activated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_activation() from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-upgrade-verified-refunds.sql blob 105838f9be86c90787c31b8fc03bd93403e625a2
-- Uninstalled, evidence-only Test Mode candidate; apply after archive binding.
-- Trusted internal writer only. No provider request, entitlement mutation or payout.
create table private.commercial_test_upgrade_verified_refunds(
 refund_id text primary key check(refund_id ~ '^rfnd_[A-Za-z0-9_-]{1,120}$'),
 reservation_id uuid not null references private.commercial_test_upgrade_captures(reservation_id),
 provider_payment_id text not null,
 amount_minor integer not null check(amount_minor between 1 and 10000000),
 currency text not null check(currency='INR'),
 provider_created_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 check(isfinite(provider_created_at) and provider_created_at<=recorded_at)
);
alter table private.commercial_test_upgrade_verified_refunds enable row level security;
revoke all on private.commercial_test_upgrade_verified_refunds from public,anon,authenticated,service_role;
create index commercial_upgrade_verified_refunds_reservation_idx on private.commercial_test_upgrade_verified_refunds(reservation_id);
create trigger commercial_upgrade_verified_refunds_immutable before update or delete on private.commercial_test_upgrade_verified_refunds for each row execute function private.commercial_test_immutable_evidence();

-- Share the ordinary refund ID lock to prevent cross-lane reuse.
create function private.commercial_test_guard_refund_lane()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||new.refund_id,0));
 if tg_table_name='commercial_test_verified_refunds' then
  if exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.refund_id=new.refund_id) then raise exception 'refund_identity_conflict';end if;
 else
  if exists(select 1 from private.commercial_test_verified_refunds f where f.refund_id=new.refund_id) then raise exception 'refund_identity_conflict';end if;
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_refund_lane() from public,anon,authenticated,service_role;
create trigger commercial_ordinary_refund_lane before insert on private.commercial_test_verified_refunds for each row execute function private.commercial_test_guard_refund_lane();
create trigger commercial_upgrade_refund_lane before insert on private.commercial_test_upgrade_verified_refunds for each row execute function private.commercial_test_guard_refund_lane();

create function private.commercial_test_record_upgrade_verified_refund(p_refund text,p_payment text,p_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;c private.commercial_test_upgrade_captures%rowtype; prior private.commercial_test_upgrade_verified_refunds%rowtype; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'refund_requires_read_committed';end if;
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_order is null or p_amount is null or p_capture_amount is null or p_amount not between 1 and p_capture_amount or p_capture_amount>10000000 or p_currency is distinct from 'INR' or p_created_at is null or not isfinite(p_created_at) or p_created_at>clock_timestamp() then raise exception 'refund_evidence_invalid';end if;
 select cp.* into strict c from private.commercial_test_upgrade_captures cp join private.commercial_test_upgrade_provider_orders po on po.reservation_id=cp.reservation_id
 where cp.provider_payment_id=p_payment and po.provider_order_id=p_order and cp.amount_minor=p_capture_amount and po.amount_minor=cp.amount_minor and cp.currency=p_currency and po.currency=cp.currency;
 select * into strict r from private.commercial_test_upgrade_reservations where id=c.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||p_refund,0));
 if exists(select 1 from private.commercial_test_verified_refunds f where f.refund_id=p_refund) then raise exception 'refund_identity_conflict';end if;
 select * into prior from private.commercial_test_upgrade_verified_refunds where refund_id=p_refund;
 if found then
  if (prior.reservation_id,prior.provider_payment_id,prior.amount_minor,prior.currency,prior.provider_created_at) is distinct from (r.id,p_payment,p_amount,p_currency,p_created_at) then raise exception 'refund_identity_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'reservation_id',r.id,'entitlement_review_required',true);
 end if;
 select coalesce(sum(amount_minor),0) into cumulative from private.commercial_test_upgrade_verified_refunds where reservation_id=r.id;
 if cumulative+p_amount>c.amount_minor then raise exception 'refund_exceeds_capture';end if;
 insert into private.commercial_test_upgrade_verified_refunds(refund_id,reservation_id,provider_payment_id,amount_minor,currency,provider_created_at) values(p_refund,r.id,p_payment,p_amount,p_currency,p_created_at);
 return jsonb_build_object('recorded',true,'duplicate',false,'reservation_id',r.id,'entitlement_review_required',true);
end $$;
revoke all on function private.commercial_test_record_upgrade_verified_refund(text,text,text,integer,integer,text,timestamptz) from public,anon,authenticated,service_role;
-- Block a new activation if an upgrade refund arrived after provider review.
create function private.commercial_test_guard_refunded_upgrade_activation()
returns trigger language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=r.id) then raise exception 'commercial_upgrade_refund_review_required';end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_refunded_upgrade_activation() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_refunded_activation_guard before insert on private.commercial_test_upgrade_activations for each row execute function private.commercial_test_guard_refunded_upgrade_activation();

-- SOURCE: supabase/proposals/commercial-test-refund-lock-order.sql blob 6da0159e4584fd7acdd0bad24762f89807a23402
-- Review-only Test Mode candidate. Apply after BOTH verified-refund proposals.
-- Align ordinary refund writer with upgrade account/project/refund lock order.
-- No entitlement edits, payouts or provider requests. Validate before installation.

create or replace function public.commercial_test_record_verified_refund(p_refund text,p_payment text,p_provider_order text,p_amount integer,p_capture_amount integer,p_currency text,p_created_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o private.site_test_payment_orders%rowtype; prior private.commercial_test_verified_refunds%rowtype; cumulative bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'refund_requires_read_committed';end if;
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120}$' or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_provider_order is null or p_provider_order !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_amount is null or p_capture_amount is null or p_amount not between 1 and p_capture_amount or p_capture_amount>10000000 or p_currency is distinct from 'INR' or p_created_at is null or not isfinite(p_created_at) or p_created_at>clock_timestamp() then raise exception 'refund_evidence_invalid';end if;
 select o1.* into strict o from private.site_test_payment_orders o1
 join private.commercial_test_order_terms t on t.order_id=o1.id and t.payment_mode='test' and t.amount_minor=o1.amount_minor and t.currency=o1.currency
 join private.commercial_test_settlements s on s.order_id=o1.id and s.provider_payment_id=o1.provider_payment_id and s.provider_order_id=o1.provider_order_id and s.paid_at=o1.paid_at
 where o1.provider_payment_id=p_payment and o1.provider_order_id=p_provider_order and o1.commercial_terms_id=o1.id and o1.status='paid' and o1.verification_status='verified' and o1.currency=p_currency and o1.amount_minor=p_capture_amount;
 perform pg_advisory_xact_lock(hashtextextended(o.owner_user_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||o.project_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||p_refund,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-order:'||o.id::text,0));
 if not exists(select 1 from private.site_test_payment_orders current_order
 where current_order.id=o.id and current_order.owner_user_id=o.owner_user_id and current_order.project_id=o.project_id
 and current_order.provider_payment_id=p_payment and current_order.provider_order_id=p_provider_order
 and current_order.status='paid' and current_order.verification_status='verified'
 and current_order.amount_minor=p_capture_amount and current_order.currency=p_currency
 and current_order.paid_at=o.paid_at and current_order.commercial_terms_id=o.id) then
 raise exception 'refund_evidence_changed';end if;
 if exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.refund_id=p_refund) then raise exception 'refund_identity_conflict';end if;
 select * into prior from private.commercial_test_verified_refunds where refund_id=p_refund;
 if found then
  if (prior.order_id,prior.provider_payment_id,prior.amount_minor,prior.currency,prior.provider_created_at) is distinct from (o.id,p_payment,p_amount,p_currency,p_created_at) then raise exception 'refund_identity_conflict';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'order_id',o.id);
 end if;
 -- Provider refund creation can precede local settlement reconciliation, so do
 -- not misclassify a valid refund using local paid_at as provider capture time.
 select coalesce(sum(amount_minor),0) into cumulative from private.commercial_test_verified_refunds where order_id=o.id;
 if cumulative+p_amount>o.amount_minor then raise exception 'refund_exceeds_capture';end if;
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at) values(p_refund,o.id,p_payment,p_amount,p_currency,p_created_at);
 return jsonb_build_object('recorded',true,'duplicate',false,'order_id',o.id);
end $$;
revoke all on function public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz) to service_role;

-- SOURCE: supabase/proposals/commercial-test-dispute-evidence.sql blob 0960fc2d954a383ed56a415105e2c294b4111836
-- Review-only Test Mode candidate, after both refund proposals.
-- Provider adapter must authenticate the raw webhook and independently verify
-- merchant identity, Test credentials, dispute and captured payment/order.
-- No grants to API roles, no automatic balance or entitlement mutation.

create table private.commercial_test_dispute_events(
 event_id text primary key check(length(event_id) between 1 and 200),
 dispute_id text not null check(dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'),
 lane text not null check(lane in ('ordinary','upgrade')),
 payment_id text not null, provider_order_id text not null,
 account_id uuid not null, project_id uuid not null, purchase_id uuid not null,
 capture_minor integer not null check(capture_minor between 1 and 10000000),
 disputed_minor integer not null check(disputed_minor between 1 and capture_minor),
 deducted_minor integer not null check(deducted_minor between 0 and capture_minor),
 currency text not null check(currency='INR'),
 event_kind text not null, provider_status text not null,
 provider_event_at timestamptz not null,
 payload_sha256 text not null check(payload_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp(),
 check(isfinite(provider_event_at) and provider_event_at<=recorded_at),
 check((event_kind,provider_status) in
 (('created','open'),('action_required','open'),('under_review','under_review'),
 ('won','won'),('lost','lost'),('closed','closed')))
);
alter table private.commercial_test_dispute_events enable row level security;
revoke all on private.commercial_test_dispute_events from public,anon,authenticated,service_role;
create index commercial_test_dispute_payment_idx on private.commercial_test_dispute_events(payment_id);
create index commercial_test_dispute_id_idx on private.commercial_test_dispute_events(dispute_id,provider_event_at);
create trigger commercial_test_dispute_immutable before update or delete on private.commercial_test_dispute_events
 for each row execute function private.commercial_test_immutable_evidence();

-- Conservative projection: any recorded dispute requires financial review, even
-- after won/closed. No automatic release, no assumption of chronological delivery.
create view private.commercial_test_dispute_review with (security_invoker=true) as
 select dispute_id,payment_id,provider_order_id,lane,purchase_id,account_id,project_id,
 case when count(distinct provider_status) filter(where provider_status in ('won','lost','closed'))>1 then 'conflicting_terminal_review'
 when bool_or(provider_status='lost') then 'loss_review'
 when bool_or(provider_status='won') then 'win_review'
 when bool_or(provider_status='closed') then 'closure_review'
 else 'active_review' end as review_status,
 true as financial_hold_required,
 max(disputed_minor) as maximum_observed_disputed_minor,
 max(deducted_minor) as maximum_observed_deducted_minor
 from private.commercial_test_dispute_events
 group by dispute_id,payment_id,provider_order_id,lane,purchase_id,account_id,project_id;
revoke all on private.commercial_test_dispute_review from public,anon,authenticated,service_role;

create function private.commercial_test_record_dispute_event(
 p_mode text,p_event text,p_dispute text,p_payment text,p_order text,p_capture integer,
 p_amount integer,p_deducted integer,p_currency text,p_kind text,p_status text,
 p_event_at timestamptz,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target record; prior private.commercial_test_dispute_events%rowtype; n integer;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'dispute_requires_read_committed';end if;
 if p_mode is distinct from 'test' or p_event is null or length(p_event) not between 1 and 200
 or p_dispute is null or p_dispute !~ '^disp_[A-Za-z0-9_-]{1,120}$'
 or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$'
 or p_order is null or p_order !~ '^order_[A-Za-z0-9_-]{1,120}$'
 or p_capture is null or p_capture not between 1 and 10000000
 or p_amount is null or p_amount not between 1 and p_capture
 or p_deducted is null or p_deducted not between 0 and p_capture
 or p_currency is distinct from 'INR' or p_event_at is null or not isfinite(p_event_at)
 or p_event_at>clock_timestamp() or p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
 or p_kind is null or p_status is null or (p_kind,p_status) not in
 (('created','open'),('action_required','open'),('under_review','under_review'),('won','won'),('lost','lost'),('closed','closed'))
 then raise exception 'dispute_evidence_invalid';end if;

 -- Match exact capture and reject ambiguity, including cross-lane reuse.
 select * into strict target from (
 select 'ordinary'::text lane,o.id purchase_id,o.owner_user_id account_id,o.project_id
 from private.site_test_payment_orders o
 join private.commercial_test_order_terms t on t.order_id=o.id and t.payment_mode='test' and t.amount_minor=o.amount_minor and t.currency=o.currency
 join private.commercial_test_settlements s on s.order_id=o.id and s.provider_payment_id=o.provider_payment_id and s.provider_order_id=o.provider_order_id and s.paid_at=o.paid_at
 where o.provider_payment_id=p_payment and o.provider_order_id=p_order and o.commercial_terms_id=o.id and o.status='paid' and o.verification_status='verified' and o.amount_minor=p_capture and o.currency=p_currency
 union all
 select 'upgrade',r.id,r.account_id,r.project_id
 from private.commercial_test_upgrade_captures c
 join private.commercial_test_upgrade_provider_orders po on po.reservation_id=c.reservation_id
 join private.commercial_test_upgrade_reservations r on r.id=c.reservation_id
 where c.provider_payment_id=p_payment and po.provider_order_id=p_order and c.amount_minor=p_capture and po.amount_minor=c.amount_minor and c.currency=p_currency and po.currency=c.currency
 ) matched;
 perform pg_advisory_xact_lock(hashtextextended(target.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||target.project_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-dispute-id:'||p_dispute,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-dispute-event:'||p_event,0));
 -- Recheck the selected lane and reject identifiers appearing in the other lane.
 if target.lane='ordinary' then
 if not exists(select 1 from private.site_test_payment_orders o where o.id=target.purchase_id and o.owner_user_id=target.account_id and o.project_id=target.project_id and o.provider_payment_id=p_payment and o.provider_order_id=p_order and o.amount_minor=p_capture and o.currency=p_currency and o.status='paid' and o.verification_status='verified' and o.commercial_terms_id=o.id)
 or exists(select 1 from private.commercial_test_upgrade_captures c where c.provider_payment_id=p_payment)
 or exists(select 1 from private.commercial_test_upgrade_provider_orders po where po.provider_order_id=p_order)
 then raise exception 'dispute_capture_conflict';end if;
 else
 if not exists(select 1 from private.commercial_test_upgrade_captures c join private.commercial_test_upgrade_provider_orders po on po.reservation_id=c.reservation_id join private.commercial_test_upgrade_reservations r on r.id=c.reservation_id where r.id=target.purchase_id and r.account_id=target.account_id and r.project_id=target.project_id and c.provider_payment_id=p_payment and po.provider_order_id=p_order and c.amount_minor=p_capture and po.amount_minor=p_capture and c.currency=p_currency and po.currency=p_currency)
 or exists(select 1 from private.site_test_payment_orders o where o.provider_payment_id=p_payment or o.provider_order_id=p_order)
 then raise exception 'dispute_capture_conflict';end if;
 end if;
 if exists(select 1 from private.commercial_test_dispute_events e where e.dispute_id=p_dispute and
 (e.payment_id,e.provider_order_id,e.lane,e.purchase_id,e.account_id,e.project_id,e.capture_minor,e.currency)
 is distinct from (p_payment,p_order,target.lane,target.purchase_id,target.account_id,target.project_id,p_capture,p_currency))
 then raise exception 'dispute_identity_conflict';end if;
 select * into prior from private.commercial_test_dispute_events where event_id=p_event;
 if found then
 if (prior.dispute_id,prior.payment_id,prior.provider_order_id,prior.capture_minor,prior.disputed_minor,prior.deducted_minor,prior.currency,prior.event_kind,prior.provider_status,prior.provider_event_at,prior.payload_sha256)
 is distinct from (p_dispute,p_payment,p_order,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash)
 then raise exception 'dispute_event_conflict';end if;
 return jsonb_build_object('recorded',true,'duplicate',true,'financial_hold_required',true);
 end if;
 insert into private.commercial_test_dispute_events(event_id,dispute_id,lane,payment_id,provider_order_id,account_id,project_id,purchase_id,capture_minor,disputed_minor,deducted_minor,currency,event_kind,provider_status,provider_event_at,payload_sha256)
 values(p_event,p_dispute,target.lane,p_payment,p_order,target.account_id,target.project_id,target.purchase_id,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'financial_hold_required',true);
end $$;
revoke all on function private.commercial_test_record_dispute_event(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-upgrade-financial-holds.sql blob 4e0f63f9f000ecc06f600b4b9da467885dfaf81f
-- Review-only Test Mode candidate. Install after dispute evidence and both refund ledgers,
-- upgrade reservation, submission and activation modules. No grants or entitlement edits.

create function private.commercial_test_assert_upgrade_financial_hold_clear(
 p_account uuid,p_project uuid,p_source uuid,p_review jsonb,p_reservation uuid)
returns void language plpgsql security definer set search_path='' as $$
declare source_id uuid; segment jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_account is null or p_project is null or p_source is null or p_review is null
 or jsonb_typeof(p_review->'credit_segments') is distinct from 'array'
 then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
 if jsonb_array_length(p_review->'credit_segments')=0 then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 -- Validate every funding segment, not only the most recent order.
 for source_id in select p_source union select (x->>'order_id')::uuid from jsonb_array_elements(p_review->'credit_segments') x
 loop
  if source_id is null or not exists(
   select 1 from private.site_test_payment_orders o
   join private.commercial_test_order_terms t on t.order_id=o.id
   join private.commercial_test_settlements s on s.order_id=o.id
   where o.id=source_id and o.owner_user_id=p_account and o.project_id=p_project
   and o.commercial_terms_id=o.id and o.status='paid' and o.verification_status='verified'
   and t.payment_mode='test' and t.amount_minor=o.amount_minor and t.currency=o.currency
   and s.provider_payment_id=o.provider_payment_id and s.provider_order_id=o.provider_order_id and s.paid_at=o.paid_at)
  then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
  if exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=source_id)
  or exists(select 1 from private.commercial_test_dispute_events e where e.lane='ordinary' and e.purchase_id=source_id)
  then raise exception 'commercial_upgrade_source_financial_review_required';end if;
 end loop;
 if p_reservation is not null and (
 exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=p_reservation)
 or exists(select 1 from private.commercial_test_dispute_events e where e.lane='upgrade' and e.purchase_id=p_reservation))
 then raise exception 'commercial_upgrade_capture_financial_review_required';end if;
end $$;
revoke all on function private.commercial_test_assert_upgrade_financial_hold_clear(uuid,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;

create function private.commercial_test_guard_upgrade_financial_hold()
returns trigger language plpgsql security definer set search_path='' as $$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if tg_table_name='commercial_test_upgrade_reservations' then
  perform private.commercial_test_assert_upgrade_financial_hold_clear(new.account_id,new.project_id,new.source_order_id,new.review,null);
 else
  select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
  perform private.commercial_test_assert_upgrade_financial_hold_clear(r.account_id,r.project_id,r.source_order_id,r.review,r.id);
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_financial_hold() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_financial_hold_reservation before insert on private.commercial_test_upgrade_reservations
 for each row execute function private.commercial_test_guard_upgrade_financial_hold();
create trigger commercial_upgrade_financial_hold_submission before insert on private.commercial_test_upgrade_submission_intents
 for each row execute function private.commercial_test_guard_upgrade_financial_hold();
create trigger commercial_upgrade_financial_hold_activation before insert on private.commercial_test_upgrade_activations
 for each row execute function private.commercial_test_guard_upgrade_financial_hold();

-- SOURCE: supabase/proposals/commercial-test-affiliate-financial-holds.sql blob 72da100b861edff004d81651d80b5f83b1ade48c
-- Review-only Test Mode candidate. Install after payout simulation, verified
-- refund and dispute proposals. No actual payout grants or transfers.


-- Incoming evidence writers already acquire the customer account/project locks.
-- Acquire the same affiliate lock as payout reservation and completion before
-- making ordinary-payment evidence visible. Payout writers must not acquire
-- customer account/project locks while holding this affiliate lock.
create function private.commercial_test_lock_affiliate_evidence()
returns trigger language plpgsql security definer set search_path='' as $$
declare purchase uuid; partner uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'commercial_requires_read_committed';
 end if;
 if tg_table_name='commercial_test_dispute_events' then
  if new.lane<>'ordinary' then return new; end if;
  purchase:=new.purchase_id;
 else
  purchase:=new.order_id;
 end if;
 for partner in
  select s.affiliate_id from private.commercial_test_affiliate_snapshots s where s.order_id=purchase and s.affiliate_id is not null
  union
  select c.affiliate_id from private.commercial_test_commission_simulations c where c.order_id=purchase
  order by 1
 loop
  perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||partner::text,0));
 end loop;
 return new;
end $$;
revoke all on function private.commercial_test_lock_affiliate_evidence() from public,anon,authenticated,service_role;
create trigger commercial_affiliate_refund_lock before insert on private.commercial_test_verified_refunds
 for each row execute function private.commercial_test_lock_affiliate_evidence();
create trigger commercial_affiliate_dispute_lock before insert on private.commercial_test_dispute_events
 for each row execute function private.commercial_test_lock_affiliate_evidence();

-- Verified provider refunds, not synthetic adjustments, determine gross review
-- accounting. Require exact correspondence to the simulation adjustment ledger
-- before any new simulated payout; never double-count the same refund.
create or replace view private.commercial_test_commission_simulation_balances with (security_invoker=true) as
 select c.order_id,c.affiliate_id,c.captured_minor,c.rate_bps,
 coalesce(r.refunded_minor,0)::bigint refunded_minor,
 c.captured_minor::bigint*c.rate_bps/10000 original_minor,
 (c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 net_minor,
 c.captured_minor::bigint*c.rate_bps/10000-(c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 reversed_minor,
 coalesce(r.refund_count,0)::bigint refund_count,
 coalesce(v.candidate_status='basis_and_refund_validation_required' and v.amount_minor=c.captured_minor and v.rate_bps=c.rate_bps and v.payable=false and v.gross_simulated_commission_minor=c.captured_minor::bigint*c.rate_bps/10000,false)
 and coalesce(r.refunded_minor,0) between 0 and c.captured_minor
 and not exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=c.order_id)
 and not exists(
  select 1 from private.commercial_test_verified_refunds f
  where f.order_id=c.order_id and not exists(
   select 1 from private.commercial_test_refund_simulations a where a.adjustment_id=f.refund_id and a.order_id=f.order_id and a.provider_payment_id=f.provider_payment_id and a.amount_minor=f.amount_minor))
 and not exists(
  select 1 from private.commercial_test_refund_simulations a
  where a.order_id=c.order_id and not exists(
   select 1 from private.commercial_test_verified_refunds f where f.refund_id=a.adjustment_id and f.order_id=a.order_id and f.provider_payment_id=a.provider_payment_id and f.amount_minor=a.amount_minor))
 as evidence_clear
 from private.commercial_test_commission_simulations c
 left join private.commercial_test_affiliate_candidates v on v.order_id=c.order_id and v.affiliate_id=c.affiliate_id
 left join lateral (select sum(f.amount_minor) refunded_minor,count(*) refund_count from private.commercial_test_verified_refunds f where f.order_id=c.order_id) r on true;
revoke all on private.commercial_test_commission_simulation_balances from public,anon,authenticated,service_role;

-- Independent backstop at the financial state transition. Preserve rejection,
-- historical payout records and idempotent replay of existing completed payouts.
create function private.commercial_test_guard_payout_financial_hold()
returns trigger language plpgsql security definer set search_path='' as $$
declare b record;
begin
 if tg_op='UPDATE' and new.status not in ('recorded_simulated','reviewing') then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||new.affiliate_id::text,0));
 select * into strict b from private.commercial_test_simulation_balance(new.affiliate_id);
 if b.review_required then raise exception 'commercial_affiliate_financial_review_required';end if;
 if tg_op='INSERT' then
  if new.status<>'requested' or (new.amount_minor,new.commission_count,new.refund_count,new.net_at_request,new.already_recorded_minor)
   is distinct from (b.available_minor,b.commission_count,b.refund_count,b.net_minor,b.recorded_minor)
  then raise exception 'commercial_affiliate_payout_snapshot_changed';end if;
 elsif new.status='recorded_simulated' then
  if (new.commission_count,new.refund_count,new.net_at_request,new.already_recorded_minor,new.amount_minor)
   is distinct from (b.commission_count,b.refund_count,b.net_minor,b.recorded_minor,b.reserved_minor)
  then raise exception 'commercial_affiliate_payout_snapshot_changed';end if;
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_payout_financial_hold() from public,anon,authenticated,service_role;
create trigger commercial_affiliate_payout_financial_hold before insert or update on private.commercial_test_payout_simulations
 for each row execute function private.commercial_test_guard_payout_financial_hold();

-- SOURCE: supabase/proposals/commercial-test-entitlement-reconciliation.sql blob 06b355f6d362195cfe2cc6b2404e31b3109a522f
-- Review-only Test Mode candidate, after upgrade activation, refund and dispute proposals.
-- This is a funding-segment inventory, NOT an authorization decision or a billing writer.
-- Never use aggregate coverage_starts_at as the paid interval of a single renewal.

create view private.commercial_test_entitlement_reconciliation_segments with (security_invoker=true) as
 select 'ordinary'::text as lane,s.order_id as purchase_id,o.owner_user_id as account_id,o.project_id,
 s.provider_payment_id,s.starts_at,s.expires_at,t.amount_minor as captured_minor,
 coalesce(f.refunded_minor,0)::bigint as refunded_minor,
 coalesce(f.refund_count,0)::bigint as refund_count,
 exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=s.order_id) as dispute_review,
 c.reservation_id as replaced_by_upgrade,
 0::bigint as source_refunded_minor,
 false as source_dispute_review,
 case when c.reservation_id is not null then 'replaced_by_upgrade'
 when coalesce(f.refunded_minor,0)>t.amount_minor then 'evidence_conflict'
 when exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=s.order_id) then 'dispute_review'
 when f.refunded_minor=t.amount_minor then 'fully_refunded_review'
 when coalesce(f.refunded_minor,0)>0 then 'partial_refund_review'
 else 'independent_paid_segment' end as review_status
 from private.commercial_test_settlements s
 join private.commercial_test_order_terms t on t.order_id=s.order_id and t.payment_mode='test'
 join private.site_test_payment_orders o on o.id=s.order_id and o.commercial_terms_id=o.id
 and o.provider_payment_id=s.provider_payment_id and o.provider_order_id=s.provider_order_id and o.paid_at=s.paid_at
 and o.amount_minor=t.amount_minor and o.currency=t.currency and o.status='paid' and o.verification_status='verified'
 left join lateral (
  select u.reservation_id from private.commercial_test_upgrade_credit_consumptions u
  join private.commercial_test_upgrade_activations a on a.reservation_id=u.reservation_id where u.source_order_id=s.order_id
 ) c on true
 left join lateral (select sum(amount_minor) refunded_minor,count(*) refund_count from private.commercial_test_verified_refunds f where f.order_id=s.order_id) f on true
 union all
 select 'upgrade',s.reservation_id,s.account_id,s.project_id,s.provider_payment_id,s.starts_at,s.expires_at,s.captured_minor,
 coalesce(f.refunded_minor,0)::bigint,coalesce(f.refund_count,0)::bigint,
 exists(select 1 from private.commercial_test_dispute_events d where d.lane='upgrade' and d.purchase_id=s.reservation_id),
 null::uuid,coalesce(src.refunded_minor,0)::bigint,coalesce(src.dispute_review,false),
 case when coalesce(f.refunded_minor,0)>s.captured_minor then 'evidence_conflict'
 when coalesce(src.dispute_review,false) or exists(select 1 from private.commercial_test_dispute_events d where d.lane='upgrade' and d.purchase_id=s.reservation_id) then 'dispute_review'
 when coalesce(src.refunded_minor,0)>0 then 'consumed_source_refund_review'
 when f.refunded_minor=s.captured_minor then 'upgrade_capture_fully_refunded_review'
 when coalesce(f.refunded_minor,0)>0 then 'partial_refund_review'
 else 'independent_paid_segment' end
 from private.commercial_test_upgrade_settlements s
 join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
 join private.commercial_test_upgrade_captures cp on cp.reservation_id=s.reservation_id and cp.provider_payment_id=s.provider_payment_id and cp.amount_minor=s.captured_minor and cp.currency=s.currency
 join private.commercial_test_upgrade_provider_orders po on po.reservation_id=s.reservation_id and po.provider_order_id=s.provider_order_id and po.amount_minor=s.captured_minor and po.currency=s.currency
 left join lateral (select sum(amount_minor) refunded_minor,count(*) refund_count from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=s.reservation_id) f on true
 left join lateral (
 select sum(coalesce((select sum(f.amount_minor) from private.commercial_test_verified_refunds f where f.order_id=c.source_order_id),0)) refunded_minor,
 bool_or(exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=c.source_order_id)) dispute_review
 from private.commercial_test_upgrade_credit_consumptions c where c.reservation_id=s.reservation_id
 ) src on true;
revoke all on private.commercial_test_entitlement_reconciliation_segments from public,anon,authenticated,service_role;

-- Private consistent project snapshot under the same transaction locks as
-- ordinary renewal, upgrade activation, refund and dispute writers.
-- Independent intervals remain separate: do not close gaps by using min/max.
-- Complimentary and trial access are outside this paid-segment inventory and
-- are never revoked by it. Review outcomes do not mutate publication or billing.
create function private.commercial_test_entitlement_reconciliation_snapshot(p_account uuid,p_project uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare facts jsonb; evidence jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_account is null or p_project is null then raise exception 'entitlement_reconciliation_identity_required';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_account) then raise exception 'entitlement_reconciliation_not_owned';end if;
 select coalesce(jsonb_agg(to_jsonb(s) order by s.starts_at,s.lane,s.purchase_id),'[]'::jsonb) into facts
 from private.commercial_test_entitlement_reconciliation_segments s where s.account_id=p_account and s.project_id=p_project;
 -- Bind every observed event, including late evidence that leaves aggregate
 -- totals or review status unchanged. Include unactivated upgrade captures.
 select jsonb_build_object(
 'ordinary_refunds',coalesce((select jsonb_agg(to_jsonb(f) order by f.refund_id)
 from private.commercial_test_verified_refunds f join private.site_test_payment_orders o on o.id=f.order_id
 where o.owner_user_id=p_account and o.project_id=p_project),'[]'::jsonb),
 'upgrade_refunds',coalesce((select jsonb_agg(to_jsonb(f) order by f.refund_id)
 from private.commercial_test_upgrade_verified_refunds f join private.commercial_test_upgrade_reservations r on r.id=f.reservation_id
 where r.account_id=p_account and r.project_id=p_project),'[]'::jsonb),
 'disputes',coalesce((select jsonb_agg(to_jsonb(d) order by d.event_id)
 from private.commercial_test_dispute_events d where d.account_id=p_account and d.project_id=p_project),'[]'::jsonb)
 ) into evidence;
 return jsonb_build_object('account_id',p_account,'project_id',p_project,'review_only',true,
 'authorization_changed',false,'paid_segments',facts,'financial_evidence',evidence);
end $$;
revoke all on function private.commercial_test_entitlement_reconciliation_snapshot(uuid,uuid) from public,anon,authenticated,service_role;

-- Append-only review acknowledgement. No API role or billing writer can
-- use this record to authorize a publishing change. A later decision must
-- obtain a fresh snapshot; stale review input cannot be recorded as current.
create table private.commercial_test_entitlement_review_records(
 request_id uuid primary key,
 account_id uuid not null, project_id uuid not null,
 disposition text not null check(disposition in ('preserve_access_pending_review','escalate_financial_review')),
 reason text not null check(length(btrim(reason)) between 1 and 1000),
 evidence jsonb not null check(jsonb_typeof(evidence)='object'),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.commercial_test_entitlement_review_records enable row level security;
revoke all on private.commercial_test_entitlement_review_records from public,anon,authenticated,service_role;
create trigger commercial_entitlement_review_immutable before update or delete
 on private.commercial_test_entitlement_review_records for each row execute function private.commercial_test_immutable_evidence();

create function private.commercial_test_record_entitlement_review(
 p_request uuid,p_account uuid,p_project uuid,p_disposition text,p_reason text,p_expected jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare fresh jsonb; prior private.commercial_test_entitlement_review_records%rowtype;
begin
 if p_request is null or p_disposition is null or p_disposition not in ('preserve_access_pending_review','escalate_financial_review')
 or p_reason is null or length(btrim(p_reason)) not between 1 and 1000
 or p_expected is null or jsonb_typeof(p_expected)<>'object' then raise exception 'entitlement_review_invalid';end if;
 fresh:=private.commercial_test_entitlement_reconciliation_snapshot(p_account,p_project);
 perform pg_advisory_xact_lock(hashtextextended('commercial-entitlement-review:'||p_request::text,0));
 select * into prior from private.commercial_test_entitlement_review_records where request_id=p_request;
 if found then
  if (prior.account_id,prior.project_id,prior.disposition,prior.reason,prior.evidence)
  is distinct from (p_account,p_project,p_disposition,btrim(p_reason),p_expected) then raise exception 'entitlement_review_identity_conflict';end if;
  return jsonb_build_object('request_id',p_request,'duplicate',true,'snapshot_current',fresh=p_expected,'authorization_changed',false);
 end if;
 if fresh is distinct from p_expected then raise exception 'entitlement_review_stale_snapshot';end if;
 if not exists(select 1 from jsonb_each(fresh->'financial_evidence') e where jsonb_array_length(e.value)>0) then raise exception 'entitlement_review_no_financial_evidence';end if;
 insert into private.commercial_test_entitlement_review_records(request_id,account_id,project_id,disposition,reason,evidence)
 values(p_request,p_account,p_project,p_disposition,btrim(p_reason),fresh);
 return jsonb_build_object('request_id',p_request,'duplicate',false,'snapshot_current',true,'authorization_changed',false);
end $$;
revoke all on function private.commercial_test_record_entitlement_review(uuid,uuid,uuid,text,text,jsonb) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-entitlement-coverage-assessment.sql blob 450e49bf875353075bddcc1692d228650c1ff409
-- TESTING001 candidate. Install only after entitlement reconciliation.
-- A non-authoritative assessment: not a publishing guard, not an entitlement
-- grant or revocation. The existing verified-capture / package / owner /
-- active-account / trial / complimentary checks remain mandatory.

create function private.commercial_test_assess_paid_coverage(p_account uuid,p_project uuid,p_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; assessment jsonb; clean_count bigint; review_count bigint; full_count bigint; next_start timestamptz;
begin
 if p_at is null or not isfinite(p_at) then raise exception 'entitlement_assessment_invalid_time';end if;
 snapshot:=private.commercial_test_entitlement_reconciliation_snapshot(p_account,p_project);
 -- Use actual funded intervals, never the cumulative renewal start and never
 -- merge across a gap. An activated upgrade retires the ordinary source,
 -- but its entire interval requires review if any consumed source is disputed
 -- or refunded. Full capture refund of an upgrade is NOT full target refund.
 select count(*) filter(where x.review_status='independent_paid_segment'),
 count(*) filter(where x.review_status not in ('independent_paid_segment','fully_refunded_review')),
 count(*) filter(where x.review_status='fully_refunded_review')
 into clean_count,review_count,full_count
 from jsonb_to_recordset(snapshot->'paid_segments') as x(
 starts_at timestamptz,expires_at timestamptz,review_status text,replaced_by_upgrade uuid)
 where x.replaced_by_upgrade is null and x.starts_at<=p_at and p_at<x.expires_at;
 select min(x.starts_at) into next_start
 from jsonb_to_recordset(snapshot->'paid_segments') as x(
 starts_at timestamptz,expires_at timestamptz,review_status text,replaced_by_upgrade uuid)
 where x.replaced_by_upgrade is null and x.review_status='independent_paid_segment'
 and x.starts_at>p_at and x.expires_at>x.starts_at;
 assessment:=jsonb_build_object('account_id',p_account,'project_id',p_project,'evaluated_at',p_at,
 'assessment_only',true,'authorization_changed',false,
 'paid_coverage_status',case
 when clean_count>0 then 'independent_segment_present'
 when review_count>0 then 'financial_review_required'
 when full_count>0 then 'fully_refunded_ordinary_only'
 else 'no_current_paid_segment_observed' end,
 'independent_segments',clean_count,'review_segments',review_count,
 'fully_refunded_ordinary_segments',full_count,'next_independent_segment_start',next_start,
 'trial_and_complimentary_evaluated',false,
 'requires_existing_entitlement_checks',true);
 return assessment;
end $$;
revoke all on function private.commercial_test_assess_paid_coverage(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-refund-entitlement-owner-read.sql blob f081db7cfbdabfa68938adef4a2e3e9168c555e0
-- Disabled-by-default TESTING001 candidate. Apply after reconciliation and coverage assessment.
-- Narrow hold on a fully refunded ordinary CURRENT billing segment only.
-- Does not change public visibility, publishing writes, renewal calculations,
-- legacy/trial access or any billing rows. Do not enable before full end-to-end
-- authorization integration. In particular a future renewal pointer can hide
-- an earlier refunded segment; that case remains review-only here.

create table private.commercial_test_refund_entitlement_release(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.commercial_test_refund_entitlement_release(singleton,enabled) values(true,false);
alter table private.commercial_test_refund_entitlement_release enable row level security;
revoke all on private.commercial_test_refund_entitlement_release from public,anon,authenticated,service_role;

-- Read path must use a single statement MVCC snapshot, not transaction locks.
-- This is a restriction, never a new permission. An ambiguous or incomplete
-- classification is left to existing authorization and human review.
create function private.commercial_test_full_refund_read_hold(p_account uuid,p_project uuid,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(
 exists(select 1 from private.commercial_test_refund_entitlement_release where singleton and enabled)
 and exists(
 select 1 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join private.commercial_test_entitlement_reconciliation_segments s
  on s.account_id=b.owner_user_id and s.project_id=b.project_id and s.provider_payment_id=b.razorpay_payment_id
 where b.owner_user_id=p_account and b.project_id=p_project
 and b.pricing_version='bmw-commercial-test-v1' and b.billing_status='active'
 and private.commercial_test_billing_matches_settlement(b)
 and s.lane='ordinary' and s.replaced_by_upgrade is null
 and s.review_status='fully_refunded_review' and s.refunded_minor=s.captured_minor
 and s.starts_at=b.billing_period_start and s.expires_at=b.billing_period_end
 and s.starts_at<=p_at and p_at<s.expires_at
 and not exists(
 select 1 from private.commercial_test_entitlement_reconciliation_segments other
 where other.account_id=p_account and other.project_id=p_project and other.replaced_by_upgrade is null
 and other.purchase_id<>s.purchase_id and other.starts_at<=p_at and p_at<other.expires_at
 and other.review_status<>'fully_refunded_review'
 )
 ),false);
$$;
revoke all on function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- Owner reader only. Retain all original checks, and fall through to the
-- existing independently validated complimentary access path before any hold.
CREATE OR REPLACE FUNCTION public.get_my_site_publishing_entitlement(p_project_id uuid)
 RETURNS TABLE(entitlement_status text, entitlement_type text, starts_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); b public.site_billing_accounts%rowtype; state text; refund_hold boolean:=false;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 state:=private.test_checkout_state(p_project_id,v_owner,v_now);
 select x.* into b from public.site_billing_accounts x where x.project_id=p_project_id and x.owner_user_id=v_owner;
 if state='active' and b.pricing_version='bmw-commercial-test-v1' then
   refund_hold:=private.commercial_test_full_refund_read_hold(v_owner,p_project_id,v_now);
 end if;
 if state='active' and not refund_hold then
   if b.pricing_version='bmw-commercial-test-v1' then
     return query select 'active'::text,'paid'::text,private.commercial_test_paid_coverage_start(b),b.billing_period_end
     where private.commercial_test_paid_coverage_start(b) is not null;
   else
     return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end;
   end if;
   return;
 end if;
 if exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner and x.project_id=p_project_id) then
   return query select 'active'::text,'complimentary'::text,min(t.starts_at),(select max(z.expires_at) from private.commercial_test_access_periods z where z.pass_id=c.pass_id)
    from private.commercial_test_access_claims c join private.commercial_test_access_periods t on t.pass_id=c.pass_id
    where c.account_id=v_owner and c.project_id=p_project_id and t.starts_at<=v_now and t.expires_at>v_now
    and private.commercial_test_has_access_pass(v_owner,p_project_id,c.package_id,v_now) group by c.pass_id having count(*)>0;
   if found then return;end if;
   if exists(select 1 from private.commercial_test_access_claims c where c.account_id=v_owner and c.project_id=p_project_id
     and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
     and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id))
    and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
     return query select 'eligible'::text,'complimentary'::text,null::timestamptz,null::timestamptz;return;
   end if;
 end if;
 if refund_hold then return query select 'unavailable'::text,'paid'::text,null::timestamptz,null::timestamptz; return; end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.commercial_test_access_bindings x where x.account_id=v_owner) and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$function$;

-- SOURCE: supabase/proposals/commercial-test-refund-entitlement-publication.sql blob e5ea2f5d8498731f204dbc9c46b962038011f3a4
-- TESTING001 proposal only. Apply after refund-entitlement-owner-read and
-- access-publishing, with the refund release switch still disabled.
-- Preserve legal, ownership, trial, legacy, active complimentary and paid
-- capture checks. Pending passes still must be activated and verified by
-- the existing publication trigger; this guard grants no access itself.
-- This is a narrow current-ordinary-payment hold, not a refund scheduler.
-- No publication deletion, billing mutation or expiry worker change.

CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and not private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp()) and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and p.status='published') then return false;end if;
 -- A pass-associated project must never inherit the unenforced legacy public bypass.
 if exists(select 1 from private.commercial_test_access_bindings b where b.project_id=p_project_id) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if exists(select 1 from public.site_projects p where p.id=p_project_id and private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp())) then
   return private.site_project_has_preview_entitlement(p_project_id);
 end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
CREATE OR REPLACE FUNCTION private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner and (b.project_id,b.package_id) is distinct from (v_draft.project_id,v_draft.package_id)) then
    raise exception 'access_account_already_bound' using errcode='55000';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  -- The project lock above serializes verified refunds with this check.
  if private.commercial_test_full_refund_read_hold(v_owner,v_project_id,clock_timestamp())
    and not private.commercial_test_has_access_pass(v_owner,v_project_id,v_draft.package_id,clock_timestamp())
    and not exists(select 1 from private.commercial_test_access_claims c
      where c.account_id=v_owner and c.project_id=v_project_id and c.package_id=v_draft.package_id
      and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled)
      and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
      and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)) then
    raise exception 'commercial_full_refund_publishing_restricted' using errcode='55000';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  if not private.site_legal_action_allowed(v_owner,v_project_id,p_site_draft_id,p_expected_revision) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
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

-- SOURCE: supabase/proposals/commercial-test-refund-entitlement-renewal-chain.sql blob 46425e158ae0fc9c83f5f1c230dd937ea2fdece5
-- TESTING001 only, after refund-entitlement-publication. Same disabled gate.
-- Follow only exact, contiguous, ordinary settlement links from the verified
-- billing head. A missing link or upgrade boundary is not grounds for denial.
-- Never infer a refund from aggregate coverage_starts_at.

create or replace function private.commercial_test_full_refund_read_hold(p_account uuid,p_project uuid,p_at timestamptz)
returns boolean language sql stable security definer set search_path='' as $$
 with recursive chain as (
 select s.order_id,s.provider_order_id,s.prior_provider_order_id,s.prior_expires_at,
 s.starts_at,s.expires_at,1 as depth
 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join private.commercial_test_settlements s on s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=s.order_id and f.account_id=b.owner_user_id and f.project_id=b.project_id
 where b.owner_user_id=p_account and b.project_id=p_project
 and b.pricing_version='bmw-commercial-test-v1' and b.billing_status='active'
 and private.commercial_test_billing_matches_settlement(b)
 and f.replaced_by_upgrade is null and s.starts_at=b.billing_period_start and s.expires_at=b.billing_period_end
 and p_at<b.billing_period_end
 union all
 select parent.order_id,parent.provider_order_id,parent.prior_provider_order_id,parent.prior_expires_at,
 parent.starts_at,parent.expires_at,child.depth+1
 from chain child join private.commercial_test_settlements parent on parent.provider_order_id=child.prior_provider_order_id
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=parent.order_id and f.account_id=p_account and f.project_id=p_project
 where child.depth<128 and p_at<child.starts_at
 and parent.expires_at=child.prior_expires_at and parent.expires_at=child.starts_at
 and parent.starts_at<child.starts_at and f.replaced_by_upgrade is null
 )
 select coalesce(
 exists(select 1 from private.commercial_test_refund_entitlement_release where singleton and enabled)
 and exists(select 1 from chain c
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=c.order_id and f.account_id=p_account and f.project_id=p_project
 where c.starts_at<=p_at and p_at<c.expires_at
 and f.review_status='fully_refunded_review' and f.refunded_minor=f.captured_minor and f.replaced_by_upgrade is null
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments other
 where other.account_id=p_account and other.project_id=p_project and other.replaced_by_upgrade is null
 and other.starts_at<=p_at and p_at<other.expires_at
 and (other.lane,other.purchase_id) is distinct from (f.lane,f.purchase_id)
 and other.review_status<>'fully_refunded_review')
 -- Unknown/unmatched overlapping raw evidence is a reason for manual review,
 -- not an excuse to suppress independently purchased access.
 and not exists(select 1 from private.commercial_test_settlements raw
 join private.site_test_payment_orders o on o.id=raw.order_id
 where o.owner_user_id=p_account and o.project_id=p_project
 and raw.starts_at<=p_at and p_at<raw.expires_at
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments seen
 where seen.lane='ordinary' and seen.purchase_id=raw.order_id and seen.account_id=p_account and seen.project_id=p_project))
 and not exists(select 1 from private.commercial_test_upgrade_settlements raw
 join private.commercial_test_upgrade_activations a on a.reservation_id=raw.reservation_id
 where raw.account_id=p_account and raw.project_id=p_project and raw.starts_at<=p_at and p_at<raw.expires_at
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments seen
 where seen.lane='upgrade' and seen.purchase_id=raw.reservation_id and seen.account_id=p_account and seen.project_id=p_project))
 ),false);
$$;
revoke all on function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

-- SOURCE: supabase/proposals/commercial-test-dispute-ingestion.sql blob 79340ac5c7619d9933ec9e79b84e2c6516054a41
-- TESTING001 proposal only. Must follow private dispute ledger and hold triggers.
-- No provider credentials in SQL. The service caller must independently verify
-- the signed raw body and provider identity before invoking this entry point.

create table private.commercial_test_dispute_ingestion_release(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.commercial_test_dispute_ingestion_release values(true,false);
alter table private.commercial_test_dispute_ingestion_release enable row level security;
revoke all on private.commercial_test_dispute_ingestion_release from public,anon,authenticated,service_role;
create function public.commercial_test_ingest_verified_dispute(
 p_mode text,p_event text,p_dispute text,p_payment text,p_order text,p_capture integer,
 p_amount integer,p_deducted integer,p_currency text,p_kind text,p_status text,
 p_event_at timestamptz,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_mode is distinct from 'test' then raise exception 'dispute_test_mode_required';end if;
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_event is distinct from 'sha256:'||p_hash then
   raise exception 'dispute_signed_digest_required';
 end if;
 perform 1 from private.commercial_test_dispute_ingestion_release where singleton and enabled for share;
 if not found then raise exception 'dispute_ingestion_disabled';end if;
 return private.commercial_test_record_dispute_event(p_mode,p_event,p_dispute,p_payment,p_order,p_capture,p_amount,p_deducted,p_currency,p_kind,p_status,p_event_at,p_hash);
end $$;
revoke all on function public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text) to service_role;

set constraints all immediate;
do $$begin
 if has_function_privilege('anon','public.commercial_test_template_catalogue(text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_template_catalogue(text)','EXECUTE') then raise exception 'catalogue ACL';end if;
 if has_function_privilege('anon','public.commercial_test_prepare_monthly_quote(uuid)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_prepare_monthly_quote(uuid)','EXECUTE') then raise exception 'monthly ACL';end if;
 if has_function_privilege('authenticated','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') or has_function_privilege('anon','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') or not has_function_privilege('service_role','public.commercial_test_record_verified_refund(text,text,text,integer,integer,text,timestamptz)','EXECUTE') then raise exception 'refund ACL';end if;
 if has_function_privilege('authenticated','public.bmw_affiliate_register()','EXECUTE') or has_function_privilege('anon','public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text)','EXECUTE') or not has_function_privilege('authenticated','public.bmw_test_affiliate_apply(text,text,text,text,text,text,boolean,boolean,text)','EXECUTE') then raise exception 'affiliate ACL';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and (c.relname like 'commercial_test_%' or c.relname='bmw_test_affiliate_applications') and (not c.relrowsecurity or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE') or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'unsafe table access';end if;
 if (select enabled from private.commercial_test_checkout_release) or (select enabled from private.commercial_test_monthly_release) or (select enabled from private.commercial_test_flex_release) or (select enabled from private.commercial_test_access_publish_release) or (select enabled from private.commercial_test_growth_release) or (select enabled from private.commercial_test_exception_checkout_release) or (select enabled from private.commercial_test_exception_rate_release) then raise exception 'release unexpectedly open';end if;
 if exists(select 1 from private.commercial_test_verified_commission_review where payable) then raise exception 'payable review';end if;
end$$;

do $$declare s record;r record;begin
 for s in select * from pg_temp.commercial_preflight_snapshots loop
 select * into strict r from pg_temp.commercial_preflight_fingerprint(s.rel,s.cols);
 if (s.row_count,s.fingerprint) is distinct from (r.row_count,r.fingerprint) then raise exception 'existing data changed or concurrent write: %',s.rel;end if;
 end loop;
 if has_function_privilege('anon','public.commercial_test_owner_revise_monthly(text,integer,integer,text)','EXECUTE') or has_function_privilege('service_role','public.commercial_test_owner_revise_monthly(text,integer,integer,text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_owner_revise_monthly(text,integer,integer,text)','EXECUTE') then raise exception 'monthly owner ACL';end if;
end$$;
select '28-proposal preservation rehearsal passed' as result,count(*) as unchanged_tables,sum(row_count) as preserved_rows from pg_temp.commercial_preflight_snapshots;
do $$begin if has_function_privilege('anon','public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_schedule_short_offer(text,text,integer,text,integer,timestamptz,timestamptz,text)','EXECUTE') then raise exception 'short campaign ACL';end if;end$$;
do $$begin if has_function_privilege('anon','public.commercial_test_review_upgrade(uuid,integer)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_review_upgrade(uuid,integer)','EXECUTE') then raise exception 'upgrade review ACL';end if;end$$;
do $$begin if (select enabled from private.commercial_test_upgrade_reservation_release) or has_function_privilege('anon','public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer)','EXECUTE') or has_function_privilege('service_role','public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer)','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_reserve_upgrade_review(uuid,integer,uuid,uuid,integer,integer)','EXECUTE') then raise exception 'upgrade reservation gate or ACL';end if;end$$;
do $$declare rel text; role_name text;begin
 foreach rel in array array['private.commercial_test_upgrade_submission_intents','private.commercial_test_upgrade_provider_orders','private.commercial_test_upgrade_captures'] loop
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'upgrade evidence ACL: % %',rel,role_name;end if;
  end loop;
 end loop;
 if exists(select 1 from private.commercial_test_upgrade_submission_intents) or exists(select 1 from private.commercial_test_upgrade_provider_orders) or exists(select 1 from private.commercial_test_upgrade_captures) then raise exception 'unexpected upgrade evidence';end if;
end$$;
do $$declare rel text;role_name text;fn text;begin
 if (select enabled from private.commercial_test_upgrade_activation_release) then raise exception 'activation gate open';end if;
 foreach rel in array array['private.commercial_test_upgrade_settlements','private.commercial_test_upgrade_credit_consumptions','private.commercial_test_upgrade_activations','private.commercial_test_upgrade_clearances','private.commercial_test_upgrade_activation_release'] loop
  if not exists(select 1 from pg_class c where c.oid=rel::regclass and c.relrowsecurity) then raise exception 'missing RLS %',rel;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'unsafe upgrade table % %',rel,role_name;end if;
  end loop;
 end loop;
 foreach fn in array array['private.commercial_test_validate_upgrade_capture(uuid)','private.commercial_test_stage_upgrade_ledger(uuid)','private.commercial_test_activate_upgrade(uuid,uuid)','private.commercial_test_require_upgrade_clearance(uuid,uuid)'] loop
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,fn,'EXECUTE') then raise exception 'unsafe upgrade function % %',fn,role_name;end if;
  end loop;
 end loop;
 if exists(select 1 from private.commercial_test_upgrade_settlements) or exists(select 1 from private.commercial_test_upgrade_credit_consumptions) or exists(select 1 from private.commercial_test_upgrade_activations) or exists(select 1 from private.commercial_test_upgrade_clearances) then raise exception 'unexpected activation evidence';end if;
end $$;
do $$begin
 if has_function_privilege('anon','public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)','EXECUTE') or has_function_privilege('service_role','public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)','EXECUTE') or not has_function_privilege('authenticated','public.get_my_commercial_test_billing_history(uuid,integer,timestamptz,uuid,text)','EXECUTE') then raise exception 'history ACL';end if;
 if has_function_privilege('anon','public.commercial_test_my_upgrade_review_reservation()','EXECUTE') or has_function_privilege('service_role','public.commercial_test_my_upgrade_review_reservation()','EXECUTE') or not has_function_privilege('authenticated','public.commercial_test_my_upgrade_review_reservation()','EXECUTE') then raise exception 'recovery ACL';end if;
 if has_function_privilege('authenticated','public.complete_site_test_payment_order(text,text,integer,text)','EXECUTE') or has_function_privilege('anon','public.complete_site_test_payment_order(text,text,integer,text)','EXECUTE') or not has_function_privilege('service_role','public.complete_site_test_payment_order(text,text,integer,text)','EXECUTE') then raise exception 'renewal fulfillment ACL';end if;
end $$;
select '33-proposal candidate preservation rehearsal passed' result,count(*) unchanged_tables,sum(row_count) preserved_rows from pg_temp.commercial_preflight_snapshots;

do $$declare rel record; role_name text; fn text; enabled boolean;
begin
 for rel in select c.oid,n.nspname,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind='r' and c.relname like 'commercial_test_%' loop
  if not rel.relrowsecurity then raise exception 'missing RLS %',rel.relname;end if;
  if rel.relname like '%_release' then
   execute format('select coalesce(bool_or(enabled),false) from %I.%I',rel.nspname,rel.relname) into enabled;
   if enabled then raise exception 'release unexpectedly open %',rel.relname;end if;
  end if;
 end loop;
 foreach fn in array array['private.commercial_test_record_dispute_event(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text)','private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz)','private.commercial_test_assess_paid_coverage(uuid,uuid,timestamptz)','private.commercial_test_entitlement_reconciliation_snapshot(uuid,uuid)'] loop
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,fn,'EXECUTE') then raise exception 'private function ACL % %',role_name,fn;end if;
  end loop;
 end loop;
 fn:='public.commercial_test_ingest_verified_dispute(text,text,text,text,text,integer,integer,integer,text,text,text,timestamptz,text)';
 if has_function_privilege('anon',fn,'EXECUTE') or has_function_privilege('authenticated',fn,'EXECUTE') or not has_function_privilege('service_role',fn,'EXECUTE') then raise exception 'dispute bridge ACL';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,'private.commercial_test_dispute_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege(role_name,'private.commercial_test_entitlement_review_records','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'private financial ledger ACL %',role_name;end if;
 end loop;
 if exists(select 1 from private.commercial_test_dispute_events) or exists(select 1 from private.commercial_test_upgrade_verified_refunds) or exists(select 1 from private.commercial_test_entitlement_review_records) then raise exception 'unexpected new evidence';end if;
end $$;
select '47-proposal candidate preservation rehearsal passed' result,count(*) unchanged_tables,sum(row_count) preserved_rows from pg_temp.commercial_preflight_snapshots;

create temp table postflight_existing_access as select id,owner_user_id,private.site_project_has_preview_entitlement(id) preview_access,public.site_project_has_public_entitlement(id) public_access,pg_temp.existing_owner_entitlement(id,owner_user_id) owner_access from public.site_projects;
select count(*) as monitored_projects,count(*) filter(where a.preview_access) as preview_before,count(*) filter(where b.preview_access) as preview_after,count(*) filter(where a.public_access) as public_before,count(*) filter(where b.public_access) as public_after,count(*) filter(where a.preview_access is distinct from b.preview_access) as preview_mismatches,count(*) filter(where a.public_access is distinct from b.public_access) as public_mismatches,count(*) filter(where a.owner_access is distinct from b.owner_access) as owner_mismatches from preflight_existing_access a full join postflight_existing_access b using(id,owner_user_id);
do $$begin
 if exists(select 1 from pg_temp.preflight_existing_access a full join pg_temp.postflight_existing_access b using(id,owner_user_id)
 where a.id is null or b.id is null or a.preview_access is distinct from b.preview_access or a.public_access is distinct from b.public_access or a.owner_access is distinct from b.owner_access)
 then raise exception 'existing_entitlement_decision_changed';end if;
end $$;
rollback;
