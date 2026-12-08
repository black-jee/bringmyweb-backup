begin;
insert into auth.users(id) values('20000000-0000-4000-8000-000000000001'),('20000000-0000-4000-8000-000000000002');
select set_config('fixture.uid','20000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $test$
begin
 if public.bmw_affiliate_register() is null then raise exception 'preview registration failed';end if;
 if not exists(select 1 from public.bmw_affiliate_dashboard() where affiliate_status='pending' and referral_code is null and held_minor=0 and approved_minor=0 and paid_minor=0 and not withdrawals_enabled) then raise exception 'preview dashboard invalid';end if;
 begin perform public.bmw_affiliate_owner_applications();raise exception 'operator grant unexpectedly enabled';exception when insufficient_privilege then null;end;
end $test$;
select set_config('fixture.uid','20000000-0000-4000-8000-000000000002',true);
do $test$
begin
 if exists(select 1 from public.bmw_affiliate_dashboard()) then raise exception 'cross-account dashboard leak';end if;
end $test$;
reset role;
rollback;
