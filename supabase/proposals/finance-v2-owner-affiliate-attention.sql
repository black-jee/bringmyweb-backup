-- Owner-only aggregate Test Mode review counts. No payout details or writes.
CREATE FUNCTION public.finance_v2_owner_affiliate_attention() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid;
BEGIN
 actor:=private.finance_v2_require_owner();
 IF NOT coalesce(private.is_active_account(),false) OR NOT EXISTS(SELECT 1 FROM private.bmw_affiliate_program_settings WHERE singleton AND enabled AND operator_enabled) THEN
  RAISE EXCEPTION 'affiliate_attention_unavailable' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('version',1,'mode','test',
 'applications',(SELECT count(*) FROM private.bmw_affiliates a JOIN auth.users u ON u.id=a.owner_user_id WHERE a.status='pending'),
 'destinations',(SELECT count(*) FROM private.bmw_test_affiliate_destinations d JOIN private.bmw_affiliates a ON a.id=d.affiliate_id JOIN auth.users u ON u.id=a.owner_user_id WHERE d.status='pending'),
 'earlier_withdrawals',(SELECT count(*) FROM private.bmw_test_affiliate_payouts p JOIN private.bmw_affiliates a ON a.id=p.affiliate_id JOIN auth.users u ON u.id=a.owner_user_id WHERE p.status IN ('requested','reviewing')),
 'v2_legacy_withdrawals',(SELECT count(*) FROM private.finance_v2_withdrawal_requests WHERE status IN ('requested','approved')),
 'v2_net_withdrawals',(SELECT count(*) FROM private.finance_v2_net_withdrawal_requests WHERE status IN ('requested','approved')));
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_owner_affiliate_attention() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_owner_affiliate_attention() TO authenticated;
