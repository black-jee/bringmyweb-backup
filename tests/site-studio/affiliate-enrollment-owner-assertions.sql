begin;
insert into auth.users(id) values('30000000-0000-4000-8000-000000000001'),('30000000-0000-4000-8000-000000000002'),('30000000-0000-4000-8000-000000000003');
select set_config('fixture.uid','30000000-0000-4000-8000-000000000001',true);
select set_config('fixture.owner','no',true);
select set_config('fixture.aal','aal2',true);
set local role authenticated;
select set_config('fixture.application',public.bmw_affiliate_register()::text,true);
do $test$ begin
 begin perform public.bmw_affiliate_owner_applications();raise exception 'nonowner review allowed';exception when insufficient_privilege then null;end;
 begin perform public.bmw_affiliate_transition_account(current_setting('fixture.application')::uuid,'pending','active','unauthorized');raise exception 'nonowner approval allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('fixture.uid','30000000-0000-4000-8000-000000000002',true);
select set_config('fixture.owner','yes',true);
select set_config('fixture.aal','aal1',true);
do $test$ begin
 begin perform public.bmw_affiliate_owner_applications();raise exception 'AAL1 owner review allowed';exception when insufficient_privilege then null;end;
 begin perform public.bmw_affiliate_transition_account(current_setting('fixture.application')::uuid,'pending','active','unauthorized');raise exception 'AAL1 owner approval allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('fixture.aal','aal2',true);
do $test$ begin
 if not exists(select 1 from public.bmw_affiliate_owner_applications() where affiliate_id=current_setting('fixture.application')::uuid) then raise exception 'AAL2 owner missing application';end if;
 if public.bmw_affiliate_transition_account(current_setting('fixture.application')::uuid,'pending','active','Verified enrollment fixture')<>'active' then raise exception 'owner approval failed';end if;
 begin perform public.bmw_affiliate_owner_queue();raise exception 'payout queue exposed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('fixture.uid','30000000-0000-4000-8000-000000000001',true);
select set_config('fixture.owner','no',true);
select set_config('fixture.referral',(select referral_code from public.bmw_affiliate_dashboard()),true);
do $test$ begin
 if not exists(select 1 from public.bmw_affiliate_dashboard() where affiliate_status='active' and referral_code is not null and not withdrawals_enabled) then raise exception 'approved dashboard missing';end if;
 if public.bmw_affiliate_attribute(current_setting('fixture.referral')) then raise exception 'self referral accepted';end if;
end $test$;
select set_config('fixture.uid','30000000-0000-4000-8000-000000000003',true);
do $test$ begin
 if not public.bmw_affiliate_attribute(current_setting('fixture.referral')) then raise exception 'valid referral rejected';end if;
 if public.bmw_affiliate_attribute(current_setting('fixture.referral')) then raise exception 'duplicate referral accepted';end if;
end $test$;
reset role;
do $test$ begin
 if (select count(*) from private.bmw_affiliate_account_events where affiliate_id=current_setting('fixture.application')::uuid and next_status='active')<>1 then raise exception 'approval audit missing';end if;
 if exists(select 1 from private.bmw_affiliate_commissions) or exists(select 1 from private.bmw_affiliate_payouts) then raise exception 'financial records in enrollment preview';end if;
end $test$;
rollback;
