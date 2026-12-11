-- Testing001 only: accept and track requests while provider execution is closed.
BEGIN;
DO $guard$
BEGIN
 IF private.finance_v2_refund_release_ready() OR NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_release WHERE singleton AND target='Testing001') THEN RAISE EXCEPTION 'refund_intake_target_invalid';END IF;
END $guard$;
ALTER TABLE private.finance_v2_refund_release ADD COLUMN intake_ready boolean NOT NULL DEFAULT false;
CREATE FUNCTION private.finance_v2_refund_intake_ready() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.finance_v2_refund_release_ready() OR EXISTS(SELECT 1 FROM private.finance_v2_refund_release WHERE singleton AND target='Testing001' AND intake_ready)
$f$;
REVOKE ALL ON FUNCTION private.finance_v2_refund_intake_ready() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.finance_v2_require_refund_intake() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT private.finance_v2_refund_intake_ready() THEN RAISE EXCEPTION 'refund_intake_closed' USING ERRCODE='55000'; END IF;
END $f$;
REVOKE ALL ON FUNCTION private.finance_v2_require_refund_intake() FROM PUBLIC,anon,authenticated,service_role;
DO $patch$
DECLARE spec record; original text; revised text;
BEGIN
 FOR spec IN SELECT * FROM (VALUES
 ('public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text)','6835a8b043b901ac9d42b148f85dccb6'),
 ('public.finance_v2_list_refund_requests(uuid)','9a8c3a34153c7af4e3de306c29746c6e'),
 ('public.finance_v2_list_owner_refunds(integer,integer)','aca76df38535af4e1556e850f3a9ff04'),
 ('public.finance_v2_my_refund_notifications(integer)','f828c6cb16fe7d186dc0fb4e9a338bc4')
 ) AS v(signature,expected_hash) LOOP
  original:=pg_get_functiondef(spec.signature::regprocedure);
  IF md5(original)<>spec.expected_hash THEN RAISE EXCEPTION 'refund_intake_source_drift: %',spec.signature; END IF;
  revised:=replace(original,'private.finance_v2_require_refund_release()','private.finance_v2_require_refund_intake()');
  IF revised=original THEN RAISE EXCEPTION 'refund_intake_patch_missing'; END IF;
  EXECUTE revised;
 END LOOP;
 IF md5(pg_get_functiondef('public.finance_v2_refund_capability()'::regprocedure))<>'c5240dae411e126a452f84b7a0fcdd22' THEN RAISE EXCEPTION 'refund_capability_source_drift';END IF;
END $patch$;
CREATE OR REPLACE FUNCTION public.finance_v2_refund_capability() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'refund_sign_in_required' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('mode','test','target','Testing001','released',private.finance_v2_refund_release_ready(),'intake_ready',private.finance_v2_refund_intake_ready());
END $f$;
DO $check$
BEGIN
 IF private.finance_v2_refund_intake_ready() OR private.finance_v2_refund_release_ready() OR has_function_privilege('anon','public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text)','execute') OR has_function_privilege('authenticated','private.finance_v2_require_refund_intake()','execute') OR md5(pg_get_functiondef('public.finance_v2_review_refund_request(uuid,text,integer,text)'::regprocedure))<>'feaab74dbf379f0a6b3754a7d833d62f' THEN RAISE EXCEPTION 'refund_intake_acl_or_gate_invalid';END IF;
END $check$;
COMMIT;
