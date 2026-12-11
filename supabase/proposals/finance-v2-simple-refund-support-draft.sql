-- Testing001 only; refund release remains closed. Reviewed rollback rehearsal 2026-12-12.
BEGIN;
DO $guard$
BEGIN
 IF private.finance_v2_refund_release_ready() THEN RAISE EXCEPTION 'refund_release_must_remain_closed'; END IF;
 IF md5(pg_get_functiondef('private.finance_v2_request_refund(uuid,uuid,text,text)'::regprocedure)) <> '4145bc07c16230aaa89e830c505bc860'
 OR md5(pg_get_functiondef('private.finance_v2_decide_refund(uuid,text,integer,text)'::regprocedure)) <> '68863a2a9695d2439af1fde9205054c8'
 OR md5(pg_get_functiondef('private.finance_v2_owner_refund_queue(integer,integer)'::regprocedure)) <> '14eb4a860405a9d0c81ce662957cf0f3' THEN RAISE EXCEPTION 'refund_source_drift'; END IF;
END $guard$;
ALTER TABLE private.finance_v2_refund_requests ADD COLUMN mobile_number text;
ALTER TABLE private.finance_v2_refund_requests ADD CONSTRAINT finance_v2_refund_mobile_format CHECK (mobile_number IS NULL OR mobile_number ~ '^[+]?[0-9]{10,15}$');
DO $patch$
DECLARE original text; revised text; part text;
BEGIN
 original:=pg_get_functiondef('private.finance_v2_request_refund(uuid,uuid,text,text)'::regprocedure);
 revised:=replace(original,'p_reason text, p_details text)','p_reason text, p_details text, p_mobile text)');
 revised:=replace(revised,'detail text:=btrim(coalesce(p_details,''''));','detail text:=btrim(coalesce(p_details,'''')); mobile text:=regexp_replace(btrim(coalesce(p_mobile,'''')),''[[:space:]()-]'','''',''g'');');
 revised:=replace(revised,' if p_order is null or p_key is null',' if mobile !~ ''^[+]?[0-9]{10,15}$'' then raise exception ''refund_mobile_invalid'' using errcode=''22023'';end if;'||chr(10)||' if p_order is null or p_key is null');
 revised:=replace(revised,'(r.order_id,r.reason,r.details) is distinct from (p_order,p_reason,detail)','(r.order_id,r.reason,r.details,r.mobile_number) is distinct from (p_order,p_reason,detail,mobile)');
 part:=' if v_policy=''refund-v1-72h'' and ts>c.recorded_at+interval ''72 hours'' and p_reason in (''changed_mind'',''accidental_purchase'') then raise exception ''refund_standard_window_closed'';end if;';
 IF strpos(revised,part)=0 THEN RAISE EXCEPTION 'late_request_patch_missing'; END IF;
 revised:=replace(revised,part,' -- Late requests remain reviewable; within_window records eligibility.');
 revised:=replace(revised,'within_window,captured_minor,remaining_at_request_minor)','within_window,captured_minor,remaining_at_request_minor,mobile_number)');
 revised:=replace(revised,'ts<=c.recorded_at+interval ''72 hours'',c.amount_minor,c.amount_minor-refunded) returning','ts<=c.recorded_at+interval ''72 hours'',c.amount_minor,c.amount_minor-refunded,mobile) returning');
 IF strpos(revised,'p_mobile text)')=0 OR strpos(revised,'refund_mobile_invalid')=0 OR strpos(revised,'r.mobile_number')=0 OR strpos(revised,'remaining_at_request_minor,mobile_number)')=0 OR strpos(revised,'c.amount_minor-refunded,mobile) returning')=0 OR strpos(revised,'refund_standard_window_closed')>0 THEN RAISE EXCEPTION 'refund_request_patch_incomplete'; END IF;
 EXECUTE revised;
 original:=pg_get_functiondef('private.finance_v2_decide_refund(uuid,text,integer,text)'::regprocedure);
 part:=' if p_decision=''approved'' and r.policy_version=''refund-v1-72h'' and not r.within_window and r.reason in (''changed_mind'',''accidental_purchase'',''other'') then raise exception ''refund_exception_required'';end if;';
 IF strpos(original,part)=0 THEN RAISE EXCEPTION 'late_approval_patch_missing'; END IF;
 revised:=replace(original,part,' -- Owner may approve late requests; mandatory audited reason remains.');
 EXECUTE revised;
 original:=pg_get_functiondef('private.finance_v2_owner_refund_queue(integer,integer)'::regprocedure);
 revised:=replace(original,'r.policy_version,r.details,r.requested_at','r.policy_version,r.details,r.mobile_number,r.capture_recorded_at,r.requested_at');
 IF revised=original THEN RAISE EXCEPTION 'refund_owner_queue_patch_missing'; END IF;
 EXECUTE revised;
END $patch$;
REVOKE ALL ON FUNCTION private.finance_v2_request_refund(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.finance_v2_submit_support_refund_request(p_order uuid,p_key uuid,p_reason text,p_details text,p_mobile text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM private.finance_v2_require_refund_release();
 RETURN private.finance_v2_request_refund(p_order,p_key,p_reason,p_details,p_mobile);
END $$;
REVOKE ALL ON FUNCTION public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.finance_v2_submit_refund_request(p_order uuid,p_key uuid,p_reason text,p_details text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM private.finance_v2_require_refund_release();
 RAISE EXCEPTION 'refund_mobile_required_update_client' USING ERRCODE='22023';
END $$;
CREATE FUNCTION private.finance_v2_require_new_refund_mobile() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.mobile_number IS NULL OR NEW.mobile_number !~ '^[+]?[0-9]{10,15}$' THEN RAISE EXCEPTION 'refund_mobile_required' USING ERRCODE='22023'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.finance_v2_require_new_refund_mobile() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER finance_v2_new_refund_mobile BEFORE INSERT ON private.finance_v2_refund_requests FOR EACH ROW EXECUTE FUNCTION private.finance_v2_require_new_refund_mobile();
DO $verify$
BEGIN
 IF private.finance_v2_refund_release_ready() OR
 has_function_privilege('anon','public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text)','EXECUTE') OR
 has_function_privilege('service_role','public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text)','EXECUTE') OR
 NOT has_function_privilege('authenticated','public.finance_v2_submit_support_refund_request(uuid,uuid,text,text,text)','EXECUTE') OR
 has_function_privilege('authenticated','private.finance_v2_request_refund(uuid,uuid,text,text,text)','EXECUTE') OR
 has_table_privilege('authenticated','private.finance_v2_refund_requests','SELECT') THEN RAISE EXCEPTION 'refund_support_permission_boundary_failed'; END IF;
END $verify$;
COMMIT;
