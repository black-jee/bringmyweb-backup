-- Live UI parity candidate. Install only on the closed Production financial package after review.
begin;
do $guard$ begin
 if not exists(select 1 from information_schema.columns where table_schema='private' and table_name='site_publishing_orders' and column_name='payment_mode') or to_regclass('private.bmw_affiliate_payment_clearance') is null or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and not enabled and not operator_enabled and not accrual_enabled and not withdrawals_enabled and not provider_clearance_enabled and not manual_payout_enabled) then raise exception 'affiliate_live_identity_requires_closed_live_package';end if;
end $guard$;
create function private.bmw_affiliate_display_identity(p_affiliate uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('affiliate_id',a.id,'status',a.status,'created_at',a.created_at,'display_name',nullif(left(coalesce(g.identity_data->>'full_name',g.identity_data->>'name',''),100),''),'email',case when g.identity_data->>'email' is not null then g.identity_data->>'email' when u.email_confirmed_at is not null and u.email not ilike '%.invalid' then u.email else null end,'provider',case when g.identity_data->>'email' is not null then 'Google' when u.email_confirmed_at is not null and u.email not ilike '%.invalid' then 'Email' else 'Unverified display identity' end)
 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 left join lateral(select i.identity_data from auth.identities i where i.user_id=u.id and i.provider='google' and i.identity_data->'email_verified'='true'::jsonb and i.identity_data->>'email' like '%@%' and i.identity_data->>'email' not ilike '%.invalid' order by i.created_at desc,i.id limit 1) g on true where a.id=p_affiliate
$$;
create function public.bmw_affiliate_my_identity() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid;
begin
 if not coalesce(private.is_active_account(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then return null;end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid();if a is null then return null;end if;
 return private.bmw_affiliate_display_identity(a);
end $$;
create function public.bmw_affiliate_my_commissions(p_limit integer default 50,p_before timestamptz default null,p_before_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid;
begin
 if not coalesce(private.is_active_account(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then return '[]'::jsonb;end if;
 if p_limit is null or p_limit not between 1 and 100 or ((p_before is null)<>(p_before_id is null)) then raise exception 'affiliate_history_invalid_filter' using errcode='22023';end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid();if a is null then return '[]'::jsonb;end if;
 return (select coalesce(jsonb_agg(to_jsonb(x) order by x.captured_at desc,x.commission_id desc),'[]'::jsonb) from (select c.id commission_id,c.eligible_amount_minor,c.commission_minor,c.captured_at,c.eligible_after,c.status,exists(select 1 from private.bmw_affiliate_payout_reservations r where r.commission_id=c.id) reserved from private.bmw_affiliate_commissions c where c.affiliate_id=a and c.payment_mode='live' and (p_before is null or (c.captured_at,c.id)<(p_before,p_before_id)) order by c.captured_at desc,c.id desc limit p_limit)x);
end $$;
revoke all on function private.bmw_affiliate_display_identity(uuid),public.bmw_affiliate_my_identity(),public.bmw_affiliate_my_commissions(integer,timestamptz,uuid) from public,anon,authenticated,service_role;
-- Deliberately no grants until Live release approval and fixture validation.
commit;
