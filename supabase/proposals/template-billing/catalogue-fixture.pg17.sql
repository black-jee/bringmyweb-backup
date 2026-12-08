-- Disposable PostgreSQL fixture only. Run after catalogue.sql as owner.
begin;
do $fixture$
declare v integer;
begin
  if (select count(*) from private.template_pricing_releases) <> 12 then raise exception 'seed count'; end if;
  if (select count(*) from private.template_pricing_active_offers) <> 12 then raise exception 'pointer count'; end if;
  if exists(select 1 from private.template_pricing_active_offers where payment_mode='live') then raise exception 'live enabled'; end if;
  if exists(select 1 from private.resolve_template_pricing_offer('tpl_biostudio_v1','live','publish_1_month')) then raise exception 'mode fallback'; end if;
  if exists(select 1 from private.resolve_template_pricing_offer('tpl_unknown_v1','test','publish_1_month')) then raise exception 'package fallback'; end if;
  if exists(select 1 from private.resolve_template_pricing_offer('tpl_biostudio_v1','test','unknown')) then raise exception 'plan fallback'; end if;
  insert into private.template_pricing_releases values ('tpl_biostudio_v1',2,'publish_1_month',9900,'INR',30);
  update private.template_pricing_active_offers set pricing_revision=2 where package_id='tpl_biostudio_v1' and payment_mode='test' and plan_id='publish_1_month';
  select amount_minor into v from private.resolve_template_pricing_offer('tpl_biostudio_v1','test','publish_1_month');
  if v is distinct from 9900 then raise exception 'revision not applied'; end if;
  select amount_minor into v from private.resolve_template_pricing_offer('tpl_dimw_universal_business_v1','test','publish_1_month');
  if v is distinct from 30000 then raise exception 'cross-template change'; end if;
  select amount_minor into v from private.template_pricing_releases where package_id='tpl_biostudio_v1' and pricing_revision=1 and plan_id='publish_1_month';
  if v is distinct from 30000 then raise exception 'history changed'; end if;
  begin
    update private.template_pricing_releases set amount_minor=1 where package_id='tpl_biostudio_v1';
    raise exception 'mutation accepted';
  exception when check_violation then null;
  end;
  begin
    delete from private.template_pricing_releases where package_id='tpl_biostudio_v1';
    raise exception 'deletion accepted';
  exception when check_violation then null;
  end;
  begin
    update private.template_pricing_active_offers set pricing_revision=2 where package_id='tpl_dimw_universal_business_v1';
    raise exception 'cross-template revision accepted';
  exception when foreign_key_violation then null;
  end;
  if exists(select 1 from pg_catalog.pg_roles r where rolname in ('anon','authenticated','service_role') and (has_table_privilege(rolname,'private.template_pricing_releases','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') or has_table_privilege(rolname,'private.template_pricing_active_offers','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') or has_function_privilege(rolname,'private.resolve_template_pricing_offer(text,text,text)','EXECUTE'))) then raise exception 'unexpected grants'; end if;
end;
$fixture$;
rollback;
