-- PROPOSAL ONLY. Do not install independently of mode-aware RPCs.
-- Existing records default to test; never infer live provenance from provider IDs.
-- Before release, all order creation, evidence ingestion, recovery and fulfillment
-- callers must explicitly bind the expected mode. The legacy RPCs must not be
-- usable for live orders. Verify in disposable PG17 and Testing001 first.
begin;

alter table private.site_publishing_orders
  add column payment_mode text not null default 'test',
  add constraint site_publishing_orders_payment_mode_check
    check (payment_mode in ('test', 'live')),
  add constraint site_publishing_orders_id_payment_mode_key
    unique (id, payment_mode);

alter table private.site_publishing_payment_evidence
  add column payment_mode text not null default 'test',
  add constraint site_publishing_evidence_payment_mode_check
    check (payment_mode in ('test', 'live')),
  add constraint site_publishing_evidence_order_mode_fk
    foreign key (order_id, payment_mode)
    references private.site_publishing_orders (id, payment_mode);

-- Prevent changing provenance after insertion, including by privileged writers.
create function private.reject_publishing_payment_mode_change()
returns trigger language plpgsql set search_path = '' as $function$
begin
  if new.payment_mode is distinct from old.payment_mode then
    raise exception 'payment_mode_immutable' using errcode = '23514';
  end if;
  return new;
end;
$function$;
revoke all on function private.reject_publishing_payment_mode_change()
  from public, anon, authenticated;

create trigger publishing_order_mode_immutable
before update on private.site_publishing_orders
for each row execute function private.reject_publishing_payment_mode_change();

create trigger publishing_evidence_mode_immutable
before update on private.site_publishing_payment_evidence
for each row execute function private.reject_publishing_payment_mode_change();

-- This package provides integrity constraints only, not a complete live lane.
-- Do not enable live checkout: existing RPCs still default to test and
-- entitlement readers/fulfillment must be audited for mode enforcement.
commit;
