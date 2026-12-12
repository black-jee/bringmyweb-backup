-- Additional exact trigger bodies and actual trigger attachments.
-- Applied after the earlier scoped write tests in the same disposable savepoint.
CREATE OR REPLACE FUNCTION private.commercial_test_guard_access_bound_terms()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.account_id and (b.project_id,b.package_id) is distinct from (new.project_id,new.package_id)) then raise exception 'access_account_already_bound';end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_access_bound_terms() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_checkout_release()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.commercial_terms_id is null then return new; end if;
 if tg_op='INSERT' or (old.status='pending' and new.status='requesting') then
   perform 1 from private.commercial_test_checkout_release where singleton and (enabled or (pilot_account_id=new.owner_user_id and pilot_until>clock_timestamp())) for share;
   if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_checkout_release() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_exception_release()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.commercial_terms_id is not null and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) and exists(select 1 from private.commercial_test_order_terms t where t.order_id=new.id and t.price_reason='exceptional') then
 perform 1 from private.commercial_test_exception_checkout_release where singleton and enabled for share;
 if not found then raise exception 'exception_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_exception_release() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_flex_release()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.plan_id='commercial_test_flex' and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) then
  perform 1 from private.commercial_test_flex_release where singleton and enabled for share;
  if not found then raise exception 'flex_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_flex_release() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_monthly_release()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.plan_id='commercial_test_monthly' and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) then
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_monthly_release() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_refund_lane()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform pg_advisory_xact_lock(hashtextextended('commercial-verified-refund-id:'||new.refund_id,0));
 if tg_table_name='commercial_test_verified_refunds' then
  if exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.refund_id=new.refund_id) then raise exception 'refund_identity_conflict';end if;
 else
  if exists(select 1 from private.commercial_test_verified_refunds f where f.refund_id=new.refund_id) then raise exception 'refund_identity_conflict';end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_refund_lane() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_protect_order_terms()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t private.commercial_test_order_terms%rowtype;
begin
 if tg_op='UPDATE' then
   if old.commercial_terms_id is distinct from new.commercial_terms_id then raise exception 'commercial_order_identity_immutable'; end if;
 end if;
 if new.commercial_terms_id is null then return new; end if;
 select * into strict t from private.commercial_test_order_terms where order_id=new.commercial_terms_id;
 if new.client_request_id is distinct from t.request_id
 or (new.owner_user_id is distinct from t.account_id and not (tg_op='UPDATE' and new.owner_user_id is null and new.status in ('paid','failed')))
 or (new.project_id is distinct from t.project_id and not (tg_op='UPDATE' and new.project_id is null and new.status in ('paid','failed'))) then
   raise exception 'commercial_order_identity_mismatch';
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_protect_order_terms() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_enforce_billing_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE must_snapshot boolean;
BEGIN
 SELECT required INTO STRICT must_snapshot FROM private.finance_v2_billing_snapshot_release WHERE singleton FOR SHARE;
 IF must_snapshot AND NOT EXISTS(SELECT 1 FROM private.finance_v2_billing_snapshots b WHERE b.order_id=NEW.id) THEN RAISE EXCEPTION 'billing_snapshot_required' USING ERRCODE='55000';END IF;
 RETURN NULL;
END $function$;
revoke all on function private.finance_v2_enforce_billing_snapshot() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_guard_order_refund_policy()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.payment_mode='test' then
  perform 1 from private.finance_v2_refund_release where singleton for share;
  if exists(select 1 from private.finance_v2_refund_release where singleton and policy_ready) and not exists(select 1 from private.finance_v2_refund_policy_acceptances a where a.account_id=new.account_id and a.request_key=new.request_id and (a.draft_id,a.plan_id,a.plan_revision,a.draft_revision,a.amount_minor)=(new.draft_id,new.plan_id,new.plan_revision,new.draft_revision,new.amount_minor)) then raise exception 'refund_policy_acceptance_required';end if;
 end if;
 return new;
