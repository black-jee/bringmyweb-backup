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
