-- Restore launch-sized minimum in Testing001 while retaining historical completed test withdrawals.
begin;
do $guard$ begin
 if (select count(*) from pg_constraint where conrelid in ('private.bmw_affiliate_commissions'::regclass,'private.bmw_affiliate_payouts'::regclass) and conname in ('bmw_affiliate_preview_no_commissions','bmw_affiliate_preview_no_payouts') and convalidated and pg_get_constraintdef(oid)='CHECK (false)')<>2 or exists(select 1 from information_schema.columns where table_schema='private' and table_name='site_publishing_orders' and column_name='payment_mode') or to_regclass('private.bmw_test_affiliate_payouts') is null then raise exception 'test_affiliate_wrong_target';end if;
end $guard$;
alter table private.bmw_test_affiliate_payouts drop constraint bmw_test_affiliate_payouts_amount_minor_check, add constraint bmw_test_affiliate_payouts_amount_minor_check check(amount_minor>=50000 or (amount_minor>=5000 and status in ('paid','rejected')));
create or replace function public.bmw_test_affiliate_request() returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid; n bigint; v text; p uuid;
begin a:=private.bmw_test_affiliate_my_active();
 select id into p from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing');if p is not null then return p;end if;
 select vpa into v from private.bmw_test_affiliate_destinations where affiliate_id=a and status='approved';if v is null then raise exception 'test_upi_approval_required' using errcode='23514';end if;
 select coalesce(sum(e.commission_minor),0) into n from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id);
 if n<50000 then raise exception 'test_minimum_500' using errcode='23514';end if;
 insert into private.bmw_test_affiliate_payouts(affiliate_id,vpa,amount_minor) values(a,v,n) returning id into p;
 insert into private.bmw_test_affiliate_payout_items(order_id,payout_id,amount_minor) select e.order_id,p,e.commission_minor from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id);
 if (select sum(amount_minor) from private.bmw_test_affiliate_payout_items where payout_id=p) is distinct from n then raise exception 'test_payout_amount_changed';end if;return p;
end $$;
create or replace function public.bmw_test_affiliate_dashboard() returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid; r jsonb;
begin
 a:=private.bmw_test_affiliate_my_active();
 select jsonb_build_object('identity',private.bmw_test_affiliate_identity(a),'commissions',private.bmw_test_affiliate_commission_history(a),'minimum_minor',50000,'referrals',(select count(*) from private.bmw_affiliate_attributions where affiliate_id=a),'paid_referrals',(select count(*) from private.bmw_test_affiliate_earnings where affiliate_id=a),'available_minor',(select coalesce(sum(e.commission_minor),0) from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id)),'paid_minor',(select coalesce(sum(amount_minor),0) from private.bmw_test_affiliate_payouts where affiliate_id=a and status='paid'),'destination',(select to_jsonb(d)-'reviewed_by'-'affiliate_id' from private.bmw_test_affiliate_destinations d where affiliate_id=a),'history',(select coalesce(jsonb_agg(to_jsonb(p)-'vpa'-'reviewed_by' order by requested_at desc),'[]'::jsonb) from private.bmw_test_affiliate_payouts p where affiliate_id=a)) into r;
 return r;
end $$;
revoke all on function public.bmw_test_affiliate_request(),public.bmw_test_affiliate_dashboard() from public,anon,service_role;
grant execute on function public.bmw_test_affiliate_request(),public.bmw_test_affiliate_dashboard() to authenticated;
commit;