end $function$;
revoke all on function private.finance_v2_guard_order_refund_policy() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_assert_upgrade_activation_complete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not exists(select 1 from private.commercial_test_upgrade_settlements s join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
 join public.site_billing_accounts b on b.project_id=s.project_id and b.owner_user_id=s.account_id
 where s.reservation_id=new.reservation_id and private.commercial_test_billing_matches_upgrade(b)
 and b.razorpay_order_id=s.provider_order_id and b.razorpay_payment_id=s.provider_payment_id and b.billing_status='active')
 then raise exception 'commercial_upgrade_activation_incomplete' using errcode='23514';end if;
 return null;
end $function$;
revoke all on function private.commercial_test_assert_upgrade_activation_complete() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_test_guard_access_bound_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_access_bound_terms();
CREATE CONSTRAINT TRIGGER commercial_upgrade_receipt_requires_billing AFTER INSERT ON private.commercial_test_upgrade_activations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_assert_upgrade_activation_complete();
CREATE CONSTRAINT TRIGGER commercial_upgrade_ledger_requires_activation AFTER INSERT ON private.commercial_test_upgrade_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_assert_upgrade_activation_complete();
CREATE TRIGGER commercial_upgrade_refund_lane BEFORE INSERT ON private.commercial_test_upgrade_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_refund_lane();
CREATE TRIGGER commercial_ordinary_refund_lane BEFORE INSERT ON private.commercial_test_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_refund_lane();
CREATE CONSTRAINT TRIGGER finance_v2_billing_snapshot_required AFTER INSERT ON private.finance_v2_orders DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.finance_v2_enforce_billing_snapshot();
CREATE TRIGGER finance_v2_guard_order_refund_policy BEFORE INSERT ON private.finance_v2_orders FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_order_refund_policy();
CREATE TRIGGER commercial_test_guard_checkout_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_checkout_release();
CREATE TRIGGER commercial_test_guard_exception_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_exception_release();
CREATE TRIGGER commercial_test_guard_flex_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_flex_release();
CREATE TRIGGER commercial_test_guard_monthly_release BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_monthly_release();
CREATE TRIGGER commercial_test_protect_order_terms BEFORE INSERT OR UPDATE ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_protect_order_terms();
-- Required snapshot and refund policy controls are local fixture switches.
insert into private.finance_v2_billing_snapshot_release(singleton,required) values(true,true);
insert into private.finance_v2_refund_release(singleton,policy_ready) values(true,true);
do $gates$ declare u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';v uuid:='30000000-0000-4000-8000-000000000001';pl uuid:='84000000-0000-4000-8000-000000000002';o uuid:='84000000-0000-4000-8000-000000000003';begin
 begin
 insert into private.finance_v2_orders(id,account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps,currency,payment_mode,status) values(o,u,p,v,1,'tpl_skillbridge_education_v1',pl,1,gen_random_uuid(),'Synthetic plan',90,90000,90000,'regular',0,'INR','test','reserved');
 raise exception 'Missing refund-policy acceptance allowed';
 exception when raise_exception then if sqlerrm<>'refund_policy_acceptance_required' then raise;end if;end;
 update private.finance_v2_refund_release set policy_ready=false;
 begin
 insert into private.finance_v2_orders(id,account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps,currency,payment_mode,status) values(o,u,p,v,1,'tpl_skillbridge_education_v1',pl,1,gen_random_uuid(),'Synthetic plan',90,90000,90000,'regular',0,'INR','test','reserved');
 set constraints private.finance_v2_billing_snapshot_required immediate;
 raise exception 'Missing billing snapshot allowed';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'billing_snapshot_required' then raise;end if;end;
 if exists(select 1 from private.finance_v2_orders where id=o) then raise exception 'Denied order persisted';end if;
end $gates$;
\echo SCOPED_FINANCIAL_WRITE_GUARDS_PREPARED

