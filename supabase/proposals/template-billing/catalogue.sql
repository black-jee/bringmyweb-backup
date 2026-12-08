-- REVIEW ONLY. Not a migration; do not install on hosted databases.
-- No changes to existing orders, entitlement tables, RPCs, grants or release gates.
begin;
create table private.template_pricing_releases (
  package_id text not null check (package_id ~ '^tpl_[a-z0-9_]+$'),
  pricing_revision integer not null check (pricing_revision > 0),
  plan_id text not null check (plan_id ~ '^publish_[a-z0-9_]+$'),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency = 'INR'),
  duration_days integer not null check (duration_days between 1 and 3660),
  primary key (package_id, pricing_revision, plan_id)
);
-- Activation is independent by template and payment mode. A pointer identifies
-- an exact existing offer, so partial or missing releases cannot be resolved.
create table private.template_pricing_active_offers (
  package_id text not null,
  payment_mode text not null check (payment_mode in ('test','live')),
  plan_id text not null,
  pricing_revision integer not null,
  primary key (package_id, payment_mode, plan_id),
  foreign key (package_id, pricing_revision, plan_id)
    references private.template_pricing_releases(package_id, pricing_revision, plan_id)
);
alter table private.template_pricing_releases enable row level security;
alter table private.template_pricing_active_offers enable row level security;
revoke all on private.template_pricing_releases, private.template_pricing_active_offers from public, anon, authenticated, service_role;
create function private.reject_template_pricing_revision_change()
returns trigger language plpgsql set search_path = '' as $function$
begin
  raise exception 'template_pricing_revision_immutable' using errcode = '23514';
end;
$function$;
revoke all on function private.reject_template_pricing_revision_change() from public, anon, authenticated, service_role;
create trigger template_pricing_revision_immutable
before update or delete on private.template_pricing_releases
for each row execute function private.reject_template_pricing_revision_change();
-- Only trusted deployment code may resolve offers; callers must obtain the
-- package from the locked project/draft, not from browser supplied metadata.
create function private.resolve_template_pricing_offer(p_package_id text,p_payment_mode text,p_plan_id text)
returns table(package_id text, pricing_revision integer, plan_id text, amount_minor integer, currency text, duration_days integer)
language sql stable security invoker set search_path = '' as $function$
  select r.package_id,r.pricing_revision,r.plan_id,r.amount_minor,r.currency,r.duration_days
  from private.template_pricing_active_offers a
  join private.template_pricing_releases r using(package_id,pricing_revision,plan_id)
  where a.package_id=p_package_id and a.payment_mode=p_payment_mode and a.plan_id=p_plan_id
$function$;
revoke all on function private.resolve_template_pricing_offer(text,text,text) from public, anon, authenticated, service_role;
insert into private.template_pricing_releases(package_id,pricing_revision,plan_id,amount_minor,currency,duration_days)
select p.package_id,1,v.plan_id,v.amount_minor,'INR',v.duration_days
from (values ('tpl_biostudio_v1'),('tpl_dimw_universal_business_v1'),('tpl_leadflow_digital_agency_v1'),('tpl_skillbridge_education_v1')) p(package_id)
cross join (values ('publish_1_month',30000,30),('publish_3_months',70000,90),('publish_6_months',120000,180)) v(plan_id,amount_minor,duration_days);
-- Seed TEST pointers only. Live offers must be explicitly activated in a later
-- coordinated release. This proposal cannot independently enable checkout.
insert into private.template_pricing_active_offers(package_id,payment_mode,plan_id,pricing_revision)
select package_id,'test',plan_id,pricing_revision from private.template_pricing_releases;
commit;
