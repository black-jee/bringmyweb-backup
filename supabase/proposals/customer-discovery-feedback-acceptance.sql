BEGIN;
-- Optional first-publication feedback; isolated from verified affiliate attribution.
CREATE TABLE private.customer_discovery_feedback(
 account_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 source text NOT NULL CHECK(source IN ('instagram','youtube','google','whatsapp','word_of_mouth','affiliate_or_influencer','other','skipped')),
 answered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.customer_discovery_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.customer_discovery_feedback FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.customer_discovery_eligible(p_actor uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.site_projects p JOIN public.site_versions v ON v.project_id=p.id AND v.owner_user_id=p.owner_user_id WHERE p.owner_user_id=p_actor AND p.status='published')
$f$;
REVOKE ALL ON FUNCTION private.customer_discovery_eligible(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.get_my_customer_discovery_feedback() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); s text;
BEGIN
 IF a IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'discovery_feedback_unavailable' USING ERRCODE='42501';END IF;
 SELECT source INTO s FROM private.customer_discovery_feedback WHERE account_id=a;
 RETURN jsonb_build_object('eligible',s IS NULL AND private.customer_discovery_eligible(a),'answer',s);
END $f$;
CREATE FUNCTION public.save_my_customer_discovery_feedback(p_source text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); s text;
BEGIN
 IF a IS NULL OR NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'discovery_feedback_unavailable' USING ERRCODE='42501';END IF;
 IF p_source IS NULL OR p_source NOT IN ('instagram','youtube','google','whatsapp','word_of_mouth','affiliate_or_influencer','other','skipped') THEN RAISE EXCEPTION 'discovery_source_invalid' USING ERRCODE='22023';END IF;
 SELECT source INTO s FROM private.customer_discovery_feedback WHERE account_id=a;
 IF FOUND THEN
  IF s<>p_source THEN RAISE EXCEPTION 'discovery_feedback_already_recorded' USING ERRCODE='40001';END IF;
 ELSE
  IF NOT private.customer_discovery_eligible(a) THEN RAISE EXCEPTION 'discovery_feedback_not_eligible' USING ERRCODE='55000';END IF;
  INSERT INTO private.customer_discovery_feedback(account_id,source) VALUES(a,p_source);
 END IF;
 RETURN jsonb_build_object('eligible',false,'answer',p_source);
END $f$;
CREATE FUNCTION public.owner_customer_discovery_summary() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid; rows jsonb; skips bigint;
BEGIN
 a:=private.finance_v2_require_owner();
 IF NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'discovery_owner_unavailable' USING ERRCODE='42501';END IF;
 WITH captures AS (
  SELECT o.account_id,sum(c.amount_minor)::bigint gross_minor
  FROM private.finance_v2_orders o JOIN private.finance_v2_captures c ON c.order_id=o.id
  JOIN private.finance_v2_provider_orders p ON p.order_id=o.id AND p.provider_order_id=c.provider_order_id
  WHERE o.payment_mode='test' AND c.currency='INR' AND o.currency=c.currency AND o.amount_minor=c.amount_minor
  GROUP BY o.account_id
 ), groups AS (
  SELECT f.source,count(*)::bigint respondents,count(c.account_id)::bigint captured_accounts,coalesce(sum(c.gross_minor),0)::bigint gross_minor
  FROM private.customer_discovery_feedback f LEFT JOIN captures c ON c.account_id=f.account_id
  WHERE f.source<>'skipped' GROUP BY f.source
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('source',source,'respondents',respondents,'captured_accounts',captured_accounts,'gross_minor',gross_minor) ORDER BY respondents DESC,source),'[]'::jsonb) INTO rows FROM groups;
 SELECT count(*) INTO skips FROM private.customer_discovery_feedback WHERE source='skipped';
 RETURN jsonb_build_object('version',1,'mode','test','basis','self_reported_respondents','rows',rows,'skipped',skips);
END $f$;
REVOKE ALL ON FUNCTION public.get_my_customer_discovery_feedback(),public.save_my_customer_discovery_feedback(text),public.owner_customer_discovery_summary() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_my_customer_discovery_feedback(),public.save_my_customer_discovery_feedback(text),public.owner_customer_discovery_summary() TO authenticated;