-- Exact installed legacy financial retention function, owner-only execute ACL.
CREATE OR REPLACE FUNCTION private.guard_test_financial_association_retention()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare previous jsonb:=to_jsonb(old); proposed jsonb:=to_jsonb(new); col text; changed boolean:=false;
begin
 foreach col in array tg_argv loop
   if proposed->col is distinct from previous->col then
     -- First successful base finalization assigns its version exactly once.
     -- A detached or already paid order can never use this exception.
     if tg_table_name='site_test_payment_orders' and col='finalized_version_id'
        and previous->col='null'::jsonb and proposed->col is distinct from 'null'::jsonb
        and old.status='created' and new.status='paid'
        and new.owner_user_id is not null and new.project_id is not null
        and (new.owner_user_id,new.project_id)=(old.owner_user_id,old.project_id)
        and exists(select 1 from public.site_versions v
          where v.id=(proposed->>col)::uuid and v.owner_user_id=new.owner_user_id and v.project_id=new.project_id)
     then continue;end if;
     if proposed->col is distinct from 'null'::jsonb then
       raise exception 'financial_association_immutable' using errcode='23514';
     end if;
     changed:=true;
   end if;
 end loop;
 if changed then
   if old.status not in ('paid','failed') or new.status is distinct from old.status then
     raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';end if;
   if previous-tg_argv is distinct from proposed-tg_argv then
     raise exception 'financial_facts_must_survive_detachment' using errcode='23514';end if;
 end if;
 return new;
end;$function$;
revoke all on function private.guard_test_financial_association_retention() from public,anon,authenticated,service_role;
CREATE TRIGGER site_test_order_retention_guard BEFORE UPDATE ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.guard_test_financial_association_retention('owner_user_id', 'project_id', 'finalized_version_id');
CREATE TRIGGER site_test_upgrade_retention_guard BEFORE UPDATE ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.guard_test_financial_association_retention('owner_user_id', 'project_id', 'published_version_id');
-- All rows below are synthetic. Test the actual trigger's specific rejection,
-- rather than treating an unrelated FK/check failure as a successful denial.
do $retention$
declare
 u uuid:='10000000-0000-4000-8000-000000000002';
 other uuid:='10000000-0000-4000-8000-000000000003';
 p uuid:='20000000-0000-4000-8000-000000000001';
 v uuid:='30000000-0000-4000-8000-000000000001';
 o uuid:='84000000-0000-4000-8000-000000000010';
 up uuid:='84000000-0000-4000-8000-000000000011';
