-- Disposable fixture only. The actual reviewed classifier is included unchanged.
\set ON_ERROR_STOP on
do $$begin
 if current_database()<>'live_webhook_fixture' or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17'; end if;
end$$;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema private;
revoke all on schema private from public,anon,authenticated,service_role;
create table private.site_publishing_orders(id uuid primary key,provider_order_id text,amount_minor integer,currency text,payment_mode text);
create table private.site_live_payment_upgrade_orders(id uuid primary key,provider_order_id text,amount_due_minor bigint);
revoke all on all tables in schema private from public,anon,authenticated,service_role;
\ir classifier.sql
do $$begin
 if exists(select 1 from pg_proc p where p.oid='public.classify_site_live_paid_order(text)'::regprocedure and (not p.prosecdef or p.provolatile<>'s' or not (p.proconfig @> array['search_path=""']))) then raise exception 'unsafe classifier metadata'; end if;
 if has_function_privilege('anon','public.classify_site_live_paid_order(text)','execute') or has_function_privilege('authenticated','public.classify_site_live_paid_order(text)','execute') or has_function_privilege('service_role','public.classify_site_live_paid_order(text)','execute') then raise exception 'classifier exposed at install'; end if;
end$$;
-- Test-only grant: never part of the closed candidate.
grant execute on function public.classify_site_live_paid_order(text) to service_role;
insert into private.site_publishing_orders values
 ('00000000-0000-4000-8000-000000000001','order_base',30000,'INR','live'),
 ('00000000-0000-4000-8000-000000000002','order_test',70000,'INR','test'),
 ('00000000-0000-4000-8000-000000000003','order_collision',30000,'INR','live'),
 ('00000000-0000-4000-8000-000000000004',null,30000,'INR','live');
insert into private.site_live_payment_upgrade_orders values
 ('00000000-0000-4000-8000-000000000005','order_upgrade',40000),
 ('00000000-0000-4000-8000-000000000006','order_collision',40000);
set role service_role;
do $$begin
 if (select count(*) from public.classify_site_live_paid_order('order_base') where lane='base' and internal_order_id='00000000-0000-4000-8000-000000000001'::uuid and amount_minor=30000 and currency='INR')<>1 then raise exception 'base classification'; end if;
 if (select count(*) from public.classify_site_live_paid_order('order_upgrade') where lane='upgrade' and internal_order_id='00000000-0000-4000-8000-000000000005'::uuid and amount_minor=40000 and currency='INR')<>1 then raise exception 'upgrade classification'; end if;
 if exists(select 1 from public.classify_site_live_paid_order('order_test')) then raise exception 'test lane leak'; end if;
 if exists(select 1 from public.classify_site_live_paid_order('order_missing')) or exists(select 1 from public.classify_site_live_paid_order(null)) then raise exception 'unknown route'; end if;
 if (select count(*) from public.classify_site_live_paid_order('order_collision'))<>2 then raise exception 'collision hidden'; end if;
 if exists(select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname in ('site_publishing_orders','site_live_payment_upgrade_orders') and has_table_privilege(current_user,c.oid,'select')) then raise exception 'raw payment table exposed'; end if;
 begin execute 'select 1 from private.site_publishing_orders'; raise exception 'raw base table read succeeded'; exception when insufficient_privilege then null; end;
 begin execute 'select 1 from private.site_live_payment_upgrade_orders'; raise exception 'raw upgrade table read succeeded'; exception when insufficient_privilege then null; end;
end$$;
reset role;
update private.site_publishing_orders set provider_order_id='order_late' where id='00000000-0000-4000-8000-000000000004';
set role service_role;
do $$begin
 if (select count(*) from public.classify_site_live_paid_order('order_late'))<>1 then raise exception 'late attachment not visible'; end if;
end$$;
reset role;
set role anon;
do $$begin
 begin perform public.classify_site_live_paid_order('order_base'); raise exception 'anon executed classifier'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
do $$begin
 begin perform public.classify_site_live_paid_order('order_base'); raise exception 'customer executed classifier'; exception when insufficient_privilege then null; end;
end$$;
reset role;
revoke execute on function public.classify_site_live_paid_order(text) from service_role;
do $$begin
 if has_function_privilege('service_role','public.classify_site_live_paid_order(text)','execute') then raise exception 'fixture grant not closed'; end if;
end$$;
\echo PASS classifier PG17 exact-lane, collision, unknown, late attachment, closed ACL and raw table isolation
