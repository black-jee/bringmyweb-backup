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