begin
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt)
 values(o,p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-retention-base');
 insert into private.site_test_payment_upgrade_orders(id,project_id,owner_user_id,client_request_id,source_plan_id,source_amount_minor,source_period_start,source_period_end,source_razorpay_order_id,source_razorpay_payment_id,target_plan_id,target_amount_minor,target_duration_days,unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,package_id,package_version,schema_version,published_version_id,receipt)
 values(up,p,u,gen_random_uuid(),'publish_1_month',30000,now()-interval '1 day',now()+interval '29 days','order_fixture_retention','pay_fixture_retention','publish_3_months',70000,90,10000,60000,now(),now()+interval '5 minutes','tpl_skillbridge_education_v1','1.0.0',1,v,'fixture-retention-upgrade');
 begin
  update private.site_test_payment_orders set owner_user_id=other where id=o;
  raise exception 'Ordinary financial owner rebind accepted';
 exception when check_violation then if sqlerrm<>'financial_association_immutable' then raise;end if;end;
 begin
  update private.site_test_payment_upgrade_orders set owner_user_id=other where id=up;
  raise exception 'Upgrade financial owner rebind accepted';
 exception when check_violation then if sqlerrm<>'financial_association_immutable' then raise;end if;end;
 begin
  update private.site_test_payment_orders set owner_user_id=null where id=o;
  raise exception 'Unresolved ordinary order detached';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 begin
  update private.site_test_payment_upgrade_orders set published_version_id=null where id=up;
  raise exception 'Unresolved upgrade detached';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 update private.site_test_payment_orders set status='failed' where id=o;
 update private.site_test_payment_upgrade_orders set status='failed' where id=up;
 begin
  update private.site_test_payment_orders set owner_user_id=null,receipt='changed-receipt' where id=o;
  raise exception 'Ordinary detachment rewrote financial facts';
 exception when check_violation then if sqlerrm<>'financial_facts_must_survive_detachment' then raise;end if;end;
 begin
  update private.site_test_payment_upgrade_orders set owner_user_id=null,receipt='changed-receipt' where id=up;
  raise exception 'Upgrade detachment rewrote financial facts';
 exception when check_violation then if sqlerrm<>'financial_facts_must_survive_detachment' then raise;end if;end;
 update private.site_test_payment_orders set owner_user_id=null,project_id=null where id=o;
 update private.site_test_payment_upgrade_orders set owner_user_id=null,project_id=null,published_version_id=null where id=up;
 if not exists(select 1 from private.site_test_payment_orders where id=o and owner_user_id is null and project_id is null and status='failed' and amount_minor=30000 and receipt='fixture-retention-base') then raise exception 'Ordinary terminal evidence not retained';end if;
 if not exists(select 1 from private.site_test_payment_upgrade_orders where id=up and owner_user_id is null and project_id is null and published_version_id is null and status='failed' and amount_due_minor=60000 and receipt='fixture-retention-upgrade') then raise exception 'Upgrade terminal evidence not retained';end if;
end $retention$;
\echo LEGACY_FINANCIAL_RETENTION_GUARDS_PREPARED

-- Exact catalog collision, lifecycle and refunded-activation guard extension.
CREATE OR REPLACE FUNCTION private.commercial_test_guard_legacy_upgrade_collision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare check_order boolean; check_payment boolean;
begin
 if tg_op='INSERT' then
   check_order:=new.provider_order_id is not null;
   check_payment:=new.provider_payment_id is not null;
 else
   check_order:=new.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id;
   check_payment:=new.provider_payment_id is not null and new.provider_payment_id is distinct from old.provider_payment_id;
 end if;
 if not check_order and not check_payment then return new;end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_requires_read_committed' using errcode='40001';
 end if;
 if check_order then
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-order:'||new.provider_order_id,0));
   if exists(select 1 from private.commercial_test_upgrade_provider_orders o where o.provider_order_id=new.provider_order_id)
   then raise exception 'commercial_upgrade_provider_order_collision' using errcode='23514';end if;
 end if;
 if check_payment then
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-payment:'||new.provider_payment_id,0));
   if exists(select 1 from private.commercial_test_upgrade_captures c where c.provider_payment_id=new.provider_payment_id)
   then raise exception 'commercial_upgrade_provider_payment_collision' using errcode='23514';end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_legacy_upgrade_collision() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_order_lifecycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if old.commercial_terms_id is null then
   if tg_op='DELETE' then return old; end if;
   return new;
 end if;
 if tg_op='DELETE' then raise exception 'commercial_order_retained'; end if;
 if new.replaced_by is distinct from old.replaced_by then raise exception 'commercial_order_replacement_requires_reconciliation'; end if;
 if old.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id
 or old.provider_payment_id is not null and new.provider_payment_id is distinct from old.provider_payment_id
 or old.paid_at is not null and new.paid_at is distinct from old.paid_at then raise exception 'commercial_provider_identity_immutable'; end if;
 if new.status=old.status then return new; end if;
 if old.status='pending' and new.status='failed' then
   if old.provider_order_id is not null or new.provider_order_id is not null
      or old.provider_payment_id is not null or new.provider_payment_id is not null
      or old.provider_order_created_at is not null or new.provider_order_created_at is not null
      or old.checkout_verified_at is not null or new.checkout_verified_at is not null
      or old.paid_at is not null or new.paid_at is not null
      or exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=old.id)
   then raise exception 'commercial_order_requires_reconciliation'; end if;
   return new;
 end if;
 if (old.status='pending' and new.status='requesting')
 or (old.status='requesting' and new.status in ('provider_unknown','created'))
 or (old.status='provider_unknown' and new.status='created') then return new; end if;
 if old.status='created' and new.status='paid' and exists(
   select 1 from private.commercial_test_settlements s where s.order_id=new.id
    and s.provider_order_id=new.provider_order_id and s.provider_payment_id=new.provider_payment_id
    and s.paid_at=new.paid_at)
 and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=new.id
    and e.provider_payment_id=new.provider_payment_id and e.processing_status in ('received','processed')
    and e.verification_source in ('webhook','checkout_api','reconciliation_api'))
 then return new; end if;
 raise exception 'commercial_order_requires_reconciliation';
