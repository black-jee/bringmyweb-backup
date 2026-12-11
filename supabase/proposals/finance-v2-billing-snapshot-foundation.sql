-- Additive Test Mode billing snapshots. Existing orders are never backfilled.
CREATE TABLE private.finance_v2_billing_snapshots(
 order_id uuid PRIMARY KEY REFERENCES private.finance_v2_orders(id),
 billing_name text NOT NULL CHECK(char_length(billing_name) BETWEEN 1 AND 120 AND billing_name=btrim(billing_name) AND billing_name !~ '[[:cntrl:]]'),
 country_code text NOT NULL CHECK(country_code='IN'),
 state_code text NOT NULL CHECK(state_code IN ('01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','26','27','29','30','31','32','33','34','35','36','37','38')),
 verified_email text NOT NULL CHECK(char_length(verified_email) BETWEEN 3 AND 320 AND verified_email !~ '[[:cntrl:]]'),
 profile_revision bigint NOT NULL CHECK(profile_revision>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.finance_v2_billing_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.finance_v2_billing_snapshots FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.finance_v2_protect_billing_snapshot() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN RAISE EXCEPTION 'billing_snapshot_immutable' USING ERRCODE='55000';END $f$;
REVOKE ALL ON FUNCTION private.finance_v2_protect_billing_snapshot() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER finance_v2_billing_snapshot_immutable BEFORE UPDATE OR DELETE ON private.finance_v2_billing_snapshots FOR EACH ROW EXECUTE FUNCTION private.finance_v2_protect_billing_snapshot();
CREATE TABLE private.finance_v2_billing_snapshot_release(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),required boolean NOT NULL DEFAULT false);
INSERT INTO private.finance_v2_billing_snapshot_release(singleton,required) VALUES(true,false);
ALTER TABLE private.finance_v2_billing_snapshot_release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.finance_v2_billing_snapshot_release FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.finance_v2_enforce_billing_snapshot() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE must_snapshot boolean;
BEGIN
 SELECT required INTO STRICT must_snapshot FROM private.finance_v2_billing_snapshot_release WHERE singleton FOR SHARE;
 IF must_snapshot AND NOT EXISTS(SELECT 1 FROM private.finance_v2_billing_snapshots b WHERE b.order_id=NEW.id) THEN RAISE EXCEPTION 'billing_snapshot_required' USING ERRCODE='55000';END IF;
 RETURN NULL;
END $f$;
REVOKE ALL ON FUNCTION private.finance_v2_enforce_billing_snapshot() FROM PUBLIC,anon,authenticated,service_role;
CREATE CONSTRAINT TRIGGER finance_v2_billing_snapshot_required AFTER INSERT ON private.finance_v2_orders DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.finance_v2_enforce_billing_snapshot();
CREATE FUNCTION public.finance_v2_billing_checkout_capability() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_required boolean;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 SELECT required INTO STRICT v_required FROM private.finance_v2_billing_snapshot_release WHERE singleton;
 RETURN jsonb_build_object('mode','test','required',v_required);
END $f$;
CREATE FUNCTION public.finance_v2_reserve_order_with_billing_identity(p_draft uuid,p_plan uuid,p_revision integer,p_expected_amount_minor integer,p_expected_draft_revision bigint,p_request uuid,p_billing_revision bigint,p_policy text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); b private.customer_billing_profiles%rowtype; o private.finance_v2_orders%rowtype; s private.finance_v2_billing_snapshots%rowtype; v_email text; v_result jsonb; v_policy_ready boolean;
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
CREATE FUNCTION public.finance_v2_my_order_billing_identity(p_order uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); v_result jsonb;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'customer_identity_unavailable' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM private.finance_v2_orders WHERE id=p_order AND account_id=v_actor) THEN RAISE EXCEPTION 'billing_order_not_owned' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('billing_name',billing_name,'country_code',country_code,'state_code',state_code,'verified_email',verified_email,'profile_revision',profile_revision) INTO v_result FROM private.finance_v2_billing_snapshots WHERE order_id=p_order;
 RETURN v_result;
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_billing_checkout_capability(),public.finance_v2_reserve_order_with_billing_identity(uuid,uuid,integer,integer,bigint,uuid,bigint,text),public.finance_v2_my_order_billing_identity(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_billing_checkout_capability(),public.finance_v2_reserve_order_with_billing_identity(uuid,uuid,integer,integer,bigint,uuid,bigint,text),public.finance_v2_my_order_billing_identity(uuid) TO authenticated;
