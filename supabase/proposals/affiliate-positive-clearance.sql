-- Closed candidate. Do not enable until actual Live provider coverage and
-- authenticated ingestion have been independently accepted.
begin;
alter table private.bmw_affiliate_program_settings add column provider_clearance_enabled boolean not null default false;
create function private.bmw_affiliate_record_verified_clearance(p_payment_id text,p_order_id text,p_amount_minor integer,p_checked_at timestamptz,p_digest text)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare v_commission private.bmw_affiliate_commissions%rowtype;
begin
 if p_payment_id is null or p_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_order_id is null or p_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_amount_minor is null or p_amount_minor<=0 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$' or p_checked_at is null or p_checked_at not between pg_catalog.now()-interval '2 minutes' and pg_catalog.now() then raise exception 'affiliate_clearance_invalid' using errcode='22023';end if;
 perform 1 from private.bmw_affiliate_program_settings where singleton and enabled and accrual_enabled and provider_clearance_enabled for share;
 if not found then return false;end if;
 select * into v_commission from private.bmw_affiliate_commissions where provider_payment_id=p_payment_id and payment_mode='live';
 if not found then return false;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bmw-affiliate:'||v_commission.affiliate_id::text,0));
 select * into v_commission from private.bmw_affiliate_commissions where id=v_commission.id for update;
 if v_commission.status not in ('held','approved') or v_commission.eligible_amount_minor is distinct from p_amount_minor or not exists(select 1 from private.site_publishing_orders o where o.id=v_commission.publishing_order_id and o.payment_mode='live' and o.status='paid' and o.provider_order_id=p_order_id and o.provider_payment_id=p_payment_id and o.amount_minor=p_amount_minor and o.currency='INR') or exists(select 1 from private.bmw_affiliate_payment_adjustments a where a.commission_id=v_commission.id) or exists(select 1 from private.site_live_payment_refund_reviews r where r.publishing_order_id=v_commission.publishing_order_id and r.status<>'declined') then return false;end if;
 if exists(select 1 from private.bmw_affiliate_clearance_blocks b where b.commission_id=v_commission.id and b.blocked_at>=p_checked_at) then return false;end if;
 insert into private.bmw_affiliate_payment_clearance(commission_id,checked_at,provider_payment_id,evidence_sha256,clear) values(v_commission.id,p_checked_at,p_payment_id,p_digest,true)
 on conflict(commission_id) do update set checked_at=excluded.checked_at,evidence_sha256=excluded.evidence_sha256,clear=true
 where private.bmw_affiliate_payment_clearance.checked_at<excluded.checked_at;
 if not found then return false;end if;
 -- Automatic maturation is part of the trusted clearance transaction. No
 -- browser can approve earnings or invent a successful provider scan.
 update private.bmw_affiliate_commissions c set status='approved'
 where c.id=v_commission.id and c.status='held' and c.eligible_after<=pg_catalog.now()
 and exists(select 1 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.id=c.affiliate_id and a.status='active' and (u.banned_until is null or u.banned_until<=pg_catalog.now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs d where d.user_id=u.id))
 and not exists(select 1 from private.bmw_affiliate_recovery_debts d join private.bmw_affiliate_commissions dc on dc.id=d.commission_id where dc.affiliate_id=c.affiliate_id);
 return true;
end $fn$;
revoke all on function private.bmw_affiliate_record_verified_clearance(text,text,integer,timestamptz,text) from public,anon,authenticated,service_role;
-- Digest alone is not authenticity. No public or service-role grant.
commit;
