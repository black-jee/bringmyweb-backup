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
