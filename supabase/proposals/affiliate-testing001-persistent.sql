-- Testing001 ONLY. Independent test ledger; live financial tables retain CHECK(false).
begin;
do $guard$ begin
 if (select count(*) from pg_constraint where conrelid in ('private.bmw_affiliate_commissions'::regclass,'private.bmw_affiliate_payouts'::regclass) and conname in ('bmw_affiliate_preview_no_commissions','bmw_affiliate_preview_no_payouts') and convalidated and pg_get_constraintdef(oid)='CHECK (false)')<>2 or exists(select 1 from information_schema.columns where table_schema='private' and table_name='site_publishing_orders' and column_name='payment_mode') or to_regclass('private.site_test_payment_orders') is null then raise exception 'test_affiliate_wrong_target';end if;
end $guard$;
create table private.bmw_test_affiliate_destinations(affiliate_id uuid primary key references private.bmw_affiliates(id),vpa text not null check(vpa ~ '^[a-z0-9._-]{2,80}@test$'),status text not null check(status in ('pending','approved','rejected')),updated_at timestamptz not null default now(),reviewed_by uuid);
create table private.bmw_test_affiliate_payouts(id uuid primary key default gen_random_uuid(),affiliate_id uuid not null references private.bmw_affiliates(id),vpa text not null,amount_minor bigint not null check(amount_minor>=50000),status text not null default 'requested' check(status in ('requested','reviewing','paid','rejected')),requested_at timestamptz not null default now(),paid_at timestamptz,reviewed_by uuid,reference text unique,check((status='paid')=(paid_at is not null and reference is not null)));
create unique index bmw_test_affiliate_one_open on private.bmw_test_affiliate_payouts(affiliate_id) where status in ('requested','reviewing');
create table private.bmw_test_affiliate_payout_items(order_id uuid primary key references private.site_test_payment_orders(id),payout_id uuid not null references private.bmw_test_affiliate_payouts(id),amount_minor integer not null check(amount_minor in (6000,14000,24000)));
alter table private.bmw_test_affiliate_destinations enable row level security;
alter table private.bmw_test_affiliate_payouts enable row level security;
alter table private.bmw_test_affiliate_payout_items enable row level security;
revoke all on private.bmw_test_affiliate_destinations,private.bmw_test_affiliate_payouts,private.bmw_test_affiliate_payout_items from public,anon,authenticated,service_role;
-- Read only finalized, independently verified Test Mode orders, never client amounts.
create view private.bmw_test_affiliate_earnings with(security_invoker=true) as
 select t.affiliate_id,o.id order_id,o.owner_user_id referred_user_id,o.paid_at,o.amount_minor/5 commission_minor
 from private.bmw_affiliate_attributions t join private.site_test_payment_orders o on o.owner_user_id=t.referred_user_id
 join private.bmw_affiliates a on a.id=t.affiliate_id
 where a.owner_user_id<>o.owner_user_id and o.status='paid' and o.verification_status='verified' and o.webhook_status='processed' and o.currency='INR' and o.amount_minor in (30000,70000,120000)
 and o.provider_payment_id is not null and o.provider_order_id is not null and o.paid_at between t.attributed_at and t.expires_at
 and o.paid_at<=now() and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at is not null)
 and not exists(select 1 from private.site_test_payment_orders x where x.owner_user_id=o.owner_user_id and x.status='paid' and x.id<>o.id and (x.paid_at is null or (x.paid_at,x.id)<(o.paid_at,o.id)))
 and not exists(select 1 from private.site_test_payment_upgrade_orders x where x.owner_user_id=o.owner_user_id and x.status='paid' and (x.paid_at is null or x.paid_at<=o.paid_at));
revoke all on private.bmw_test_affiliate_earnings from public,anon,authenticated,service_role;
create function private.bmw_test_affiliate_my_active() returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid;
begin
 if not coalesce(private.is_active_account_for_write(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid() and status='active';
 if a is null then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a::text,0));
 if not exists(select 1 from private.bmw_affiliates where id=a and status='active') then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 return a;
end $$;
create function public.bmw_test_affiliate_dashboard() returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid; r jsonb;
begin
 a:=private.bmw_test_affiliate_my_active();
 select jsonb_build_object('referrals',(select count(*) from private.bmw_affiliate_attributions where affiliate_id=a),'paid_referrals',(select count(*) from private.bmw_test_affiliate_earnings where affiliate_id=a),'available_minor',(select coalesce(sum(e.commission_minor),0) from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id)),'paid_minor',(select coalesce(sum(amount_minor),0) from private.bmw_test_affiliate_payouts where affiliate_id=a and status='paid'),'destination',(select to_jsonb(d)-'reviewed_by'-'affiliate_id' from private.bmw_test_affiliate_destinations d where affiliate_id=a),'history',(select coalesce(jsonb_agg(to_jsonb(p)-'vpa'-'reviewed_by' order by requested_at desc),'[]'::jsonb) from private.bmw_test_affiliate_payouts p where affiliate_id=a)) into r;
 return r;
