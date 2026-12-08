-- PROPOSAL ONLY; requires verified provider reconciliation and integration tests.
begin;
create function private.bmw_affiliate_approve_cleared_commission(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_affiliate uuid;
begin
 perform private.bmw_affiliate_require_operator();
 select affiliate_id into v_affiliate from private.bmw_affiliate_commissions where id=p_id;
 if v_affiliate is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_affiliate::text,0));
 update private.bmw_affiliate_commissions c set status='approved'
 where c.id=p_id and c.status='held' and c.eligible_after<=pg_catalog.now()
 and exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=c.affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id))
 and exists(select 1 from private.bmw_affiliate_payment_clearance k where k.commission_id=c.id and k.provider_payment_id=c.provider_payment_id and k.clear and k.checked_at between pg_catalog.now()-interval '15 minutes' and pg_catalog.now())
 and not exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=c.id)
 and not exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=c.publishing_order_id and r.status<>'declined')
 and not exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions dc on dc.id=d.commission_id where dc.affiliate_id=v_affiliate);
 return found;
end;
$$;
revoke all on function private.bmw_affiliate_approve_cleared_commission(uuid) from public,anon,authenticated,service_role;
-- No verified clearance ingestion exists yet. Approval remains unreachable
-- through customer or owner APIs; no public wrappers or grants.
commit;
