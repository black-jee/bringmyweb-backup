-- Disposable PostgreSQL fixture only. Never run against a connected project.
-- Run from repository root using psql -X -v ON_ERROR_STOP=1 -f this_file
create schema private;
create role anon;
create role authenticated;
create table private.site_publishing_orders (id uuid primary key);
create table private.site_publishing_payment_evidence (order_id uuid not null);
insert into private.site_publishing_orders values ('00000000-0000-0000-0000-000000000001');
\ir production-payment-mode-boundary.sql
begin;
do $$
begin
  if (select payment_mode from private.site_publishing_orders where id='00000000-0000-0000-0000-000000000001') <> 'test' then
    raise exception 'legacy default mismatch';
  end if;
  insert into private.site_publishing_orders(id,payment_mode) values ('00000000-0000-0000-0000-000000000002','live');
  insert into private.site_publishing_payment_evidence(order_id,payment_mode) values ('00000000-0000-0000-0000-000000000002','live');
  begin
    insert into private.site_publishing_payment_evidence(order_id,payment_mode) values ('00000000-0000-0000-0000-000000000002','test');
    raise exception 'cross-mode insert unexpectedly succeeded';
  exception when foreign_key_violation then null;
  end;
  begin
    update private.site_publishing_orders set payment_mode='live' where id='00000000-0000-0000-0000-000000000001';
    raise exception 'mode mutation unexpectedly succeeded';
  exception when check_violation then null;
  end;
  begin
    insert into private.site_publishing_orders(id,payment_mode) values ('00000000-0000-0000-0000-000000000003','unknown');
    raise exception 'invalid mode unexpectedly succeeded';
  exception when check_violation then null;
  end;
end;
$$;
rollback;
