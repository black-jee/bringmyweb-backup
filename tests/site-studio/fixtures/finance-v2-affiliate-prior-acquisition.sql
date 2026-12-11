CREATE OR REPLACE FUNCTION private.finance_v2_prior_acquisition(p_account uuid, p_exclude_order uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.commercial_test_acquisitions where account_id=p_account)
 or exists(select 1 from private.site_test_payment_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.site_publishing_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.bmw_affiliate_commissions where referred_user_id=p_account and payment_mode='test')
 or exists(select 1 from private.bmw_test_affiliate_earnings where referred_user_id=p_account)
 or exists(select 1 from private.finance_v2_first_acquisitions where account_id=p_account)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_account and o.id is distinct from p_exclude_order)
$function$;
