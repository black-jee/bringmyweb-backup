-- ISOLATED fixture. Requires an empty disposable DB, NOT a hosted database.
-- Run bootstrap, catalogue.sql, base-order-snapshot.sql, then this file's
-- assertions; see snapshot-fixture-bootstrap.pg17.sql.
begin;
insert into public.site_package_releases values ('tpl_biostudio_v1','1.0.0',1,true),('tpl_dimw_universal_business_v1','1.0.0',1,true);
insert into public.site_drafts values ('p1','u1','tpl_biostudio_v1','1.0.0',1),('p2','u2','tpl_dimw_universal_business_v1','1.0.0',1);
-- Existing integration can still insert legacy rows in this compatibility phase.
insert into private.site_publishing_orders(id,project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,payment_mode)
values ('legacy','p1','u1','publish_1_month',30000,'INR',30,'test');
insert into private.site_publishing_orders(id,project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,payment_mode,pricing_package_id,pricing_revision)
values ('new','p1','u1','publish_1_month',30000,'INR',30,'test','tpl_biostudio_v1',1);
insert into private.template_pricing_releases values ('tpl_biostudio_v1',2,'publish_1_month',9900,'INR',30);
update private.template_pricing_active_offers set pricing_revision=2 where package_id='tpl_biostudio_v1' and payment_mode='test' and plan_id='publish_1_month';
-- The previously purchased offer remains valid after a price change.
update private.site_publishing_orders set status='paid' where id='new';
do $test$
begin
  if not exists(select 1 from private.site_publishing_orders where id='new' and amount_minor=30000 and pricing_revision=1 and status='paid') then raise exception 'prior terms lost'; end if;
  begin
    insert into private.site_publishing_orders values ('wrong','p1','u1','publish_1_month',30000,'INR',30,'test','pending','tpl_dimw_universal_business_v1',1);
    raise exception 'cross-template accepted';
  exception when check_violation then null; end;
  begin
    insert into private.site_publishing_orders values ('wrong','p1','u1','publish_1_month',30000,'INR',30,'live','pending','tpl_biostudio_v1',1);
    raise exception 'closed live offer accepted';
  exception when check_violation then null; end;
  begin
    insert into private.site_publishing_orders values ('wrong','p1','u2','publish_1_month',9900,'INR',30,'test','pending','tpl_biostudio_v1',2);
    raise exception 'wrong owner accepted';
  exception when check_violation then null; end;
  begin
    insert into private.site_publishing_orders values ('wrong','p1','u1','publish_1_month',30000,'INR',30,'test','pending','tpl_biostudio_v1',1);
    raise exception 'stale offer accepted';
  exception when check_violation then null; end;
  begin
    insert into private.site_publishing_orders values ('wrong','p1','u1','publish_1_month',1,'INR',30,'test','pending','tpl_biostudio_v1',2);
    raise exception 'incorrect charge accepted';
  exception when check_violation then null; end;
  begin
    update private.site_publishing_orders set pricing_revision=2,amount_minor=9900 where id='new';
    raise exception 'historic charge changed';
  exception when check_violation then null; end;
  begin
    update private.site_publishing_orders set pricing_revision=null,pricing_package_id=null where id='new';
    raise exception 'snapshot erased';
  exception when check_violation then null; end;
  begin
    update private.site_publishing_orders set pricing_revision=1,pricing_package_id='tpl_biostudio_v1' where id='legacy';
    raise exception 'legacy history inferred';
  exception when check_violation then null; end;
end;
$test$;
insert into private.site_publishing_orders values ('future','p1','u1','publish_1_month',9900,'INR',30,'test','pending','tpl_biostudio_v1',2);
update private.site_publishing_orders set project_id=null,owner_user_id=null where id='new';
rollback;
