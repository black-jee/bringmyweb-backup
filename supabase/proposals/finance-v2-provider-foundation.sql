-- Provider submission and capture evidence. Test-only; never grants access.
-- A committed claim is never retried as a second provider POST.
create table private.finance_v2_provider_orders(
 order_id uuid primary key references private.finance_v2_orders(id),
 receipt text not null unique check(receipt ~ '^fv2_[0-9a-f]{32}$'),
 status text not null check(status in ('requesting','provider_unknown','created','captured')),
 provider_order_id text unique check(provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'),
 claimed_at timestamptz not null default clock_timestamp(),
 check((status in ('created','captured'))=(provider_order_id is not null))
);
create table private.finance_v2_captures(
 order_id uuid primary key references private.finance_v2_provider_orders(order_id),
 provider_order_id text not null unique,
 provider_payment_id text not null unique check(provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
 amount_minor integer not null check(amount_minor between 1000 and 10000000),
 currency text not null check(currency='INR'),
 provider_created_at timestamptz not null,
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table private.finance_v2_provider_orders enable row level security;
alter table private.finance_v2_captures enable row level security;
revoke all on private.finance_v2_provider_orders,private.finance_v2_captures from public,anon,authenticated,service_role;
-- Separate deployment readiness is intentionally false until fulfillment
-- and legacy cutover are proven; setting the pilot flag alone is insufficient.
alter table private.finance_v2_checkout_release add column provider_ready boolean not null default false;

create function public.finance_v2_claim_provider(p_order uuid,p_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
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
  or private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) not in ('new','trial','active','renewal','complimentary') then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
  insert into private.finance_v2_provider_orders(order_id,receipt,status) values(o.id,'fv2_'||replace(o.id::text,'-',''),'requesting') returning * into s;
  claimed:=true;
 end if;
 return jsonb_build_object('claimed',claimed,'order_id',o.id,'receipt',s.receipt,'status',s.status,'provider_order_id',s.provider_order_id,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days);
end $$;
revoke all on function public.finance_v2_claim_provider(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_claim_provider(uuid,uuid) to service_role;

create function public.finance_v2_provider_unknown(p_order uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update private.finance_v2_provider_orders set status='provider_unknown' where order_id=p_order and status='requesting';
 return found;
end $$;
revoke all on function public.finance_v2_provider_unknown(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_provider_unknown(uuid) to service_role;

create function public.finance_v2_attach_provider(p_order uuid,p_provider text,p_receipt text,p_amount integer,p_currency text) returns boolean
language plpgsql security definer set search_path='' as $$
declare s private.finance_v2_provider_orders%rowtype; o private.finance_v2_orders%rowtype;
begin
 select * into s from private.finance_v2_provider_orders where order_id=p_order for update;
 if not found then raise exception 'finance_v2_provider_claim_missing' using errcode='55000';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 if p_provider is null or p_provider !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_receipt is distinct from s.receipt or p_amount is distinct from o.amount_minor or p_currency is distinct from o.currency then raise exception 'finance_v2_provider_identity_mismatch' using errcode='23514';end if;
 if s.provider_order_id is not null then
  if s.provider_order_id is distinct from p_provider then raise exception 'finance_v2_provider_identity_mismatch' using errcode='23514';end if;
  return true;
 end if;
 if s.status not in ('requesting','provider_unknown') then raise exception 'finance_v2_provider_state_invalid' using errcode='55000';end if;
 update private.finance_v2_provider_orders set status='created',provider_order_id=p_provider where order_id=p_order;
 return true;
end $$;
revoke all on function public.finance_v2_attach_provider(uuid,text,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_attach_provider(uuid,text,text,integer,text) to service_role;

create function public.finance_v2_record_capture(p_order uuid,p_provider text,p_payment text,p_amount integer,p_currency text,p_created timestamptz,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s private.finance_v2_provider_orders%rowtype; o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 select * into s from private.finance_v2_provider_orders where order_id=p_order for update;
 if not found or s.status not in ('created','captured') then raise exception 'finance_v2_provider_not_attached' using errcode='55000';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 if p_provider is distinct from s.provider_order_id or p_payment is null or p_payment !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_amount is distinct from o.amount_minor or p_currency is distinct from o.currency or p_created is null or not isfinite(p_created) or p_created<s.claimed_at-interval '5 minutes' or p_created>clock_timestamp()+interval '5 minutes' or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'finance_v2_capture_mismatch' using errcode='23514';end if;
 select * into c from private.finance_v2_captures where order_id=p_order;
 if found then
  if (c.provider_order_id,c.provider_payment_id,c.amount_minor,c.currency,c.provider_created_at,c.evidence_sha256) is distinct from (p_provider,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_capture_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'publication_pending',true);
 end if;
 insert into private.finance_v2_captures(order_id,provider_order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256) values(p_order,p_provider,p_payment,p_amount,p_currency,p_created,p_hash);
 update private.finance_v2_provider_orders set status='captured' where order_id=p_order;
 return jsonb_build_object('recorded',true,'duplicate',false,'publication_pending',true);
end $$;
revoke all on function public.finance_v2_record_capture(uuid,text,text,integer,text,timestamptz,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_record_capture(uuid,text,text,integer,text,timestamptz,text) to service_role;

-- Cancellation and submission use the same account lock. Once claimed,
-- a provider order cannot be cancelled merely because the customer closed checkout.
create or replace function public.finance_v2_cancel_unstarted(p_order uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor for update;
 if not found then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 if o.status='cancelled' then return true;end if;
 if o.status<>'reserved' or exists(select 1 from private.finance_v2_provider_orders where order_id=p_order) then raise exception 'finance_v2_order_requires_recovery' using errcode='55000';end if;
 update private.finance_v2_orders set status='cancelled',cancelled_at=clock_timestamp() where id=o.id;
 return true;
end $$;
-- Owner-scoped context for GET-based recovery; no credential exposure.
create function public.finance_v2_payment_context(p_order uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor;
 if not found then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 return jsonb_build_object('order_id',o.id,'status',coalesce(s.status,o.status),'provider_order_id',s.provider_order_id,'receipt',s.receipt,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days);
end $$;
revoke all on function public.finance_v2_payment_context(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_payment_context(uuid) to authenticated;
