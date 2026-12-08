-- Closed candidate. Operator sees limited commission data, never customer identities.
begin;
create function private.bmw_affiliate_owner_commissions(p_limit integer default 50,p_after timestamptz default null,p_after_id uuid default null)
returns table(commission_id uuid,affiliate_id uuid,amount_minor integer,eligible_after timestamptz,can_approve boolean)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.bmw_affiliate_require_operator();
 if p_limit is null or p_limit not between 1 and 100 or ((p_after is null)<>(p_after_id is null)) then raise exception 'affiliate_queue_filter_invalid' using errcode='22023';end if;
 return query select c.id,c.affiliate_id,c.commission_minor,c.eligible_after,
 (c.eligible_after<=pg_catalog.now()
 and exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=c.affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id))
 and exists(select 1 from private.bmw_affiliate_payment_clearance k where k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id and k.clear and k.checked_at between pg_catalog.now()-interval '15 minutes' and pg_catalog.now())
 and not exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=c.id)
 and not exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined')
 and not exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions dc on dc.id=d.commission_id where dc.affiliate_id=c.affiliate_id))
 from private.bmw_affiliate_commissions c
 where c.status='held' and (p_after is null or (c.eligible_after,c.id)>(p_after,p_after_id))
 order by c.eligible_after,c.id limit p_limit;
end $fn$;
create function public.bmw_affiliate_owner_commissions(p_limit integer default 50,p_after timestamptz default null,p_after_id uuid default null)
returns table(commission_id uuid,affiliate_id uuid,amount_minor integer,eligible_after timestamptz,can_approve boolean)
language sql security definer set search_path='' as $fn$ select * from private.bmw_affiliate_owner_commissions(p_limit,p_after,p_after_id); $fn$;
create function public.bmw_affiliate_owner_approve_commission(p_id uuid)
returns boolean language sql security definer set search_path='' as $fn$ select private.bmw_affiliate_approve_cleared_commission(p_id); $fn$;
revoke all on function private.bmw_affiliate_owner_commissions(integer,timestamptz,uuid),public.bmw_affiliate_owner_commissions(integer,timestamptz,uuid),public.bmw_affiliate_owner_approve_commission(uuid) from public,anon,authenticated,service_role;
commit;