DO $t$
DECLARE a uuid; b uuid; own uuid; v jsonb; n int:=0; old_orders bigint; old_captures bigint; old_refunds bigint;
BEGIN
 SELECT count(*) INTO old_orders FROM private.finance_v2_orders;SELECT count(*) INTO old_captures FROM private.finance_v2_captures;SELECT count(*) INTO old_refunds FROM private.finance_v2_refunds;
 SELECT id INTO STRICT own FROM public.profiles WHERE platform_role='owner';
 SELECT u.id INTO STRICT a FROM auth.users u WHERE u.id<>own AND private.customer_discovery_eligible(u.id) AND (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 SELECT u.id INTO STRICT b FROM auth.users u WHERE u.id<>own AND NOT private.customer_discovery_eligible(u.id) AND (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal1')::text,true);
 IF public.get_my_customer_discovery_feedback() IS DISTINCT FROM jsonb_build_object('eligible',false,'answer',NULL) THEN RAISE EXCEPTION 'prepublication_prompt';END IF;n:=n+1;
 BEGIN PERFORM public.save_my_customer_discovery_feedback('instagram');RAISE EXCEPTION 'prepublication_answer';EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;END;n:=n+1;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 IF public.get_my_customer_discovery_feedback()->>'eligible'<>'true' THEN RAISE EXCEPTION 'prompt_missing';END IF;n:=n+1;
 BEGIN PERFORM public.save_my_customer_discovery_feedback('arbitrary tracking string');RAISE EXCEPTION 'free_text_allowed';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;n:=n+1;
 v:=public.save_my_customer_discovery_feedback('instagram');IF v IS DISTINCT FROM jsonb_build_object('eligible',false,'answer','instagram') OR v IS DISTINCT FROM public.get_my_customer_discovery_feedback() THEN RAISE EXCEPTION 'answer_not_saved';END IF;n:=n+1;
 IF public.save_my_customer_discovery_feedback('instagram') IS DISTINCT FROM v THEN RAISE EXCEPTION 'replay_failed';END IF;n:=n+1;
 BEGIN PERFORM public.save_my_customer_discovery_feedback('affiliate_or_influencer');RAISE EXCEPTION 'answer_overwritten';EXCEPTION WHEN serialization_failure THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.owner_customer_discovery_summary();RAISE EXCEPTION 'customer_report_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 PERFORM set_config('request.jwt.claim.sub',own::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal1')::text,true);
 BEGIN PERFORM public.owner_customer_discovery_summary();RAISE EXCEPTION 'owner_without_mfa_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 v:=public.owner_customer_discovery_summary();IF v->>'basis'<>'self_reported_respondents' OR v->'rows'->0->>'source'<>'instagram' OR (v->'rows'->0->>'respondents')::int<>1 OR (v->'rows'->0->>'captured_accounts')::int>1 OR v::text LIKE '%'||a::text||'%' THEN RAISE EXCEPTION 'report_incorrect';END IF;n:=n+1;
 DELETE FROM private.customer_discovery_feedback WHERE account_id=a;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 PERFORM public.save_my_customer_discovery_feedback('skipped');IF public.get_my_customer_discovery_feedback() IS DISTINCT FROM jsonb_build_object('eligible',false,'answer','skipped') THEN RAISE EXCEPTION 'skip_not_persistent';END IF;n:=n+1;
 IF has_table_privilege('authenticated','private.customer_discovery_feedback','SELECT,INSERT,UPDATE,DELETE') OR has_function_privilege('anon','public.get_my_customer_discovery_feedback()','EXECUTE') OR has_function_privilege('anon','public.owner_customer_discovery_summary()','EXECUTE') OR (SELECT count(*) FROM private.finance_v2_orders)<>old_orders OR (SELECT count(*) FROM private.finance_v2_captures)<>old_captures OR (SELECT count(*) FROM private.finance_v2_refunds)<>old_refunds OR n<>11 THEN RAISE EXCEPTION 'acceptance_failed';END IF;
END $t$;
ROLLBACK;
SELECT '11_customer_discovery_checks_passed' result;