BEGIN;
-- Customers without a privileged platform profile can edit a display name.
-- Never create a role-bearing public.profiles row for an ordinary customer.
CREATE TABLE private.customer_account_names(
 account_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 display_name text NOT NULL CHECK(char_length(display_name) BETWEEN 1 AND 120 AND display_name=btrim(display_name) AND display_name !~ '[[:cntrl:]]'),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.customer_account_names ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.customer_account_names FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_my_customer_identity() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_name text; v_email text; v_billing jsonb;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 SELECT coalesce(nullif(n.display_name,''),nullif(p.display_name,''),nullif(btrim(u.raw_user_meta_data->>'full_name'),''),nullif(btrim(u.raw_user_meta_data->>'name'),'')),
 CASE WHEN u.email_confirmed_at IS NOT NULL THEN u.email ELSE NULL END INTO v_name,v_email
 FROM auth.users u LEFT JOIN public.profiles p ON p.id=u.id LEFT JOIN private.customer_account_names n ON n.account_id=u.id WHERE u.id=v_actor;
 IF v_name IS NOT NULL AND (char_length(v_name)>120 OR v_name~'[[:cntrl:]]') THEN v_name:=NULL;END IF;
 SELECT jsonb_build_object('billing_name',b.billing_name,'country_code',b.country_code,'state_code',b.state_code,'revision',b.revision) INTO v_billing FROM private.customer_billing_profiles b WHERE b.account_id=v_actor;
 RETURN jsonb_build_object('display_name',v_name,'verified_email',v_email,'billing',v_billing);
END $f$;
CREATE OR REPLACE FUNCTION public.update_my_customer_display_name(p_name text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_name text:=btrim(p_name);
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 IF v_name IS NULL OR char_length(v_name) NOT BETWEEN 1 AND 120 OR p_name~'[[:cntrl:]]' THEN RAISE EXCEPTION 'customer_name_invalid' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM private.customer_account_names WHERE account_id=v_actor) OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor) THEN
  INSERT INTO private.customer_account_names(account_id,display_name) VALUES(v_actor,v_name)
  ON CONFLICT(account_id) DO UPDATE SET display_name=excluded.display_name,updated_at=clock_timestamp();
 ELSE
  UPDATE public.profiles SET display_name=v_name,updated_at=clock_timestamp() WHERE id=v_actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'customer_profile_unavailable';END IF;
 END IF;
 RETURN jsonb_build_object('display_name',v_name);
END $f$;
REVOKE ALL ON FUNCTION public.get_my_customer_identity(),public.update_my_customer_display_name(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_my_customer_identity(),public.update_my_customer_display_name(text) TO authenticated;

DO $t$
DECLARE a uuid; b uuid; v jsonb; name_before text; role_before text; count_before bigint; n int:=0;
BEGIN
 SELECT count(*) INTO count_before FROM public.profiles;
 SELECT u.id INTO STRICT a FROM auth.users u WHERE NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=u.id) AND (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 SELECT p.id,p.platform_role INTO STRICT b,role_before FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 UPDATE auth.users SET raw_user_meta_data=coalesce(raw_user_meta_data,'{}'::jsonb)||jsonb_build_object('full_name','Synthetic Google name') WHERE id=a;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 IF public.get_my_customer_identity()->>'display_name'<>'Synthetic Google name' THEN RAISE EXCEPTION 'prefill_failed';END IF;n:=n+1;
 v:=public.update_my_customer_display_name('Synthetic customer');IF v->>'display_name'<>'Synthetic customer' OR public.get_my_customer_identity()->>'display_name'<>'Synthetic customer' THEN RAISE EXCEPTION 'customer_name_save_failed';END IF;n:=n+1;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=a) OR (SELECT count(*) FROM public.profiles)<>count_before THEN RAISE EXCEPTION 'role_created';END IF;n:=n+1;
 PERFORM public.update_my_customer_display_name('Synthetic changed');IF (SELECT display_name FROM private.customer_account_names WHERE account_id=a)<>'Synthetic changed' THEN RAISE EXCEPTION 'name_update_failed';END IF;n:=n+1;
 PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal1')::text,true);
 PERFORM public.update_my_customer_display_name('Synthetic existing profile');IF (SELECT platform_role FROM public.profiles WHERE id=b)<>role_before OR (SELECT display_name FROM public.profiles WHERE id=b)<>'Synthetic existing profile' OR (SELECT display_name FROM private.customer_account_names WHERE account_id=a)<>'Synthetic changed' THEN RAISE EXCEPTION 'profile_isolation_failed';END IF;n:=n+1;
 IF has_table_privilege('authenticated','private.customer_account_names','SELECT,INSERT,UPDATE,DELETE') OR has_function_privilege('anon','public.get_my_customer_identity()','EXECUTE') OR n<>5 THEN RAISE EXCEPTION 'acl_failed';END IF;
END $t$;
ROLLBACK;
SELECT '5_account_name_compatibility_checks_passed' result;