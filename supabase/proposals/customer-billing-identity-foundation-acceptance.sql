BEGIN;
-- BringMyWeb customer identity foundation. Testing001 only.
-- No checkout requirement, no tax collection, no historical order updates.
CREATE TABLE private.customer_billing_profiles(
 account_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 billing_name text NOT NULL CHECK(char_length(billing_name) BETWEEN 1 AND 120 AND billing_name=btrim(billing_name) AND billing_name !~ '[[:cntrl:]]'),
 country_code text NOT NULL CHECK(country_code='IN'),
 state_code text NOT NULL CHECK(state_code IN ('01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','26','27','29','30','31','32','33','34','35','36','37','38')),
 revision bigint NOT NULL CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.customer_billing_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.customer_billing_profiles FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.get_my_customer_identity() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_name text; v_email text; v_billing jsonb;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 SELECT p.display_name INTO v_name FROM public.profiles p WHERE p.id=v_actor;
 SELECT CASE WHEN u.email_confirmed_at IS NOT NULL THEN u.email ELSE NULL END INTO v_email FROM auth.users u WHERE u.id=v_actor;
 SELECT jsonb_build_object('billing_name',b.billing_name,'country_code',b.country_code,'state_code',b.state_code,'revision',b.revision) INTO v_billing FROM private.customer_billing_profiles b WHERE b.account_id=v_actor;
 RETURN jsonb_build_object('display_name',v_name,'verified_email',v_email,'billing',v_billing);
END $f$;
CREATE FUNCTION public.update_my_customer_display_name(p_name text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_name text:=btrim(p_name);
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 IF v_name IS NULL OR char_length(v_name) NOT BETWEEN 1 AND 120 OR v_name~'[[:cntrl:]]' THEN RAISE EXCEPTION 'customer_name_invalid' USING ERRCODE='22023';END IF;
 UPDATE public.profiles SET display_name=v_name,updated_at=clock_timestamp() WHERE id=v_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'customer_profile_unavailable';END IF;
 RETURN jsonb_build_object('display_name',v_name);
END $f$;
CREATE FUNCTION public.save_my_customer_billing_profile(p_name text,p_country text,p_state text,p_expected_revision bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_name text:=btrim(p_name); b private.customer_billing_profiles%rowtype;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 IF v_name IS NULL OR char_length(v_name) NOT BETWEEN 1 AND 120 OR v_name~'[[:cntrl:]]' OR p_country IS DISTINCT FROM 'IN' OR p_state IS NULL OR p_state NOT IN ('01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','26','27','29','30','31','32','33','34','35','36','37','38') OR p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'customer_billing_invalid' USING ERRCODE='22023';END IF;
 SELECT * INTO b FROM private.customer_billing_profiles WHERE account_id=v_actor FOR UPDATE;
 IF FOUND THEN
  IF b.revision<>p_expected_revision THEN RAISE EXCEPTION 'customer_billing_revision_conflict' USING ERRCODE='40001';END IF;
  IF (b.billing_name,b.country_code,b.state_code) IS DISTINCT FROM (v_name,p_country,p_state) THEN
   UPDATE private.customer_billing_profiles SET billing_name=v_name,country_code=p_country,state_code=p_state,revision=revision+1,updated_at=clock_timestamp() WHERE account_id=v_actor RETURNING * INTO b;
  END IF;
 ELSE
  IF p_expected_revision<>0 THEN RAISE EXCEPTION 'customer_billing_revision_conflict' USING ERRCODE='40001';END IF;
  INSERT INTO private.customer_billing_profiles(account_id,billing_name,country_code,state_code,revision) VALUES(v_actor,v_name,p_country,p_state,1) RETURNING * INTO b;
 END IF;
 RETURN jsonb_build_object('billing_name',b.billing_name,'country_code',b.country_code,'state_code',b.state_code,'revision',b.revision);
END $f$;
REVOKE ALL ON FUNCTION public.get_my_customer_identity(),public.update_my_customer_display_name(text),public.save_my_customer_billing_profile(text,text,text,bigint) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_my_customer_identity(),public.update_my_customer_display_name(text),public.save_my_customer_billing_profile(text,text,text,bigint) TO authenticated;
DO $t$
DECLARE a uuid; b uuid; v jsonb; old_role text; old_orders bigint; old_captures bigint; old_refunds bigint; n int:=0;
BEGIN
 SELECT p.id INTO a FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE p.platform_role='organizer' AND (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 SELECT p.id INTO b FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE p.id<>a AND (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'two_active_test_accounts_required';END IF;
 SELECT platform_role INTO old_role FROM public.profiles WHERE id=a;
 SELECT count(*) INTO old_orders FROM private.finance_v2_orders;SELECT count(*) INTO old_captures FROM private.finance_v2_captures;SELECT count(*) INTO old_refunds FROM private.finance_v2_refunds;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 v:=public.get_my_customer_identity();IF v->'billing' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'unexpected_billing';END IF;n:=n+1;
 v:=public.update_my_customer_display_name(' Synthetic Account ');IF v->>'display_name'<>'Synthetic Account' OR (SELECT platform_role FROM public.profiles WHERE id=a)<>old_role THEN RAISE EXCEPTION 'profile_role_changed';END IF;n:=n+1;
 v:=public.save_my_customer_billing_profile(' Synthetic Billing ','IN','23',0);IF v->>'billing_name'<>'Synthetic Billing' OR (v->>'revision')::int<>1 THEN RAISE EXCEPTION 'billing_create_failed';END IF;n:=n+1;
 v:=public.get_my_customer_identity();IF v->>'display_name'<>'Synthetic Account' OR v->'billing'->>'billing_name'<>'Synthetic Billing' THEN RAISE EXCEPTION 'identity_separation_failed';END IF;n:=n+1;
 v:=public.save_my_customer_billing_profile('Synthetic Billing','IN','23',1);IF (v->>'revision')::int<>1 THEN RAISE EXCEPTION 'unchanged_save_bumped_revision';END IF;n:=n+1;
 v:=public.save_my_customer_billing_profile('Synthetic Revised','IN','27',1);IF (v->>'revision')::int<>2 THEN RAISE EXCEPTION 'revision_failed';END IF;n:=n+1;
 BEGIN PERFORM public.save_my_customer_billing_profile('Stale write','IN','23',1);RAISE EXCEPTION 'stale_write_accepted';EXCEPTION WHEN serialization_failure THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.save_my_customer_billing_profile('Bad state','IN','99',2);RAISE EXCEPTION 'state_accepted';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.save_my_customer_billing_profile('Bad country','US','23',2);RAISE EXCEPTION 'country_accepted';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.update_my_customer_display_name(E'Bad\nName');RAISE EXCEPTION 'control_character_accepted';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;n:=n+1;
 PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal1')::text,true);
 v:=public.get_my_customer_identity();IF v->'billing' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'cross_account_billing_disclosure';END IF;n:=n+1;
 PERFORM public.save_my_customer_billing_profile('Other account','IN','07',0);IF (SELECT billing_name FROM private.customer_billing_profiles WHERE account_id=a)<>'Synthetic Revised' THEN RAISE EXCEPTION 'cross_account_mutation';END IF;n:=n+1;
 UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id=b;
 BEGIN PERFORM public.get_my_customer_identity();RAISE EXCEPTION 'suspended_read_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.save_my_customer_billing_profile('Blocked','IN','23',1);RAISE EXCEPTION 'suspended_write_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 IF has_table_privilege('authenticated','private.customer_billing_profiles','SELECT') OR has_table_privilege('authenticated','private.customer_billing_profiles','UPDATE') OR has_function_privilege('anon','public.get_my_customer_identity()','execute') OR has_function_privilege('anon','public.save_my_customer_billing_profile(text,text,text,bigint)','execute') OR NOT has_function_privilege('authenticated','public.get_my_customer_identity()','execute') THEN RAISE EXCEPTION 'acl_invalid';END IF;n:=n+1;
 IF (SELECT count(*) FROM private.finance_v2_orders)<>old_orders OR (SELECT count(*) FROM private.finance_v2_captures)<>old_captures OR (SELECT count(*) FROM private.finance_v2_refunds)<>old_refunds OR n<>15 THEN RAISE EXCEPTION 'financial_records_changed';END IF;
END $t$;
ROLLBACK;
SELECT '15_customer_identity_checks_passed' result;