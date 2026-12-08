-- Disposable fixture only. Closed grants must not activate financial features.
begin;
insert into auth.users(id) values('70000000-0000-4000-8000-000000000001');
select set_config('fixture.uid','70000000-0000-4000-8000-000000000001',true);
select set_config('fixture.owner','yes',true);
select set_config('fixture.aal','aal2',true);
set local role authenticated;
do $closed$
begin
 begin perform public.bmw_affiliate_owner_manual_queue();raise exception 'closed owner queue allowed';exception when insufficient_privilege then null;end;
 begin perform public.bmw_affiliate_submit_manual_destination('fixture@bank',true);raise exception 'closed destination allowed';exception when insufficient_privilege then null;end;
 begin perform public.bmw_affiliate_request_withdrawal();raise exception 'closed withdrawal allowed';exception when insufficient_privilege then null;end;
 begin perform public.bmw_affiliate_owner_settle_payout('70000000-0000-4000-8000-000000000001');raise exception 'provider settlement granted';exception when insufficient_privilege then null;end;
end $closed$;
reset role;
update private.bmw_affiliate_program_settings set enabled=true,operator_enabled=true,manual_payout_enabled=true;
select set_config('fixture.owner','no',true);
set local role authenticated;
do $customer$
begin
 if public.bmw_affiliate_register() is null then raise exception 'granted registration failed';end if;
 begin perform public.bmw_affiliate_owner_manual_queue();raise exception 'customer accessed owner queue';exception when insufficient_privilege then null;end;
end $customer$;
select set_config('fixture.owner','yes',true);
select set_config('fixture.aal','aal1',true);
do $aal$
begin
 begin perform public.bmw_affiliate_owner_manual_queue();raise exception 'AAL1 accessed owner queue';exception when insufficient_privilege then null;end;
end $aal$;
select set_config('fixture.aal','aal2',true);
do $owner$
begin
 if (public.bmw_affiliate_owner_manual_queue()->>'pending_count')::integer<>0 then raise exception 'empty owner queue incorrect';end if;
end $owner$;
reset role;
rollback;
