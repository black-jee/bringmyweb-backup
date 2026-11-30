-- Fail-closed database barrier for creation of new Site Studio payment orders.
-- This is deliberately separate from preview/publication release predicates.
-- Existing payment evidence, fulfillment, webhook retry, reconciliation and
-- account-deletion recovery UPDATE paths remain available while readiness=false.

create table private.site_studio_schema_installation_state (
  singleton boolean primary key default true check (singleton is true),
  ready boolean not null default false,
  verified_at timestamptz,
  verification_reference text,
  updated_at timestamptz not null default now(),
  constraint site_studio_schema_installation_state_consistency check (
    (ready = false and verified_at is null)
    or (ready = true and verified_at is not null)
  )
);

insert into private.site_studio_schema_installation_state(singleton, ready)
values (true, false);

alter table private.site_studio_schema_installation_state enable row level security;
revoke all on table private.site_studio_schema_installation_state
  from public, anon, authenticated, service_role;

comment on table private.site_studio_schema_installation_state is
  'Privileged, fail-closed marker proving the complete Site Studio database schema and security contract has been verified. Not a preview or publication entitlement switch.';

create or replace function private.site_studio_schema_installation_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((
    select s.ready and s.verified_at is not null
      from private.site_studio_schema_installation_state s
     where s.singleton = true
  ), false);
$function$;

revoke all on function private.site_studio_schema_installation_ready()
  from public, anon, authenticated, service_role;

create or replace function private.guard_site_studio_payment_order_creation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not coalesce((select private.site_studio_schema_installation_ready()), false) then
    raise exception 'site_studio_schema_not_ready'
      using errcode = '55000';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_site_studio_payment_order_creation()
  from public, anon, authenticated, service_role;

create trigger site_publishing_order_schema_readiness
before insert on private.site_publishing_orders
for each row execute function private.guard_site_studio_payment_order_creation();

create trigger site_test_payment_order_schema_readiness
before insert on private.site_test_payment_orders
for each row execute function private.guard_site_studio_payment_order_creation();

comment on function private.site_studio_schema_installation_ready() is
  'Independent fail-closed schema-installation readiness predicate. Intentionally distinct from preview/publication release readiness.';
