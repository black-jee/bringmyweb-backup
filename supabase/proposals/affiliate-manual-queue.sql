-- Closed candidate. Server-derived payable queue and customer-owned history.
begin;
create function public.bmw_affiliate_owner_manual_queue(p_limit integer default 25,p_after timestamptz default null,p_after_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare result jsonb;
begin
 perform private.bmw_affiliate_require_operator();perform private.bmw_affiliate_require_manual();
 if p_limit is null or p_limit not between 1 and 50 or ((p_after is null)<>(p_after_id is null)) then raise exception 'affiliate_queue_filter_invalid' using errcode='22023';end if;
 with open_payouts as (
 select p.id as payout_id,p.affiliate_id,p.amount_minor,p.status as payout_status,p.requested_at,u.email as affiliate_email,a.referral_code,
 v.masked_label as destination_label,
 exists(select 1 from private.bmw_affiliate_manual_authorizations x where x.payout_id=p.id) as already_prepared,
 exists(select 1 from private.bmw_affiliate_payout_items i join private.bmw_affiliate_payment_adjustments x on x.commission_id=i.commission_id where i.payout_id=p.id) as has_adjustment,
 exists(select 1 from private.bmw_affiliate_recovery_debts x join private.bmw_affiliate_commissions c on c.id=x.commission_id where c.affiliate_id=p.affiliate_id) as has_recovery_debt,
 (a.status='active' and u.id is not null and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)
 and v.id is not null and exists(select 1 from private.bmw_affiliate_program_settings where singleton and withdrawals_enabled)
 and not exists(select 1 from private.bmw_affiliate_payout_items i join private.bmw_affiliate_commissions c on c.id=i.commission_id where i.payout_id=p.id and (c.status<>'approved' or c.eligible_after>pg_catalog.now() or not exists(select 1 from private.bmw_affiliate_payment_clearance k where k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id and k.clear and k.checked_at between pg_catalog.now()-interval '15 minutes' and pg_catalog.now()) or exists(select 1 from private.bmw_affiliate_payment_adjustments x where x.commission_id=c.id) or exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined')))
 and not exists(select 1 from private.bmw_affiliate_recovery_debts x join private.bmw_affiliate_commissions c on c.id=x.commission_id where c.affiliate_id=p.affiliate_id)) as clearance_ready
 from private.bmw_affiliate_payouts p join private.bmw_affiliates a on a.id=p.affiliate_id left join auth.users u on u.id=a.owner_user_id
 left join private.bmw_affiliate_payout_destinations d on d.payout_id=p.id
 left join private.bmw_affiliate_verified_destinations v on v.affiliate_id=p.affiliate_id and v.revoked_at is null and v.verification_source='owner_manual' and (d.destination_id is null or d.destination_id=v.id)
 where p.status in ('requested','reviewing')
 ), page as (select * from open_payouts where p_after is null or (requested_at,payout_id)>(p_after,p_after_id) order by requested_at,payout_id limit p_limit),
 history as (select p.id as payout_id,p.amount_minor,p.paid_at,p.bank_reference,a.referral_code,u.email as affiliate_email,case when t.payout_id is not null then 'owner_manual' else 'provider' end as evidence_source
 from private.bmw_affiliate_payouts p join private.bmw_affiliates a on a.id=p.affiliate_id left join auth.users u on u.id=a.owner_user_id left join private.bmw_affiliate_manual_transfers t on t.payout_id=p.id where p.status='paid' order by p.paid_at desc,p.id desc limit 25)
 select jsonb_build_object('pending_count',(select count(*) from open_payouts),'pending_minor',(select coalesce(sum(amount_minor),0) from open_payouts),'ready_minor',(select coalesce(sum(amount_minor),0) from open_payouts where clearance_ready and not already_prepared),'paid_minor',(select coalesce(sum(amount_minor),0) from private.bmw_affiliate_payouts where status='paid'),'requests',(select coalesce(jsonb_agg(to_jsonb(q) order by q.requested_at,q.payout_id),'[]'::jsonb) from page q),'history',(select coalesce(jsonb_agg(to_jsonb(q) order by q.paid_at desc,q.payout_id desc),'[]'::jsonb) from history q)) into result;
 return result;
end $fn$;
create function public.bmw_affiliate_customer_payout_history(p_limit integer default 25,p_before timestamptz default null,p_before_id uuid default null)
returns table(payout_id uuid,amount_minor bigint,payout_status text,requested_at timestamptz,paid_at timestamptz,bank_reference text,evidence_source text)
language plpgsql security definer set search_path='' as $fn$
begin
 if not coalesce(private.is_active_account(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then return;end if;
 if p_limit is null or p_limit not between 1 and 50 or ((p_before is null)<>(p_before_id is null)) then raise exception 'affiliate_history_filter_invalid' using errcode='22023';end if;
 return query select p.id,p.amount_minor,p.status,p.requested_at,p.paid_at,p.bank_reference,case when t.payout_id is not null then 'owner_manual' when e.payout_id is not null then 'provider' else null end
 from private.bmw_affiliate_payouts p join private.bmw_affiliates a on a.id=p.affiliate_id left join private.bmw_affiliate_manual_transfers t on t.payout_id=p.id left join private.bmw_affiliate_transfer_evidence e on e.payout_id=p.id
 where a.owner_user_id=auth.uid() and (p_before is null or (p.requested_at,p.id)<(p_before,p_before_id)) order by p.requested_at desc,p.id desc limit p_limit;
end $fn$;
revoke all on function public.bmw_affiliate_owner_manual_queue(integer,timestamptz,uuid),public.bmw_affiliate_customer_payout_history(integer,timestamptz,uuid) from public,anon,authenticated,service_role;
commit;
