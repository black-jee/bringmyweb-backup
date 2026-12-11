CREATE OR REPLACE FUNCTION public.finance_v2_reserve_order_with_billing_identity(p_draft uuid,p_plan uuid,p_revision integer,p_expected_amount_minor integer,p_expected_draft_revision bigint,p_request uuid,p_billing_revision bigint,p_policy text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); b private.customer_billing_profiles%rowtype; o private.finance_v2_orders%rowtype; s private.finance_v2_billing_snapshots%rowtype; v_email text; v_result jsonb; v_policy_ready boolean; v_billing_required boolean;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 IF p_request IS NULL OR p_billing_revision IS NULL OR p_billing_revision<1 THEN RAISE EXCEPTION 'billing_confirmation_required' USING ERRCODE='22023';END IF;
 SELECT * INTO o FROM private.finance_v2_orders WHERE account_id=v_actor AND request_id=p_request;
 IF FOUND THEN
  SELECT * INTO s FROM private.finance_v2_billing_snapshots WHERE order_id=o.id;
  IF NOT FOUND THEN RAISE EXCEPTION 'historical_order_without_billing_snapshot' USING ERRCODE='55000';END IF;
  IF s.profile_revision<>p_billing_revision THEN RAISE EXCEPTION 'billing_snapshot_revision_conflict' USING ERRCODE='40001';END IF;
  IF (o.draft_id,o.plan_id,o.plan_revision,o.amount_minor,o.draft_revision) IS DISTINCT FROM (p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision) THEN RAISE EXCEPTION 'finance_v2_request_conflict' USING ERRCODE='23505';END IF;
  IF p_policy IS DISTINCT FROM (SELECT policy_version FROM private.finance_v2_refund_policy_acceptances WHERE account_id=v_actor AND request_key=p_request) THEN RAISE EXCEPTION 'refund_policy_acceptance_conflict' USING ERRCODE='40001';END IF;
  RETURN private.finance_v2_order_view(o);
 END IF;
 -- The shared account lock is already acquired by is_active_account_for_write().
 -- Only new reservations require release; historical exact replay stays available.
 SELECT required INTO STRICT v_billing_required FROM private.finance_v2_billing_snapshot_release WHERE singleton FOR SHARE;
 IF NOT v_billing_required THEN RAISE EXCEPTION 'billing_snapshot_release_closed' USING ERRCODE='55000';END IF;
 SELECT * INTO b FROM private.customer_billing_profiles WHERE account_id=v_actor;
 IF NOT FOUND OR b.revision<>p_billing_revision THEN RAISE EXCEPTION 'customer_billing_revision_conflict' USING ERRCODE='40001';END IF;
 SELECT email INTO v_email FROM auth.users WHERE id=v_actor AND email_confirmed_at IS NOT NULL;
 IF v_email IS NULL THEN RAISE EXCEPTION 'verified_billing_email_required' USING ERRCODE='55000';END IF;
 SELECT policy_ready INTO STRICT v_policy_ready FROM private.finance_v2_refund_release WHERE singleton FOR SHARE;
 IF v_policy_ready AND p_policy IS NULL THEN RAISE EXCEPTION 'refund_policy_acceptance_required' USING ERRCODE='55000';END IF;
 IF p_policy IS NOT NULL THEN
  v_result:=public.finance_v2_reserve_order_with_refund_policy(p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision,p_request,p_policy);
 ELSE
  v_result:=public.finance_v2_reserve_order(p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision,p_request);
 END IF;
 SELECT * INTO STRICT o FROM private.finance_v2_orders WHERE account_id=v_actor AND request_id=p_request AND payment_mode='test';
 IF v_result->>'id' IS DISTINCT FROM o.id::text OR (o.draft_id,o.plan_id,o.plan_revision,o.amount_minor,o.draft_revision) IS DISTINCT FROM (p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision) THEN RAISE EXCEPTION 'billing_reservation_unconfirmed';END IF;
 INSERT INTO private.finance_v2_billing_snapshots(order_id,billing_name,country_code,state_code,verified_email,profile_revision) VALUES(o.id,b.billing_name,b.country_code,b.state_code,v_email,b.revision);
 RETURN v_result;
END $f$;

-- This classification is conservative and is not permission to purge data.
CREATE FUNCTION private.finance_v2_billing_retention_class(p_order uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT CASE
  WHEN NOT EXISTS(SELECT 1 FROM private.finance_v2_billing_snapshots b WHERE b.order_id=o.id) THEN 'no_snapshot'
  WHEN EXISTS(SELECT 1 FROM private.site_legal_cases l WHERE l.project_id=o.project_id)
    OR EXISTS(SELECT 1 FROM private.site_legal_restrictions l WHERE l.project_id=o.project_id)
    OR EXISTS(SELECT 1 FROM private.finance_v2_pending_disputes d WHERE d.order_id=o.id)
    OR EXISTS(SELECT 1 FROM private.finance_v2_dispute_events d WHERE d.order_id=o.id)
    OR EXISTS(SELECT 1 FROM private.finance_v2_refund_requests r WHERE r.order_id=o.id)
    OR EXISTS(SELECT 1 FROM private.finance_v2_refunds r WHERE r.order_id=o.id)
   THEN 'preserve_review_evidence'
  WHEN EXISTS(SELECT 1 FROM private.finance_v2_captures c WHERE c.order_id=o.id)
    OR EXISTS(SELECT 1 FROM private.finance_v2_settlements s WHERE s.order_id=o.id)
   THEN 'preserve_financial'
  WHEN EXISTS(SELECT 1 FROM private.finance_v2_provider_orders p WHERE p.order_id=o.id) THEN 'preserve_provider_evidence'
  WHEN o.status='cancelled' AND o.cancelled_at IS NOT NULL THEN 'unstarted_cancelled_review_candidate'
  ELSE 'preserve_open_or_unclassified'
 END FROM private.finance_v2_orders o WHERE o.id=p_order AND o.payment_mode='test'
$f$;
REVOKE ALL ON FUNCTION private.finance_v2_billing_retention_class(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.finance_v2_owner_billing_retention_summary() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid; v jsonb; required boolean;
BEGIN
 a:=private.finance_v2_require_owner();
 IF NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'billing_retention_owner_unavailable' USING ERRCODE='42501';END IF;
 SELECT r.required INTO STRICT required FROM private.finance_v2_billing_snapshot_release r WHERE singleton;
 SELECT jsonb_build_object(
 'total_orders',count(*),
 'no_snapshot',count(*) FILTER(WHERE category='no_snapshot'),
 'preserve_review_evidence',count(*) FILTER(WHERE category='preserve_review_evidence'),
 'preserve_financial',count(*) FILTER(WHERE category='preserve_financial'),
 'preserve_provider_evidence',count(*) FILTER(WHERE category='preserve_provider_evidence'),
 'unstarted_cancelled_review_candidate',count(*) FILTER(WHERE category='unstarted_cancelled_review_candidate'),
 'preserve_open_or_unclassified',count(*) FILTER(WHERE category='preserve_open_or_unclassified'))
 INTO v FROM (SELECT private.finance_v2_billing_retention_class(o.id) category FROM private.finance_v2_orders o WHERE o.payment_mode='test') x;
 RETURN jsonb_build_object('version',1,'mode','test','billing_required',required,'disposal_enabled',false,'counts',v);
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_owner_billing_retention_summary() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_owner_billing_retention_summary() TO authenticated;
