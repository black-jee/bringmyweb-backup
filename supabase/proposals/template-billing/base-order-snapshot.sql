-- REVIEW ONLY. Requires catalogue.sql and the existing mode-aware order schema.
-- Additive compatibility phase only. No current order RPCs or amount checks are replaced.
begin;
alter table private.template_pricing_releases
  add constraint template_pricing_exact_terms_unique unique
    (package_id, pricing_revision, plan_id, amount_minor, currency, duration_days);

alter table private.site_publishing_orders
  add column pricing_package_id text,
  add column pricing_revision integer,
  add constraint site_order_pricing_snapshot_pair check
    ((pricing_package_id is null) = (pricing_revision is null)),
  add constraint site_order_pricing_snapshot_terms_fk foreign key
    (pricing_package_id, pricing_revision, plan_id, amount_minor, currency, duration_days)
    references private.template_pricing_releases
    (package_id, pricing_revision, plan_id, amount_minor, currency, duration_days);

-- Existing orders remain legacy. No inference or backfill of their package.
-- New snapshot-bearing orders must match the selected project's owned draft
-- and the exact active offer for the order's payment mode at insertion.
create function private.guard_base_order_pricing_snapshot()
returns trigger language plpgsql security invoker set search_path = '' as $function$
begin
  if tg_op = 'UPDATE' then
    if new.pricing_package_id is distinct from old.pricing_package_id
       or new.pricing_revision is distinct from old.pricing_revision
       or (old.pricing_revision is not null and
          (new.plan_id,new.amount_minor,new.currency,new.duration_days,new.payment_mode)
          is distinct from
          (old.plan_id,old.amount_minor,old.currency,old.duration_days,old.payment_mode)) then
      raise exception 'order_pricing_snapshot_immutable' using errcode = '23514';
    end if;
    -- Existing provider-state transitions and account anonymization remain possible.
    return new;
  end if;
  if new.pricing_package_id is null and new.pricing_revision is null then
    -- Compatibility only: legacy RPCs are unchanged and still use old hard-coded
    -- amount constraints. A later coordinated release must require snapshots.
    return new;
  end if;
  if not exists (
    select 1 from public.site_drafts d
    join public.site_package_releases r
      on (r.package_id,r.package_version,r.schema_version) =
         (d.package_id,d.package_version,d.schema_version)
    where d.project_id=new.project_id and d.owner_user_id=new.owner_user_id
      and d.package_id=new.pricing_package_id and r.is_active
  ) then
    raise exception 'order_pricing_snapshot_project_mismatch' using errcode = '23514';
  end if;
  if not exists (
    select 1 from private.resolve_template_pricing_offer(new.pricing_package_id,new.payment_mode,new.plan_id) p
    where p.pricing_revision=new.pricing_revision and p.amount_minor=new.amount_minor
      and p.currency=new.currency and p.duration_days=new.duration_days
  ) then
    raise exception 'order_pricing_snapshot_offer_mismatch' using errcode = '23514';
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_base_order_pricing_snapshot()
  from public, anon, authenticated, service_role;
create trigger site_base_order_pricing_snapshot_guard
before insert or update on private.site_publishing_orders
for each row execute function private.guard_base_order_pricing_snapshot();
commit;