end $function$;
revoke all on function private.commercial_test_guard_order_lifecycle() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_refunded_upgrade_activation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=r.id) then raise exception 'commercial_upgrade_refund_review_required';end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_refunded_upgrade_activation() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_upgrade_provider_evidence()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed' using errcode='40001';end if;
 select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
 perform pg_advisory_xact_lock(hashtextextended(r.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||r.project_id::text,0));
 if new.amount_minor is distinct from r.amount_due_minor or new.currency is distinct from 'INR'
 then raise exception 'commercial_upgrade_provider_amount_mismatch' using errcode='23514';end if;
 if tg_table_name='commercial_test_upgrade_provider_orders' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-order:'||new.provider_order_id,0));
   if exists(select 1 from private.site_test_payment_orders o where o.provider_order_id=new.provider_order_id)
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.provider_order_id=new.provider_order_id)
   then raise exception 'commercial_upgrade_provider_order_collision' using errcode='23514';end if;
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-test-provider-payment:'||new.provider_payment_id,0));
   if exists(select 1 from private.site_test_payment_orders o where o.provider_payment_id=new.provider_payment_id)
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.provider_payment_id=new.provider_payment_id)
   then raise exception 'commercial_upgrade_provider_payment_collision' using errcode='23514';end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_upgrade_provider_evidence() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_upgrade_refunded_activation_guard BEFORE INSERT ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_refunded_upgrade_activation();
CREATE TRIGGER commercial_upgrade_capture_guard BEFORE INSERT ON private.commercial_test_upgrade_captures FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_provider_evidence();
CREATE TRIGGER commercial_upgrade_provider_order_guard BEFORE INSERT ON private.commercial_test_upgrade_provider_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_provider_evidence();
CREATE TRIGGER commercial_legacy_test_upgrade_collision_guard BEFORE INSERT OR UPDATE OF provider_order_id, provider_payment_id ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_legacy_upgrade_collision();
CREATE TRIGGER commercial_test_guard_order_lifecycle BEFORE DELETE OR UPDATE ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_order_lifecycle();
CREATE TRIGGER commercial_legacy_upgrade_collision_guard BEFORE INSERT OR UPDATE OF provider_order_id, provider_payment_id ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_legacy_upgrade_collision();
-- Synthetic evidence chain. No provider, hosted project or real payment.
do $upgrade_guards$
declare
 u uuid:='10000000-0000-4000-8000-000000000002';
 p uuid:='20000000-0000-4000-8000-000000000001';
 v uuid:='30000000-0000-4000-8000-000000000001';
 o uuid:='84000000-0000-4000-8000-000000000020';
 r uuid:='84000000-0000-4000-8000-000000000021';
 clearance uuid:='84000000-0000-4000-8000-000000000022';
 req uuid:=gen_random_uuid();
 pkg text:='tpl_skillbridge_education_v1';