end $$;
create function public.bmw_test_affiliate_submit_upi(p_vpa text) returns boolean language plpgsql security definer set search_path='' as $$
declare a uuid; v text:=lower(btrim(p_vpa));
begin a:=private.bmw_test_affiliate_my_active();if v is null or v!~'^[a-z0-9._-]{2,80}@test$' then raise exception 'use_fictional_test_upi' using errcode='22023';end if;
 if exists(select 1 from private.bmw_test_affiliate_payouts where affiliate_id=a and status in ('requested','reviewing')) then raise exception 'open_test_payout' using errcode='23514';end if;
 insert into private.bmw_test_affiliate_destinations(affiliate_id,vpa,status) values(a,v,'pending') on conflict(affiliate_id) do update set vpa=excluded.vpa,status='pending',updated_at=now(),reviewed_by=null where private.bmw_test_affiliate_destinations.status<>'pending';
 return found;
end $$;
create function public.bmw_test_affiliate_request() returns uuid language plpgsql security definer set search_path='' as $$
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
create function public.bmw_test_affiliate_owner_desk() returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.bmw_affiliate_require_operator();
 return jsonb_build_object('applications',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select a.id,a.created_at,u.email from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.status='pending' order by a.created_at limit 50)x),'destinations',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select d.affiliate_id,d.vpa,d.updated_at,u.email from private.bmw_test_affiliate_destinations d join private.bmw_affiliates a on a.id=d.affiliate_id join auth.users u on u.id=a.owner_user_id where d.status='pending' order by d.updated_at limit 50)x),'payouts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select p.*,u.email from private.bmw_test_affiliate_payouts p join private.bmw_affiliates a on a.id=p.affiliate_id join auth.users u on u.id=a.owner_user_id order by (p.status in ('requested','reviewing')) desc,p.requested_at desc limit 100)x),'verified_orders',(select count(*) from private.bmw_test_affiliate_earnings));
end $$;
create function public.bmw_test_affiliate_review_upi(p_affiliate uuid,p_approve boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin perform private.bmw_affiliate_require_operator();if p_approve is null then return false;end if;perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||p_affiliate::text,0));update private.bmw_test_affiliate_destinations set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid(),updated_at=now() where affiliate_id=p_affiliate and status='pending' and exists(select 1 from private.bmw_affiliates where id=p_affiliate and status='active');return found;end $$;
create function public.bmw_test_affiliate_review_payout(p_id uuid,p_next text) returns boolean language plpgsql security definer set search_path='' as $$
declare p private.bmw_test_affiliate_payouts%rowtype;
begin perform private.bmw_affiliate_require_operator();select * into p from private.bmw_test_affiliate_payouts where id=p_id;if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||p.affiliate_id::text,0));select * into p from private.bmw_test_affiliate_payouts where id=p_id for update;
 if p_next='reviewing' and p.status='requested' then update private.bmw_test_affiliate_payouts set status='reviewing',reviewed_by=auth.uid() where id=p_id;
 elsif p_next='rejected' and p.status in ('requested','reviewing') then update private.bmw_test_affiliate_payouts set status='rejected',reviewed_by=auth.uid() where id=p_id;delete from private.bmw_test_affiliate_payout_items where payout_id=p_id;
 elsif p_next='paid' and p.status='reviewing' then
 if not exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=p.affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs where user_id=u.id)) or exists(select 1 from private.bmw_test_affiliate_payout_items i left join private.bmw_test_affiliate_earnings e on e.order_id=i.order_id and e.affiliate_id=p.affiliate_id and e.commission_minor=i.amount_minor where i.payout_id=p_id and e.order_id is null) or (select sum(amount_minor) from private.bmw_test_affiliate_payout_items where payout_id=p_id) is distinct from p.amount_minor then raise exception 'test_payout_not_eligible';end if;
 update private.bmw_test_affiliate_payouts set status='paid',paid_at=now(),reference='TEST-'||upper(replace(id::text,'-','')),reviewed_by=auth.uid() where id=p_id;
 else return false;end if;return true;
end $$;
revoke all on function private.bmw_test_affiliate_my_active(),public.bmw_test_affiliate_dashboard(),public.bmw_test_affiliate_submit_upi(text),public.bmw_test_affiliate_request(),public.bmw_test_affiliate_owner_desk(),public.bmw_test_affiliate_review_upi(uuid,boolean),public.bmw_test_affiliate_review_payout(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.bmw_test_affiliate_dashboard(),public.bmw_test_affiliate_submit_upi(text),public.bmw_test_affiliate_request(),public.bmw_test_affiliate_owner_desk(),public.bmw_test_affiliate_review_upi(uuid,boolean),public.bmw_test_affiliate_review_payout(uuid,text) to authenticated;
commit;
