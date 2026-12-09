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
