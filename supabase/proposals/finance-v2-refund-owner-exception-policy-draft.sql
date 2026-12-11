-- Testing001 only. Preserve historical policy versions; require v2 for new reservations.
BEGIN;
DO $guard$
BEGIN
 IF private.finance_v2_refund_release_ready() THEN RAISE EXCEPTION 'refund_release_must_remain_closed'; END IF;
 IF md5(pg_get_functiondef('public.finance_v2_refund_checkout_policy()'::regprocedure)) <> 'a9327c7597a22f6eed7621fd4ce81957' OR
 md5(pg_get_functiondef('public.finance_v2_reserve_order_with_refund_policy(uuid,uuid,integer,integer,bigint,uuid,text)'::regprocedure)) <> '37089c17b98aa61c470a063385ab650c' THEN RAISE EXCEPTION 'refund_policy_source_drift';END IF;
END $guard$;
ALTER TABLE private.finance_v2_refund_policy_acceptances DROP CONSTRAINT finance_v2_refund_policy_acceptances_policy_version_check,
 ADD CONSTRAINT finance_v2_refund_policy_acceptances_policy_version_check CHECK (policy_version IN ('refund-v1-72h','refund-v2-72h-owner-exception'));
ALTER TABLE private.finance_v2_refund_requests DROP CONSTRAINT finance_v2_refund_requests_policy_version_check,
 ADD CONSTRAINT finance_v2_refund_requests_policy_version_check CHECK (policy_version IN ('refund-v1-72h','refund-v2-72h-owner-exception','legacy-manual-review'));
DO $patch$
DECLARE original text; revised text;
BEGIN
 original:=pg_get_functiondef('public.finance_v2_refund_checkout_policy()'::regprocedure);
 revised:=replace(original,'''refund-v1-72h''','case when exists(select 1 from private.finance_v2_refund_release where singleton and policy_ready) then ''refund-v2-72h-owner-exception'' else ''refund-v1-72h'' end');
 IF revised=original THEN RAISE EXCEPTION 'policy_projection_patch_missing'; END IF;
 EXECUTE revised;
 original:=pg_get_functiondef('public.finance_v2_reserve_order_with_refund_policy(uuid,uuid,integer,integer,bigint,uuid,text)'::regprocedure);
 revised:=replace(original,'p_policy is distinct from ''refund-v1-72h''','(p_policy is null or p_policy not in (''refund-v1-72h'',''refund-v2-72h-owner-exception''))');
 revised:=replace(revised,'  -- Never attach new terms retrospectively to an already existing order.','  if p_policy is distinct from ''refund-v2-72h-owner-exception'' then raise exception ''refund_policy_refresh_required'';end if;'||chr(10)||'  -- Never attach new terms retrospectively to an already existing order.');
 IF strpos(revised,'refund_policy_refresh_required')=0 OR strpos(revised,'p_policy not in')=0 THEN RAISE EXCEPTION 'policy_reservation_patch_missing'; END IF;
 EXECUTE revised;
END $patch$;
DO $verify$
BEGIN
 IF private.finance_v2_refund_release_ready() OR has_function_privilege('anon','public.finance_v2_refund_checkout_policy()','execute') OR NOT has_function_privilege('authenticated','public.finance_v2_refund_checkout_policy()','execute') THEN RAISE EXCEPTION 'policy_acl_or_release_invalid';END IF;
END $verify$;
COMMIT;
