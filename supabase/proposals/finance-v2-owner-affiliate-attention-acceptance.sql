BEGIN;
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

DO $s$
DECLARE a uuid; b uuid; expected bigint;
BEGIN
 SELECT id INTO STRICT a FROM public.profiles WHERE platform_role='owner';
 SELECT u.id INTO STRICT b FROM auth.users u WHERE u.id<>a AND NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=u.id AND p.platform_role='owner') LIMIT 1;
 SELECT count(*) INTO expected FROM private.bmw_affiliates x JOIN auth.users u ON u.id=x.owner_user_id WHERE x.status='pending';
 PERFORM set_config('test.affiliate_owner',a::text,true);PERFORM set_config('test.affiliate_customer',b::text,true);PERFORM set_config('test.affiliate_expected',expected::text,true);
END $s$;
SET LOCAL ROLE authenticated;
DO $t$
DECLARE a uuid:=current_setting('test.affiliate_owner')::uuid; b uuid:=current_setting('test.affiliate_customer')::uuid; v jsonb;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal2')::text,true);
 BEGIN PERFORM public.finance_v2_owner_affiliate_attention();RAISE EXCEPTION 'customer_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 BEGIN PERFORM public.finance_v2_owner_affiliate_attention();RAISE EXCEPTION 'owner_without_mfa_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal2')::text,true);
 v:=public.finance_v2_owner_affiliate_attention();
 IF v->>'mode'<>'test' OR v->>'version'<>'1' OR v->>'applications'<>current_setting('test.affiliate_expected') OR (SELECT count(*) FROM jsonb_object_keys(v))<>7 THEN RAISE EXCEPTION 'invalid_count';END IF;
END $t$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $a$
BEGIN
 BEGIN PERFORM public.finance_v2_owner_affiliate_attention();RAISE EXCEPTION 'anon_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $a$;
RESET ROLE;
ROLLBACK;
SELECT '4_affiliate_attention_checks_passed' result;