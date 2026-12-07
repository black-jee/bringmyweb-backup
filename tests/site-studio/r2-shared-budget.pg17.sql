-- Synthetic fixture only. This tests both allocations without provider calls.
begin;
do $guard$ begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17'; end if;
 if current_setting('bmw.r2_budget_lane') not in ('production','preview') then raise exception 'unknown lane';end if;
end $guard$;
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','r2-budget@example.invalid');
insert into public.site_projects(id,owner_user_id,name,slug) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','Budget fixture','budget-fixture-1234abcd');
-- One byte below total storage cap, including reserved/uncertain rows.
insert into private.site_r2_asset_reservations(project_id,asset_id,owner_user_id,reserved_bytes)
select 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','ast_r2_budget_'||i,'11111111-1111-4111-8111-111111111111',least(3000000,cap-1-(i-1)*3000000)
from (select case current_setting('bmw.r2_budget_lane') when 'preview' then 1000000000::bigint else 7000000000::bigint end cap) x cross join lateral generate_series(1,((cap-2)/3000000)+1) i;
set local role service_role;
do $test$
declare u constant uuid:='11111111-1111-4111-8111-111111111111'; p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
begin
 if public.reserve_site_r2_upload(u,p,'ast_r2_overbudget',2) is distinct from false then raise exception 'storage ceiling bypassed';end if;
 if public.reserve_site_r2_upload(u,p,'ast_r2_exactbudget',1) is distinct from true then raise exception 'exact storage ceiling denied';end if;
 if public.reserve_site_r2_upload(u,p,'ast_r2_afterbudget',1) is distinct from false then raise exception 'storage overrun';end if;
end $test$;
reset role;
update private.site_r2_monthly_operations set class_a=case current_setting('bmw.r2_budget_lane') when 'preview' then 99999 else 699999 end,class_b=case current_setting('bmw.r2_budget_lane') when 'preview' then 999999 else 6999999 end where month_utc=date_trunc('month',statement_timestamp() at time zone 'UTC')::date;
set local role service_role;
do $test$
begin
 if public.reserve_site_r2_operation('A') is distinct from true or public.reserve_site_r2_operation('A') is distinct from false then raise exception 'class A ceiling incorrect';end if;
 if public.reserve_site_r2_operation('B') is distinct from true or public.reserve_site_r2_operation('B') is distinct from false then raise exception 'class B ceiling incorrect';end if;
end $test$;
reset role;
do $test$
begin
 if not exists(select 1 from private.site_r2_monthly_operations where month_utc=date_trunc('month',statement_timestamp() at time zone 'UTC')::date and class_a=case current_setting('bmw.r2_budget_lane') when 'preview' then 100000 else 700000 end and class_b=case current_setting('bmw.r2_budget_lane') when 'preview' then 1000000 else 7000000 end) then raise exception 'counter drift';end if;
end $test$;
rollback;
select 'PASS: storage exact cap and overrun, both operation limits, counter integrity for '||current_setting('bmw.r2_budget_lane');
