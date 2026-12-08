-- Closed candidate: independent reconciliation, never inside publishing fulfillment.
-- Keyset cursor is returned for every inspected order, including ineligible ones.
begin;
create function private.bmw_affiliate_reconcile_order_batch(p_after_paid_at timestamptz default null,p_after_id uuid default null,p_limit integer default 25)
returns table(order_id uuid,paid_at timestamptz,commission_id uuid)
language plpgsql security definer set search_path='' as $fn$
declare v_order record;v_commission uuid;
begin
 if p_limit is null or p_limit not between 1 and 50 or ((p_after_paid_at is null)<>(p_after_id is null)) then raise exception 'affiliate_accrual_cursor_invalid' using errcode='22023';end if;
 perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and accrual_enabled for share;
 if not found then raise exception 'affiliate_accrual_disabled' using errcode='42501';end if;
 for v_order in select o.id,o.paid_at from private.site_publishing_orders o
 where o.payment_mode='live' and o.status='paid' and o.paid_at is not null and o.paid_at<=pg_catalog.now()
 and (p_after_paid_at is null or (o.paid_at,o.id)>(p_after_paid_at,p_after_id))
 and exists(select 1 from private.bmw_affiliate_attributions t where t.referred_user_id=o.owner_user_id)
 order by o.paid_at,o.id limit p_limit
 loop
 v_commission:=private.bmw_affiliate_record_verified_order(v_order.id);
 return query select v_order.id,v_order.paid_at,v_commission;
 end loop;
end $fn$;
revoke all on function private.bmw_affiliate_reconcile_order_batch(timestamptz,uuid,integer) from public,anon,authenticated,service_role;
-- No scheduler, grants, or production activation. A failed batch rolls back without
-- affecting the customer's payment or publishing transaction. Restart from a
-- persisted cursor only after commit; periodically replay from the start to catch
-- late evidence. Unique commission constraints make retries idempotent.
commit;
