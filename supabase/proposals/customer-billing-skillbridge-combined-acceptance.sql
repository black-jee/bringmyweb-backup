BEGIN;
DO $t$
DECLARE pkg text:='tpl_skillbridge_education_v1'; d record; a uuid; own uuid; plan uuid; q jsonb; o jsonb; replay jsonb; req uuid:=gen_random_uuid(); n int:=0; b jsonb; rev bigint; before_orders bigint; before_captures bigint; before_snapshots bigint; before_policy bigint;
BEGIN
 SELECT count(*) INTO before_orders FROM private.finance_v2_orders;
 SELECT count(*) INTO before_captures FROM private.finance_v2_captures;
 SELECT count(*) INTO before_snapshots FROM private.finance_v2_billing_snapshots;
 SELECT count(*) INTO before_policy FROM private.finance_v2_refund_policy_acceptances;
 SELECT id INTO STRICT own FROM public.profiles WHERE platform_role='owner';
 IF EXISTS(SELECT 1 FROM private.finance_v2_billing_snapshot_release WHERE required) OR private.finance_v2_refund_release_ready() THEN RAISE EXCEPTION 'unexpected_release_state';END IF;
 FOR d IN SELECT sd.id,sd.owner_user_id,sd.project_id,sd.revision FROM public.site_drafts sd JOIN public.site_projects p ON p.id=sd.project_id AND p.owner_user_id=sd.owner_user_id JOIN auth.users u ON u.id=sd.owner_user_id JOIN public.site_package_releases pr ON (pr.package_id,pr.package_version,pr.schema_version)=(sd.package_id,sd.package_version,sd.schema_version) WHERE sd.package_id=pkg AND pr.is_active AND p.status='draft' AND u.email_confirmed_at IS NOT NULL AND (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) AND private.test_checkout_state(p.id,u.id,clock_timestamp())='new' AND private.site_legal_public_access_allowed(p.id) AND private.site_legal_action_allowed(u.id,p.id,sd.id,sd.revision) ORDER BY sd.id LOOP
  BEGIN
   PERFORM private.commercial_test_assert_new_intent(d.owner_user_id,d.project_id,NULL);
   PERFORM private.finance_v2_assert_paid_intent(d.owner_user_id,d.project_id,NULL);
   IF NOT private.finance_v2_account_payment_review(d.owner_user_id) AND NOT private.finance_v2_other_checkout_blocks(d.owner_user_id,d.project_id) AND NOT EXISTS(SELECT 1 FROM private.finance_v2_orders WHERE project_id=d.project_id AND status='reserved') THEN a:=d.owner_user_id;EXIT;END IF;
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;END;
 END LOOP;
 IF a IS NULL THEN RAISE EXCEPTION 'no_eligible_fixture %',pkg;END IF;
 PERFORM set_config('request.jwt.claim.sub',own::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(NULL,0,pkg,'Combined billing rehearsal',45,30000,25000,1500,true,'Rollback test only')->>'id')::uuid;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 q:=public.finance_v2_review_plan(d.id,plan,1);
 IF q->>'payment_enabled'<>'true' THEN RAISE EXCEPTION 'checkout_not_available %',pkg;END IF;
 UPDATE private.finance_v2_billing_snapshot_release SET required=true WHERE singleton;
 UPDATE private.finance_v2_refund_release SET policy_ready=true WHERE singleton;
 rev:=coalesce((SELECT revision FROM private.customer_billing_profiles WHERE account_id=a),0);
 b:=public.save_my_customer_billing_profile('Synthetic combined billing','IN','23',rev);
 rev:=(b->>'revision')::bigint;
 BEGIN
  PERFORM public.finance_v2_reserve_order_with_billing_identity(d.id,plan,1,(q->>'amount_minor')::int,d.revision,req,rev,NULL);
  RAISE EXCEPTION 'missing_policy_accepted';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'refund_policy_acceptance_required' THEN RAISE;END IF;END;n:=n+1;
 BEGIN
  PERFORM public.finance_v2_reserve_order_with_refund_policy(d.id,plan,1,(q->>'amount_minor')::int,d.revision,req,'refund-v2-72h-owner-exception');
  SET CONSTRAINTS private.finance_v2_billing_snapshot_required IMMEDIATE;
  RAISE EXCEPTION 'policy_only_bypassed_billing';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'billing_snapshot_required' THEN RAISE;END IF;END;n:=n+1;
 IF EXISTS(SELECT 1 FROM private.finance_v2_orders WHERE account_id=a AND request_id=req) OR EXISTS(SELECT 1 FROM private.finance_v2_refund_policy_acceptances WHERE account_id=a AND request_key=req) THEN RAISE EXCEPTION 'failed_reservation_left_partial_records';END IF;n:=n+1;
 o:=public.finance_v2_reserve_order_with_billing_identity(d.id,plan,1,(q->>'amount_minor')::int,d.revision,req,rev,'refund-v2-72h-owner-exception');
 SET CONSTRAINTS private.finance_v2_billing_snapshot_required IMMEDIATE;
 SET CONSTRAINTS private.finance_v2_billing_snapshot_required DEFERRED;
 b:=public.finance_v2_my_order_billing_identity((o->>'id')::uuid);
 IF b->>'billing_name'<>'Synthetic combined billing' OR b->>'state_code'<>'23' OR NOT EXISTS(SELECT 1 FROM private.finance_v2_orders x WHERE x.id=(o->>'id')::uuid AND x.package_id=pkg AND x.amount_minor=(q->>'amount_minor')::int) OR NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_policy_acceptances WHERE account_id=a AND request_key=req AND policy_version='refund-v2-72h-owner-exception') THEN RAISE EXCEPTION 'atomic_combined_reservation_failed';END IF;n:=n+1;
 UPDATE private.finance_v2_billing_snapshot_release SET required=false WHERE singleton;
 UPDATE private.finance_v2_refund_release SET policy_ready=false WHERE singleton;
 replay:=public.finance_v2_reserve_order_with_billing_identity(d.id,plan,1,(q->>'amount_minor')::int,d.revision,req,rev,'refund-v2-72h-owner-exception');
 IF replay IS DISTINCT FROM o THEN RAISE EXCEPTION 'closed_gate_replay_failed';END IF;n:=n+1;
 PERFORM public.finance_v2_cancel_unstarted((o->>'id')::uuid);
 IF private.finance_v2_billing_retention_class((o->>'id')::uuid)<>'unstarted_cancelled_review_candidate' THEN RAISE EXCEPTION 'cancelled_retention_invalid';END IF;n:=n+1;
 IF n<>6 OR (SELECT count(*) FROM private.finance_v2_orders)<>before_orders+1 OR (SELECT count(*) FROM private.finance_v2_billing_snapshots)<>before_snapshots+1 OR (SELECT count(*) FROM private.finance_v2_refund_policy_acceptances)<>before_policy+1 OR (SELECT count(*) FROM private.finance_v2_captures)<>before_captures OR private.finance_v2_refund_release_ready() THEN RAISE EXCEPTION 'combined_acceptance_failed';END IF;
END $t$;
ROLLBACK;
SELECT '6_combined_checks_passed_tpl_skillbridge_education_v1' result;