-- Testing001 only. Identity is display-only. No account linking or balance transfers.
begin;
do $guard$ begin
 if (select count(*) from pg_constraint where conrelid in ('private.bmw_affiliate_commissions'::regclass,'private.bmw_affiliate_payouts'::regclass) and conname in ('bmw_affiliate_preview_no_commissions','bmw_affiliate_preview_no_payouts') and convalidated and pg_get_constraintdef(oid)='CHECK (false)')<>2 or exists(select 1 from information_schema.columns where table_schema='private' and table_name='site_publishing_orders' and column_name='payment_mode') or to_regclass('private.bmw_test_affiliate_payouts') is null then raise exception 'test_affiliate_wrong_target';end if;
end $guard$;
create function private.bmw_test_affiliate_identity(p_affiliate uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('affiliate_id',a.id,'status',a.status,'created_at',a.created_at,'display_name',nullif(left(coalesce(g.identity_data->>'full_name',g.identity_data->>'name',''),100),''),'email',case when g.identity_data->>'email' is not null then g.identity_data->>'email' when u.email_confirmed_at is not null and u.email not ilike '%.invalid' then u.email else null end,'provider',case when g.identity_data->>'email' is not null then 'Google' when u.email_confirmed_at is not null and u.email not ilike '%.invalid' then 'Email' else 'Unverified display identity' end)
 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 left join lateral(select i.identity_data from auth.identities i where i.user_id=u.id and i.provider='google' and i.identity_data->'email_verified'='true'::jsonb and i.identity_data->>'email' like '%@%' and i.identity_data->>'email' not ilike '%.invalid' order by i.created_at desc,i.id limit 1) g on true where a.id=p_affiliate
$$;
create function private.bmw_test_affiliate_commission_history(p_affiliate uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.paid_at desc,x.order_id),'[]'::jsonb) from (select e.order_id,e.paid_at,e.commission_minor,o.amount_minor,o.plan_id,case when p.status='paid' then 'paid' when p.status in ('requested','reviewing') then 'reserved' else 'available' end status from private.bmw_test_affiliate_earnings e join private.site_test_payment_orders o on o.id=e.order_id left join private.bmw_test_affiliate_payout_items i on i.order_id=e.order_id left join private.bmw_test_affiliate_payouts p on p.id=i.payout_id where e.affiliate_id=p_affiliate order by e.paid_at desc,e.order_id limit 100)x
$$;
create function public.bmw_test_affiliate_my_identity() returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid;
begin
 if not coalesce(private.is_active_account(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid();if a is null then return null;end if;
 return private.bmw_test_affiliate_identity(a);
end $$;
create or replace function public.bmw_test_affiliate_dashboard() returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid; r jsonb;
begin
 a:=private.bmw_test_affiliate_my_active();
 select jsonb_build_object('identity',private.bmw_test_affiliate_identity(a),'commissions',private.bmw_test_affiliate_commission_history(a),'minimum_minor',5000,'referrals',(select count(*) from private.bmw_affiliate_attributions where affiliate_id=a),'paid_referrals',(select count(*) from private.bmw_test_affiliate_earnings where affiliate_id=a),'available_minor',(select coalesce(sum(e.commission_minor),0) from private.bmw_test_affiliate_earnings e where e.affiliate_id=a and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id)),'paid_minor',(select coalesce(sum(amount_minor),0) from private.bmw_test_affiliate_payouts where affiliate_id=a and status='paid'),'destination',(select to_jsonb(d)-'reviewed_by'-'affiliate_id' from private.bmw_test_affiliate_destinations d where affiliate_id=a),'history',(select coalesce(jsonb_agg(to_jsonb(p)-'vpa'-'reviewed_by' order by requested_at desc),'[]'::jsonb) from private.bmw_test_affiliate_payouts p where affiliate_id=a)) into r;
 return r;
end $$;
create function public.bmw_test_affiliate_directory(p_search text default '',p_limit integer default 50,p_offset integer default 0) returns jsonb language plpgsql security definer set search_path='' as $$
declare q text:=lower(btrim(coalesce(p_search,'')));
begin
 perform private.bmw_affiliate_require_operator();
 if length(q)>200 or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'test_directory_invalid_filter' using errcode='22023';end if;
 return jsonb_build_object('total',(select count(*) from private.bmw_affiliates),'results',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.affiliate_id),'[]'::jsonb) from (select a.id affiliate_id,a.created_at,private.bmw_test_affiliate_identity(a.id) identity,(select count(*) from private.bmw_affiliate_attributions t where t.affiliate_id=a.id) referrals,(select count(*) from private.bmw_test_affiliate_earnings e where e.affiliate_id=a.id) paid_referrals,(select coalesce(sum(e.commission_minor),0) from private.bmw_test_affiliate_earnings e where e.affiliate_id=a.id and not exists(select 1 from private.bmw_test_affiliate_payout_items i where i.order_id=e.order_id)) available_minor,(select coalesce(sum(p.amount_minor),0) from private.bmw_test_affiliate_payouts p where p.affiliate_id=a.id and p.status in ('requested','reviewing')) reserved_minor,(select coalesce(sum(p.amount_minor),0) from private.bmw_test_affiliate_payouts p where p.affiliate_id=a.id and p.status='paid') paid_minor,(select d.status from private.bmw_test_affiliate_destinations d where d.affiliate_id=a.id) upi_status from private.bmw_affiliates a cross join lateral(select private.bmw_test_affiliate_identity(a.id) j) v where q='' or strpos(lower(concat_ws(' ',a.id::text,v.j->>'email',v.j->>'display_name')),q)>0 order by a.created_at desc,a.id limit p_limit offset p_offset)x));
end $$;
create function public.bmw_test_affiliate_owner_profile(p_affiliate uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.bmw_affiliate_require_operator();
 if not exists(select 1 from private.bmw_affiliates where id=p_affiliate) then return null;end if;
 return jsonb_build_object('identity',private.bmw_test_affiliate_identity(p_affiliate),'commissions',private.bmw_test_affiliate_commission_history(p_affiliate),'destination',(select to_jsonb(d)-'reviewed_by' from private.bmw_test_affiliate_destinations d where d.affiliate_id=p_affiliate),'history',(select coalesce(jsonb_agg(to_jsonb(p)-'reviewed_by' order by requested_at desc),'[]'::jsonb) from (select * from private.bmw_test_affiliate_payouts where affiliate_id=p_affiliate order by requested_at desc limit 100)p));
end $$;
revoke all on function private.bmw_test_affiliate_identity(uuid),private.bmw_test_affiliate_commission_history(uuid),public.bmw_test_affiliate_my_identity(),public.bmw_test_affiliate_directory(text,integer,integer),public.bmw_test_affiliate_owner_profile(uuid),public.bmw_test_affiliate_dashboard() from public,anon,authenticated,service_role;
grant execute on function public.bmw_test_affiliate_my_identity(),public.bmw_test_affiliate_directory(text,integer,integer),public.bmw_test_affiliate_owner_profile(uuid),public.bmw_test_affiliate_dashboard() to authenticated;
commit;
