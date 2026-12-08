-- Closed candidate, not installed in enrollment-only Preview.
begin;
create function private.bmw_affiliate_withdrawal_status()
returns table(available_minor bigint,request_enabled boolean,minimum_minor bigint,open_request_id uuid,open_request_status text,open_request_minor bigint,destination_verified boolean,destination_label text)
language plpgsql stable security definer set search_path='' as $fn$
declare v_affiliate uuid;v_available bigint;v_enabled boolean;v_open private.bmw_affiliate_payouts%rowtype;v_destination text;
begin
 if not coalesce(private.is_active_account(),false) then return;end if;
 select a.id into v_affiliate from private.bmw_affiliates a where a.owner_user_id=auth.uid() and a.status='active';
 if not found then return;end if;
 select exists(select 1 from private.bmw_affiliate_program_settings s where s.singleton and s.enabled and s.withdrawals_enabled) into v_enabled;
 select * into v_open from private.bmw_affiliate_payouts p where p.affiliate_id=v_affiliate and p.status in ('requested','reviewing') order by p.requested_at,p.id limit 1;
 select coalesce(sum(c.commission_minor),0) into v_available
 from private.bmw_affiliate_commissions c join private.bmw_affiliate_payment_clearance k on k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id
 where c.affiliate_id=v_affiliate and c.status='approved' and c.eligible_after<=pg_catalog.now()
 and k.clear and k.checked_at between pg_catalog.now()-interval '15 minutes' and pg_catalog.now()
 and not exists(select 1 from private.bmw_affiliate_payout_reservations r where r.commission_id=c.id)
 and not exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=c.id)
 and not exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined');
 if exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions c on c.id=d.commission_id where c.affiliate_id=v_affiliate) then v_enabled:=false;v_available:=0;end if;
 select d.masked_label into v_destination from private.bmw_affiliate_verified_destinations d where d.affiliate_id=v_affiliate and d.revoked_at is null and d.verified_at<=pg_catalog.now();
 return query select case when v_enabled then v_available else 0::bigint end,v_enabled and v_available>=50000 and v_open.id is null and v_destination is not null,50000::bigint,v_open.id,v_open.status,v_open.amount_minor,v_destination is not null,v_destination;
end $fn$;
create function public.bmw_affiliate_withdrawal_status()
returns table(available_minor bigint,request_enabled boolean,minimum_minor bigint,open_request_id uuid,open_request_status text,open_request_minor bigint,destination_verified boolean,destination_label text)
language sql stable security definer set search_path='' as $fn$ select * from private.bmw_affiliate_withdrawal_status(); $fn$;
create function public.bmw_affiliate_request_withdrawal()
returns uuid language sql volatile security definer set search_path='' as $fn$ select private.bmw_affiliate_request_withdrawal(); $fn$;
revoke all on function private.bmw_affiliate_withdrawal_status(),public.bmw_affiliate_withdrawal_status(),public.bmw_affiliate_request_withdrawal() from public,anon,authenticated,service_role;
-- Status is advisory only; the write routine rechecks every condition under lock.
commit;
