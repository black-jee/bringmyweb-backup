-- Testing001 only; preserve existing attribution, 24-hour enrollment window and 30-day expiry.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.bmw_affiliate_attribute(text)'::regprocedure)) is distinct from '53cc9a17dd096d91eb7afad296c89939' then
  raise exception 'affiliate_attribution_baseline_changed';
 end if;
end $guard$;
CREATE OR REPLACE FUNCTION private.bmw_affiliate_attribute(p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_affiliate uuid; v_owner uuid; v_created timestamptz;
begin
 if v_user is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'affiliate_account_unavailable' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,0));
 if not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then return false; end if;
 if p_code is null or p_code !~ '^[A-Z0-9]{12,32}$' then return false; end if;
 -- The same account lock protects V2 reservation and first acquisition.
 -- Never attach a new referral after any qualifying purchase or open V2 order.
 if private.finance_v2_prior_acquisition(v_user,null) then return false; end if;
 if exists(select 1 from private.finance_v2_orders o where o.account_id=v_user and o.status='reserved') then return false; end if;
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=v_user)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_user and o.status in ('pending','requesting','provider_unknown','created','paid'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_user and o.status in ('reserved','provider_unknown','created','paid'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_user and o.status in ('pending','requesting','provider_unknown','created','paid')) then return false; end if;
 select created_at into v_created from auth.users where id=v_user;
 if v_created is null or v_created<now()-interval '24 hours' then return false; end if;
 select a.id,a.owner_user_id into v_affiliate,v_owner
 from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id
 where a.referral_code=p_code and a.status='active'
 and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs d where d.user_id=a.owner_user_id)
 for share of a;
 if v_affiliate is null or v_owner=v_user then return false; end if;
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at)
 values(v_user,v_affiliate,now(),now()+interval '30 days') on conflict(referred_user_id) do nothing;
 return found;
end $function$;
commit;
