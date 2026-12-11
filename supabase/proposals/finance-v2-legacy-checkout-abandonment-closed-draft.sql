-- CLOSED DRAFT: fixed-price legacy test checkouts only. Never grant service
-- execute until provider verification, late refund handling and deletion policy pass.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.finance_v2_account_payment_review(uuid)'::regprocedure)) is distinct from '54bdab406191251767bfc1ada9086d16' or md5(pg_get_functiondef('private.finance_v2_assert_paid_intent(uuid,uuid,uuid)'::regprocedure)) is distinct from '8035a1f244172acee0ea93130735618f' then raise exception 'legacy_abandonment_baseline_changed';end if;
 if private.finance_v2_refund_release_ready() then raise exception 'legacy_abandonment_release_not_closed';end if;
end $guard$;
create table private.finance_v2_legacy_checkout_abandonments(
 order_id uuid primary key references private.site_test_payment_orders(id) on delete restrict,
 account_id uuid not null, project_id uuid not null,
 provider_order_id text not null unique check(provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'),
 receipt text not null, amount_minor integer not null check(amount_minor in (30000,70000,120000)),
 observed_at timestamptz not null, evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 abandoned_at timestamptz not null default clock_timestamp()
);
alter table private.finance_v2_legacy_checkout_abandonments enable row level security;
revoke all on private.finance_v2_legacy_checkout_abandonments from public,anon,authenticated,service_role;
create trigger finance_v2_legacy_abandonment_immutable before update or delete on private.finance_v2_legacy_checkout_abandonments for each row execute function private.finance_v2_refund_commission_immutable();

create function private.finance_v2_legacy_abandonment_guard()
returns trigger language plpgsql security definer set search_path='' as $f$
begin
 if exists(select 1 from private.finance_v2_legacy_checkout_abandonments a where a.order_id=old.id) then
  if tg_op='DELETE' then raise exception 'legacy_abandoned_order_retained' using errcode='55000';end if;
  if new.status<>'failed' or (new.id,new.owner_user_id,new.project_id,new.provider_order_id,new.receipt,new.amount_minor,new.currency,new.plan_id,new.duration_days,new.provider_payment_id,new.paid_at,new.checkout_verified_at,new.replaced_by,new.commercial_terms_id,new.finalized_version_id,new.finalized_published_at,new.verification_status)
   is distinct from (old.id,old.owner_user_id,old.project_id,old.provider_order_id,old.receipt,old.amount_minor,old.currency,old.plan_id,old.duration_days,old.provider_payment_id,old.paid_at,old.checkout_verified_at,old.replaced_by,old.commercial_terms_id,old.finalized_version_id,old.finalized_published_at,old.verification_status)
  then raise exception 'legacy_abandoned_order_identity_retained' using errcode='55000';end if;
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $f$;
revoke all on function private.finance_v2_legacy_abandonment_guard() from public,anon,authenticated,service_role;
create trigger finance_v2_legacy_abandonment_guard before update or delete on private.site_test_payment_orders for each row execute function private.finance_v2_legacy_abandonment_guard();

create function public.finance_v2_service_abandon_legacy_checkout(p_order uuid,p_actor uuid,p_provider text,p_observed timestamptz,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare o private.site_test_payment_orders%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.site_test_payment_orders where id=p_order and owner_user_id=p_actor;
 perform pg_advisory_xact_lock(hashtextextended(o.owner_user_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||o.project_id::text,0));
 select * into strict o from private.site_test_payment_orders where id=p_order and owner_user_id=p_actor for update;
 if o.commercial_terms_id is not null or o.status<>'created' or o.currency<>'INR' or o.provider_order_id is distinct from p_provider or p_provider is null or o.project_id is null or o.provider_payment_id is not null or o.paid_at is not null or o.checkout_verified_at is not null or o.verification_status<>'pending' or o.replaced_by is not null or o.finalized_version_id is not null or o.finalized_published_at is not null
 or exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id) or private.finance_v2_account_payment_review(p_actor) then raise exception 'legacy_checkout_review_required' using errcode='55000';end if;
 if p_observed is null or not isfinite(p_observed) or p_observed>clock_timestamp() or p_observed<clock_timestamp()-interval '30 seconds' or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'legacy_checkout_evidence_required';end if;
 insert into private.finance_v2_legacy_checkout_abandonments(order_id,account_id,project_id,provider_order_id,receipt,amount_minor,observed_at,evidence_sha256) values(o.id,o.owner_user_id,o.project_id,o.provider_order_id,o.receipt,o.amount_minor,p_observed,p_hash);
 update private.site_test_payment_orders set status='failed',updated_at=clock_timestamp() where id=o.id;
 return jsonb_build_object('order_id',o.id,'project_id',o.project_id,'abandoned',true,'provider_cancelled',false);
end $f$;
revoke all on function public.finance_v2_service_abandon_legacy_checkout(uuid,uuid,text,timestamptz,text) from public,anon,authenticated,service_role;

-- Reuse the existing durable webhook ledger, not a second capture ledger.
-- No automatic refund, entitlement, commission or hold-release operation.
create function private.finance_v2_legacy_abandonment_has_late_capture(p_account uuid)
returns boolean language sql stable set search_path='' as $f$
 select exists(select 1 from private.finance_v2_legacy_checkout_abandonments a join private.site_test_payment_webhook_events e on e.order_id=a.order_id where a.account_id=p_account)
$f$;
revoke all on function private.finance_v2_legacy_abandonment_has_late_capture(uuid) from public,anon,authenticated,service_role;
create or replace function private.finance_v2_account_payment_review(p_account uuid)
returns boolean language sql stable set search_path='' as $f$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required and not private.finance_v2_abandonment_resolved(o.id))
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_provider_review_observations r on r.order_id=o.id where o.account_id=p_account and not private.finance_v2_abandonment_resolved(o.id))
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_pending_disputes r on r.order_id=o.id where o.account_id=p_account)
 or exists(select 1 from private.finance_v2_checkout_abandonments a join private.finance_v2_captures c on c.order_id=a.order_id where a.account_id=p_account and not private.finance_v2_abandonment_resolved(a.order_id))
 or private.finance_v2_legacy_abandonment_has_late_capture(p_account)
$f$;
-- Owner review projection retains late captures even when old order is not
-- eligible for normal checkout. No provider payload or customer contact details.
create function public.finance_v2_owner_legacy_late_capture_queue(p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); result jsonb;
begin
 if not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_limit';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.first_observed_at,x.order_id),'[]'::jsonb) into result from (
 select a.order_id,a.project_id,a.amount_minor,count(distinct e.provider_payment_id) payment_count,min(e.event_created_at) first_observed_at
 from private.finance_v2_legacy_checkout_abandonments a join private.site_test_payment_webhook_events e on e.order_id=a.order_id
 group by a.order_id,a.project_id,a.amount_minor order by min(e.event_created_at),a.order_id limit p_limit) x;
 return jsonb_build_object('target','Testing001','mode','test','records',result,'resolution_available',false);
end $f$;
revoke all on function public.finance_v2_owner_legacy_late_capture_queue(integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_legacy_late_capture_queue(integer) to authenticated;
commit;
