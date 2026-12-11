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