begin
 insert into private.commercial_test_checkout_release(singleton,enabled) values(true,true);
 insert into private.commercial_price_revisions(package_id,days,revision,standard_minor,first_minor) values(pkg,365,1,120000,120000);
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at)
 values(o,gen_random_uuid(),gen_random_uuid(),req,u,p,v,pkg,1,'commercial_test_90d',90,90000,90000,'INR','test','standard',now());
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,commercial_terms_id)
 values(o,p,u,req,'commercial_test_90d',90000,90,'fixture-guard-source',o);
 set constraints private.commercial_test_order_terms_order_id_fkey immediate;
 begin
  update private.site_test_payment_orders set status='paid',provider_order_id='order_fixture_guard_fake',provider_payment_id='pay_fixture_guard_fake',verification_status='verified',paid_at=now() where id=o;
  raise exception 'Unproved commercial payment accepted';
 exception when raise_exception then if sqlerrm<>'commercial_order_requires_reconciliation' then raise;end if;end;
 update private.site_test_payment_orders set status='requesting' where id=o;
 update private.site_test_payment_orders set status='created',provider_order_id='order_fixture_guard_source' where id=o;
 begin
  update private.site_test_payment_orders set provider_order_id='order_fixture_guard_rewrite' where id=o;
  raise exception 'Commercial provider identity rewritten';
 exception when raise_exception then if sqlerrm<>'commercial_provider_identity_immutable' then raise;end if;end;
 begin
  delete from private.site_test_payment_orders where id=o;
  raise exception 'Commercial order deleted';
 exception when raise_exception then if sqlerrm<>'commercial_order_retained' then raise;end if;end;
 insert into private.commercial_test_upgrade_reservations(id,account_id,project_id,request_id,source_order_id,package_id,target_days,target_revision,target_amount_minor,credit_minor,amount_due_minor,review,created_at,expires_at)
 values(r,u,p,gen_random_uuid(),o,pkg,365,1,120000,30000,90000,'{}',now(),now()+interval '5 minutes');
 insert into private.commercial_test_upgrade_submission_intents(reservation_id) values(r);
 begin
  insert into private.commercial_test_upgrade_provider_orders(reservation_id,provider_order_id,amount_minor,currency) values(r,'order_fixture_guard_upgrade',89999,'INR');
  raise exception 'Wrong upgrade provider order amount accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_amount_mismatch' then raise;end if;end;
 begin
  insert into private.commercial_test_upgrade_provider_orders(reservation_id,provider_order_id,amount_minor,currency) values(r,'order_fixture_guard_source',90000,'INR');
  raise exception 'Upgrade provider order reused from ordinary lane';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_order_collision' then raise;end if;end;
 insert into private.commercial_test_upgrade_provider_orders(reservation_id,provider_order_id,amount_minor,currency) values(r,'order_fixture_guard_upgrade',90000,'INR');
 begin
  insert into private.commercial_test_upgrade_captures(reservation_id,provider_payment_id,amount_minor,currency,provider_captured_at) values(r,'pay_fixture_guard_upgrade',89999,'INR',now());
  raise exception 'Wrong upgrade capture amount accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_amount_mismatch' then raise;end if;end;
 insert into private.commercial_test_upgrade_captures(reservation_id,provider_payment_id,amount_minor,currency,provider_captured_at) values(r,'pay_fixture_guard_upgrade',90000,'INR',now());
 begin
  update private.site_test_payment_orders set provider_order_id='order_fixture_guard_upgrade' where id='84000000-0000-4000-8000-000000000010';
  raise exception 'Ordinary legacy order reused upgrade provider order';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_order_collision' then raise;end if;end;
 begin
  update private.site_test_payment_orders set provider_payment_id='pay_fixture_guard_upgrade' where id='84000000-0000-4000-8000-000000000010';
  raise exception 'Ordinary legacy order reused upgrade capture';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_payment_collision' then raise;end if;end;
 begin
  update private.site_test_payment_upgrade_orders set provider_order_id='order_fixture_guard_upgrade' where id='84000000-0000-4000-8000-000000000011';
  raise exception 'Legacy upgrade reused commercial upgrade provider order';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_order_collision' then raise;end if;end;
 begin
  update private.site_test_payment_upgrade_orders set provider_payment_id='pay_fixture_guard_upgrade' where id='84000000-0000-4000-8000-000000000011';
  raise exception 'Legacy upgrade reused commercial upgrade capture';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_provider_payment_collision' then raise;end if;end;
 insert into private.commercial_test_upgrade_clearances(id,reservation_id,verified_at,facts,evidence_digest) values(clearance,r,now(),'[]',repeat('a',64));
 insert into private.commercial_test_upgrade_verified_refunds(refund_id,reservation_id,provider_payment_id,amount_minor,currency,provider_created_at) values('rfnd_fixture_guard_upgrade',r,'pay_fixture_guard_upgrade',100,'INR',now());
 begin
  insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,clearance,now());
  raise exception 'Refunded upgrade activated';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_refund_review_required' then raise;end if;end;
 if not exists(select 1 from private.site_test_payment_orders where id=o and status='created' and provider_order_id='order_fixture_guard_source') then raise exception 'Original order evidence changed';end if;
 if not exists(select 1 from private.commercial_test_upgrade_captures where reservation_id=r and provider_payment_id='pay_fixture_guard_upgrade' and amount_minor=90000) then raise exception 'Expected upgrade capture absent';end if;
 if exists(select 1 from private.commercial_test_upgrade_activations where reservation_id=r) then raise exception 'Denied activation persisted';end if;
end $upgrade_guards$;
\echo COMMERCIAL_UPGRADE_COLLISION_AND_LIFECYCLE_GUARDS_PREPARED
