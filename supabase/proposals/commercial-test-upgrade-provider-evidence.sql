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
   if exists(select 1 from private.site_test_payment_orders o where o.provider_order_id=new.provider_order_id)
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.provider_order_id=new.provider_order_id)
   then raise exception 'commercial_upgrade_provider_order_collision' using errcode='23514';end if;
 else
   if exists(select 1 from private.site_test_payment_orders o where o.provider_payment_id=new.provider_payment_id)
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.provider_payment_id=new.provider_payment_id)
   then raise exception 'commercial_upgrade_provider_payment_collision' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_upgrade_provider_evidence() from public,anon,authenticated,service_role;
create trigger commercial_upgrade_provider_order_guard before insert on private.commercial_test_upgrade_provider_orders for each row execute function private.commercial_test_guard_upgrade_provider_evidence();
create trigger commercial_upgrade_capture_guard before insert on private.commercial_test_upgrade_captures for each row execute function private.commercial_test_guard_upgrade_provider_evidence();
-- No grants or public RPC until the provider adapter and symmetric collision
-- checks in legacy writers have been verified. Capture evidence alone must never
-- unlock publishing, consume credit, or unblock a quarantined submission.
