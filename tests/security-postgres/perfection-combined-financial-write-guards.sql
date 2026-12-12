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

-- Quote/cutover guards, synthetic local rows only.
savepoint quote_cutover_guard_replay;
create table private."commercial_test_quotes" (
"id" uuid default gen_random_uuid() not null,
"account_id" uuid not null,
"project_id" uuid not null,
"draft_id" uuid not null,
"package_id" text not null,
"days" integer not null,
"revision" integer not null,
"due_minor" integer not null,
"renewal_minor" integer not null,
"price_reason" text not null,
"offer_id" uuid,
"created_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null,
"flex_daily_minor" integer,
"flex_revision" integer generated always as (
CASE
    WHEN (flex_daily_minor IS NOT NULL) THEN revision
    ELSE NULL::integer
END) stored,
"exception_discount_bps" integer,
"regular_days" integer generated always as (
CASE
    WHEN ((flex_daily_minor IS NULL) AND (price_reason <> 'monthly'::text)) THEN days
    ELSE NULL::integer
END) stored,
"regular_revision" integer generated always as (
CASE
    WHEN ((flex_daily_minor IS NULL) AND (price_reason <> 'monthly'::text)) THEN revision
    ELSE NULL::integer
END) stored,
"monthly_revision" integer generated always as (
CASE
    WHEN (price_reason = 'monthly'::text) THEN revision
    ELSE NULL::integer
END) stored
);
create table private."commercial_test_reservations" (
"id" uuid default gen_random_uuid() not null,
"account_id" uuid not null,
"quote_id" uuid not null,
"request_id" uuid not null,
"status" text not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"expires_at" timestamp with time zone not null
);
create table private."finance_v2_checkout_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null,
"pilot_account_id" uuid,
"pilot_until" timestamp with time zone,
"provider_ready" boolean default false not null,
"fulfillment_ready" boolean default false not null,
"cutover_ready" boolean default false not null,
"legacy_new_orders_retired" boolean default false not null,
"legacy_renewal_ready" boolean default false not null,
"global_customer_checkout" boolean default false not null,
"owner_switch_revision" integer default 0 not null
);
alter table private."commercial_test_quotes" add constraint "commercial_quote_exact_kind" CHECK ((price_reason = ANY (ARRAY['personal'::text, 'introductory'::text, 'standard'::text])) AND flex_daily_minor IS NULL AND exception_discount_bps IS NULL AND (days = ANY (ARRAY[90, 365])) AND due_minor >= 50000 OR price_reason = 'flex'::text AND exception_discount_bps IS NULL AND flex_daily_minor IS NOT NULL AND flex_daily_minor >= 1000 AND flex_daily_minor <= 10000 AND days >= 1 AND days <= 30 AND due_minor = (days * flex_daily_minor) AND renewal_minor = due_minor AND offer_id IS NULL OR price_reason = 'exceptional'::text AND flex_daily_minor IS NULL AND (days = ANY (ARRAY[90, 365])) AND exception_discount_bps IS NOT NULL AND exception_discount_bps >= 1 AND exception_discount_bps <= 9000 AND renewal_minor >= 50000 AND renewal_minor <= 10000000 AND due_minor::numeric = ceil(renewal_minor::numeric * (10000 - exception_discount_bps)::numeric / 10000::numeric) OR price_reason = 'monthly'::text AND days = 30 AND flex_daily_minor IS NULL AND exception_discount_bps IS NULL AND offer_id IS NULL AND due_minor = renewal_minor AND due_minor >= 1000 AND due_minor <= 10000000);
alter table private."commercial_test_quotes" add constraint "commercial_quote_offer_identity" CHECK ((price_reason = ANY (ARRAY['personal'::text, 'exceptional'::text])) = (offer_id IS NOT NULL));
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_check" CHECK (renewal_minor >= due_minor);
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_check1" CHECK (expires_at > created_at);
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_pkey" PRIMARY KEY (id);
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_account_id_request_id_key" UNIQUE (account_id, request_id);
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_pkey" PRIMARY KEY (id);
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_status_check" CHECK (status = ANY (ARRAY['reserved'::text, 'cancelled'::text, 'expired'::text, 'submitted'::text]));
alter table private."finance_v2_checkout_release" add constraint "finance_v2_checkout_audience_check" CHECK (NOT enabled OR pilot_account_id IS NOT NULL OR global_customer_checkout);
alter table private."finance_v2_checkout_release" add constraint "finance_v2_checkout_release_check" CHECK ((pilot_account_id IS NULL) = (pilot_until IS NULL));
alter table private."finance_v2_checkout_release" add constraint "finance_v2_checkout_release_owner_switch_revision_check" CHECK (owner_switch_revision >= 0);
alter table private."finance_v2_checkout_release" add constraint "finance_v2_checkout_release_pkey" PRIMARY KEY (singleton);
alter table private."finance_v2_checkout_release" add constraint "finance_v2_checkout_release_singleton_check" CHECK (singleton);
alter table private."finance_v2_checkout_release" add constraint "finance_v2_global_cutover_check" CHECK (NOT global_customer_checkout OR pilot_account_id IS NULL AND pilot_until IS NULL AND legacy_new_orders_retired AND provider_ready AND fulfillment_ready AND cutover_ready);
alter table private."commercial_test_quotes" add constraint "commercial_quote_flex_catalog_fk" FOREIGN KEY (package_id, flex_revision, flex_daily_minor) REFERENCES private.commercial_test_flex_prices(package_id, revision, daily_minor);
alter table private."commercial_test_quotes" add constraint "commercial_quote_monthly_catalog_fk" FOREIGN KEY (package_id, monthly_revision, due_minor) REFERENCES private.commercial_test_monthly_catalogue(package_id, revision, amount_minor);
alter table private."commercial_test_quotes" add constraint "commercial_quote_regular_catalog_fk" FOREIGN KEY (package_id, regular_days, regular_revision) REFERENCES private.commercial_price_revisions(package_id, days, revision);
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_account_id_fkey" FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_account_id_fkey" FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_quote_id_fkey" FOREIGN KEY (quote_id) REFERENCES private.commercial_test_quotes(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX commercial_test_one_reservation ON private.commercial_test_reservations USING btree (account_id) WHERE (status = 'reserved'::text);
CREATE OR REPLACE FUNCTION private.commercial_test_guard_exception_terms()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.price_reason<>'exceptional' then return new;end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
 where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
 and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason,q.offer_id,q.exception_discount_bps)
 is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason,new.offer_id,new.exception_discount_bps))
 then raise exception 'exception_frozen_quote_mismatch';end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_exception_terms() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_flex_terms()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.price_reason<>'flex' then return new; end if;
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.account_id and (b.project_id,b.package_id) is distinct from (new.project_id,new.package_id)) then raise exception 'access_account_already_bound';end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
  where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
  and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason,q.flex_daily_minor)
   is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason,new.flex_daily_minor))
 then raise exception 'flex_frozen_quote_mismatch';end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_flex_terms() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_monthly_terms()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.price_reason<>'monthly' then return new;end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
 where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
 and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason)
 is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason)) then raise exception 'monthly_frozen_quote_mismatch';end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_monthly_terms() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_guard_legacy_initiation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid; mode text:=tg_argv[0]; r private.commercial_test_upgrade_reservations%rowtype; block_old boolean;
begin
 if mode='order' then
  actor:=new.owner_user_id;
  if tg_op='UPDATE' then
   -- Recovery can attach existing references, reconcile, fail or finalize.
   -- Only an unstarted base-order transition to provider submission is new.
   if old.status is distinct from 'pending' or new.status is distinct from 'requesting' then return new;end if;
  end if;
 elsif mode='reservation' or mode='access' then actor:=new.account_id;
 elsif mode='upgrade_submission' then
  select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
  actor:=r.account_id;
 elsif mode='trial' then actor:=new.owner_user_id;
 else raise exception 'finance_v2_invalid_legacy_guard';end if;
 if actor is null then raise exception 'finance_v2_legacy_identity_required' using errcode='23514';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'finance_v2_requires_read_committed' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Serialize with changing the release flags; the account lock is shared with V2 reservation.
 select legacy_new_orders_retired or global_customer_checkout or (cutover_ready and pilot_account_id=actor) into strict block_old from private.finance_v2_checkout_release where singleton for share;
 if exists(select 1 from private.finance_v2_orders o where o.account_id=actor and o.status in ('reserved','fulfilled')) then
  raise exception 'finance_v2_legacy_initiation_blocked' using errcode='55000';
 end if;
 -- Trial and complimentary access are separately reviewed entitlements.
 -- Do not disable them globally merely because old paid checkout is retired.
 if mode not in ('trial','access') and coalesce(block_old,false) then
  raise exception 'finance_v2_legacy_checkout_retired' using errcode='55000';
 end if;
 return new;
end $function$;
revoke all on function private.finance_v2_guard_legacy_initiation() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_test_guard_exception_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_exception_terms();
CREATE TRIGGER commercial_test_guard_flex_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_flex_terms();
CREATE TRIGGER commercial_test_guard_monthly_terms BEFORE INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_monthly_terms();
do $quotes$ declare u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';v uuid:='30000000-0000-4000-8000-000000000001';pkg text:='tpl_skillbridge_education_v1';o uuid:='86000000-0000-4000-8000-000000000001';q uuid:='86000000-0000-4000-8000-000000000002';r uuid:='86000000-0000-4000-8000-000000000003';req uuid:=gen_random_uuid();begin
 begin
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at)
 values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),u,p,v,pkg,1,'commercial_test_monthly',30,50000,50000,'INR','test','monthly',now());
 raise exception 'Missing monthly quote accepted';
 exception when raise_exception then if sqlerrm<>'monthly_frozen_quote_mismatch' then raise;end if;end;
 begin
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,flex_daily_minor,frozen_at)
 values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),u,p,v,pkg,1,'commercial_test_flex',10,30000,30000,'INR','test','flex',3000,now());
 raise exception 'Missing Flex quote accepted';
 exception when raise_exception then if sqlerrm<>'flex_frozen_quote_mismatch' then raise;end if;end;
 begin
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,exception_discount_bps,frozen_at)
 values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),u,p,v,pkg,1,'commercial_test_90d',90,81000,90000,'INR','test','exceptional',gen_random_uuid(),1000,now());
 raise exception 'Missing exceptional quote accepted';
 exception when raise_exception then if sqlerrm<>'exception_frozen_quote_mismatch' then raise;end if;end;
 insert into private.commercial_test_monthly_catalogue(package_id,revision,amount_minor) values(pkg,1,50000);
 insert into private.commercial_test_quotes(id,account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,created_at,expires_at)
 values(q,u,p,v,pkg,30,1,50000,50000,'monthly',now(),now()+interval '5 minutes');
 insert into private.commercial_test_reservations(id,account_id,quote_id,request_id,status,expires_at) values(r,u,q,req,'reserved',now()+interval '5 minutes');
 begin
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at)
 values(o,r,q,gen_random_uuid(),u,p,v,pkg,1,'commercial_test_monthly',30,50000,50000,'INR','test','monthly',now());
 raise exception 'Wrong frozen request identity accepted';
 exception when raise_exception then if sqlerrm<>'monthly_frozen_quote_mismatch' then raise;end if;end;
 insert into private.commercial_test_monthly_release(singleton,enabled) values(true,true);
 set constraints private.commercial_test_order_terms_order_id_fkey deferred;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at)
 values(o,r,q,req,u,p,v,pkg,1,'commercial_test_monthly',30,50000,50000,'INR','test','monthly',now());
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,commercial_terms_id)
 values(o,p,u,req,'commercial_test_monthly',50000,30,'fixture-monthly-quote',o);
 set constraints private.commercial_test_order_terms_order_id_fkey immediate;
 if not exists(select 1 from private.site_test_payment_orders where id=o and amount_minor=50000 and commercial_terms_id=o) then raise exception 'Matching monthly quote did not create synthetic order';end if;
end $quotes$;
-- Actual personal offer hold and terminal release, in the quote fixture savepoint.
create table private."commercial_test_exception_offers" (
"id" uuid default gen_random_uuid() not null,
"customer_id" uuid not null,
"package_id" text not null,
"days" integer not null,
"revision" integer not null,
"standard_minor" integer not null,
"discount_bps" integer not null,
"final_minor" integer not null,
"reason" text not null,
"created_by" uuid not null,
"created_at" timestamp with time zone not null,
"expires_at" timestamp with time zone
);
create table private."commercial_test_exception_revocations" (
"kind" text not null,
"exception_id" uuid not null,
"revoked_by" uuid not null,
"revoked_at" timestamp with time zone not null,
"reason" text not null
);
create table private."commercial_test_private_offers" (
"id" uuid default gen_random_uuid() not null,
"customer_id" uuid not null,
"package_id" text not null,
"days" integer not null,
"revision" integer not null,
"final_minor" integer not null,
"expires_at" timestamp with time zone not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"created_by" uuid not null,
"revoked_at" timestamp with time zone
);
create table private."commercial_test_offer_holds" (
"order_id" uuid not null,
"offer_id" uuid not null,
"state" text not null,
"held_at" timestamp with time zone not null,
"resolved_at" timestamp with time zone
);
CREATE OR REPLACE FUNCTION private.commercial_test_exception_price(p_standard integer, p_discount_bps integer)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
 if p_standard is null or p_standard<50000 or p_standard>10000000
 or p_discount_bps is null or p_discount_bps<1 or p_discount_bps>9000 then
   raise exception 'exception_discount_out_of_range' using errcode='22023';
 end if;
 -- Round final amount UP to a whole paise: never exceed the requested discount.
 return ceil(p_standard::numeric*(10000-p_discount_bps)/10000)::integer;
end $function$;
revoke all on function private.commercial_test_exception_price(p_standard integer, p_discount_bps integer) from public,anon,authenticated,service_role;
do $exception_price_dependency$ begin
 if private.commercial_test_exception_price(50001,1) is distinct from 49996 or private.commercial_test_exception_price(50000,9000) is distinct from 5000 then raise exception 'Exact exception price rounding mismatch';end if;
 begin perform private.commercial_test_exception_price(49999,1);raise exception 'Below minimum standard accepted';exception when invalid_parameter_value then if sqlerrm<>'exception_discount_out_of_range' then raise;end if;end;
 begin perform private.commercial_test_exception_price(50000,9001);raise exception 'Above maximum discount accepted';exception when invalid_parameter_value then if sqlerrm<>'exception_discount_out_of_range' then raise;end if;end;
 if not exists(select 1 from pg_proc p where p.oid='private.commercial_test_exception_price(integer,integer)'::regprocedure and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}') then raise exception 'Exception price helper ACL mismatch';end if;
 if has_function_privilege('anon','private.commercial_test_exception_price(integer,integer)','EXECUTE') or has_function_privilege('authenticated','private.commercial_test_exception_price(integer,integer)','EXECUTE') or has_function_privilege('service_role','private.commercial_test_exception_price(integer,integer)','EXECUTE') then raise exception 'Exception price helper role privilege';end if;
end $exception_price_dependency$;
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_check" CHECK (final_minor >= 5000 AND final_minor < standard_minor);
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_check1" CHECK (expires_at IS NULL OR isfinite(expires_at) AND expires_at > created_at);
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_check2" CHECK (final_minor = private.commercial_test_exception_price(standard_minor, discount_bps));
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_days_check" CHECK (days = ANY (ARRAY[90, 365]));
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_discount_bps_check" CHECK (discount_bps >= 1 AND discount_bps <= 9000);
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_pkey" PRIMARY KEY (id);
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_reason_check" CHECK (length(btrim(reason)) >= 8 AND length(btrim(reason)) <= 500);
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_revision_check" CHECK (revision > 0);
alter table private."commercial_test_exception_offers" add constraint "commercial_test_exception_offers_standard_minor_check" CHECK (standard_minor >= 50000 AND standard_minor <= 10000000);
alter table private."commercial_test_exception_revocations" add constraint "commercial_test_exception_revocations_kind_check" CHECK (kind = ANY (ARRAY['offer'::text, 'rate'::text]));
alter table private."commercial_test_exception_revocations" add constraint "commercial_test_exception_revocations_pkey" PRIMARY KEY (kind, exception_id);
alter table private."commercial_test_exception_revocations" add constraint "commercial_test_exception_revocations_reason_check" CHECK (length(btrim(reason)) >= 8 AND length(btrim(reason)) <= 500);
alter table private."commercial_test_offer_holds" add constraint "commercial_test_offer_holds_check" CHECK ((state = 'held'::text) = (resolved_at IS NULL));
alter table private."commercial_test_offer_holds" add constraint "commercial_test_offer_holds_check1" CHECK (resolved_at IS NULL OR resolved_at >= held_at);
alter table private."commercial_test_offer_holds" add constraint "commercial_test_offer_holds_pkey" PRIMARY KEY (order_id);
alter table private."commercial_test_offer_holds" add constraint "commercial_test_offer_holds_state_check" CHECK (state = ANY (ARRAY['held'::text, 'released'::text, 'redeemed'::text]));
alter table private."commercial_test_private_offers" add constraint "commercial_test_private_offers_check" CHECK (expires_at > created_at);
alter table private."commercial_test_private_offers" add constraint "commercial_test_private_offers_final_minor_check" CHECK (final_minor >= 50000 AND final_minor <= 10000000);
alter table private."commercial_test_private_offers" add constraint "commercial_test_private_offers_pkey" PRIMARY KEY (id);
alter table private."commercial_test_offer_holds" add constraint "commercial_test_offer_holds_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.commercial_test_order_terms(order_id);
alter table private."commercial_test_private_offers" add constraint "commercial_test_private_offers_customer_id_fkey" FOREIGN KEY (customer_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."commercial_test_private_offers" add constraint "commercial_test_private_offers_package_id_days_revision_fkey" FOREIGN KEY (package_id, days, revision) REFERENCES private.commercial_price_revisions(package_id, days, revision);
CREATE UNIQUE INDEX commercial_test_one_active_offer_hold ON private.commercial_test_offer_holds USING btree (offer_id) WHERE (state = ANY (ARRAY['held'::text, 'redeemed'::text]));
CREATE OR REPLACE FUNCTION private.commercial_test_hold_offer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.offer_id is null then return new; end if;
 if new.price_reason='exceptional' then
 perform 1 from private.commercial_test_exception_offers e where e.id=new.offer_id and e.customer_id=new.account_id and e.package_id=new.package_id and e.days=new.duration_days and e.revision=new.revision and e.standard_minor=new.renewal_minor and e.final_minor=new.amount_minor and e.discount_bps=new.exception_discount_bps and e.created_at<=new.frozen_at and (e.expires_at is null or e.expires_at>new.frozen_at) and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id);
 else
 perform 1 from private.commercial_test_private_offers f where f.id=new.offer_id
 and f.customer_id=new.account_id and f.package_id=new.package_id and f.days=new.duration_days
 and f.revision=new.revision and f.final_minor=new.amount_minor and f.revoked_at is null
 and f.created_at<=new.frozen_at and f.expires_at>new.frozen_at for share;
 end if;
 if not found then raise exception 'commercial_offer_changed'; end if;
 insert into private.commercial_test_offer_holds(order_id,offer_id,state,held_at)
 values(new.order_id,new.offer_id,'held',new.frozen_at);
 return new;
end $function$;
revoke all on function private.commercial_test_hold_offer() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_resolve_offer_hold()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t private.commercial_test_order_terms%rowtype;
begin
 if new.commercial_terms_id is null or old.status=new.status then return new; end if;
 select * into strict t from private.commercial_test_order_terms ct where ct.order_id=new.id;
 if new.status in ('failed','paid') and t.offer_id is not null then
   update private.commercial_test_offer_holds h set state=case new.status when 'paid' then 'redeemed' else 'released' end,
     resolved_at=clock_timestamp() where h.order_id=new.id and h.offer_id=t.offer_id and h.state='held';
   if not found then raise exception 'commercial_offer_hold_missing'; end if;
 end if;
 if new.status='failed' then
   update private.commercial_test_reservations r set status='cancelled'
      where r.id=t.reservation_id and r.account_id=t.account_id and r.status='submitted';
   if not found then raise exception 'commercial_submitted_reservation_missing'; end if;
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_resolve_offer_hold() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_test_hold_offer AFTER INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_hold_offer();
CREATE TRIGGER commercial_test_resolve_offer_hold AFTER UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_resolve_offer_hold();
do $offer_hold$ declare u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';v uuid:='30000000-0000-4000-8000-000000000001';pkg text:='tpl_skillbridge_education_v1';o uuid:='86000000-0000-4000-8000-000000000010';q uuid:='86000000-0000-4000-8000-000000000011';r uuid:='86000000-0000-4000-8000-000000000012';offer uuid:='86000000-0000-4000-8000-000000000013';req uuid:=gen_random_uuid();begin
 insert into private.commercial_price_revisions(package_id,days,revision,standard_minor,first_minor) values(pkg,90,1,90000,80000);
 insert into private.commercial_test_private_offers(id,customer_id,package_id,days,revision,final_minor,expires_at,created_at,created_by) values(offer,u,pkg,90,1,70000,now()+interval '1 day',now(),u);
 insert into private.commercial_test_quotes(id,account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at)
 values(q,u,p,v,pkg,90,1,70000,90000,'personal',offer,now(),now()+interval '5 minutes');
 insert into private.commercial_test_reservations(id,account_id,quote_id,request_id,status,expires_at) values(r,u,q,req,'submitted',now()+interval '5 minutes');
 set constraints private.commercial_test_order_terms_order_id_fkey deferred;
 begin
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at)
 values(o,r,q,req,u,p,v,pkg,1,'commercial_test_90d',90,70000,90000,'INR','test','personal',gen_random_uuid(),now());
 raise exception 'Unknown offer accepted';exception when raise_exception then if sqlerrm<>'commercial_offer_changed' then raise;end if;end;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at)
 values(o,r,q,req,u,p,v,pkg,1,'commercial_test_90d',90,70000,90000,'INR','test','personal',offer,now());
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,commercial_terms_id)
 values(o,p,u,req,'commercial_test_90d',70000,90,'fixture-personal-offer',o);
 set constraints private.commercial_test_order_terms_order_id_fkey immediate;
 if not exists(select 1 from private.commercial_test_offer_holds where order_id=o and offer_id=offer and state='held' and resolved_at is null) then raise exception 'Matching offer not held';end if;
 update private.site_test_payment_orders set status='failed' where id=o;
 if not exists(select 1 from private.commercial_test_offer_holds where order_id=o and offer_id=offer and state='released' and resolved_at is not null) then raise exception 'Failed order did not release held offer';end if;
 if not exists(select 1 from private.commercial_test_reservations where id=r and status='cancelled') then raise exception 'Failed order did not cancel reservation';end if;
end $offer_hold$;
\echo PERSONAL_OFFER_HOLD_RELEASE_REPLAY_PASSED

insert into private.finance_v2_checkout_release(singleton) values(true);
CREATE TRIGGER aaa_finance_v2_legacy_order_guard BEFORE INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation('order');
CREATE TRIGGER aaa_finance_v2_legacy_upgrade_guard BEFORE INSERT ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation('order');
do $cutover$ declare u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';begin
 begin insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-v2-cutover-denied');raise exception 'Legacy checkout admitted after V2 order';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'finance_v2_legacy_initiation_blocked' then raise;end if;end;
end $cutover$;
-- Observed private financial table ACL and RLS parity for three hosted application roles.
do $acl$ declare t text;r text;priv text;begin
 foreach t in array array['commercial_test_flex_prices','commercial_test_monthly_catalogue','commercial_test_upgrade_clearances','commercial_test_upgrade_submission_intents','commercial_price_revisions','finance_v2_plan_revisions','commercial_test_upgrade_reservations','finance_v2_plans','commercial_test_checkout_release','commercial_test_exception_checkout_release','commercial_test_flex_release','commercial_test_monthly_release','finance_v2_billing_snapshot_release','finance_v2_billing_snapshots','finance_v2_refund_release','finance_v2_refund_policy_acceptances','commercial_test_settlements','commercial_test_refund_entitlement_release','site_test_payment_orders','commercial_test_upgrade_settlements','commercial_test_upgrade_activations','finance_v2_orders','finance_v2_refunds','finance_v2_settlements','site_test_payment_webhook_events','site_test_payment_upgrade_orders','site_test_payment_upgrade_webhook_events','commercial_test_order_terms','commercial_test_upgrade_credit_consumptions','finance_v2_captures','finance_v2_provider_orders','commercial_test_upgrade_captures','commercial_test_upgrade_provider_orders','finance_v2_refund_access_adjustments','commercial_test_verified_refunds','commercial_test_upgrade_verified_refunds','commercial_test_dispute_events','commercial_test_quotes','commercial_test_reservations','finance_v2_checkout_release'] loop
 execute format('alter table private.%I enable row level security',t);
 execute format('revoke all on table private.%I from public,anon,authenticated,service_role',t);
 if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname=t and c.relrowsecurity and not c.relforcerowsecurity and pg_get_userbyid(c.relowner)='postgres' and c.relacl::text='{postgres=arwdDxtm/postgres}') then raise exception 'Exact owner ACL/RLS parity missing %',t;end if;
 if exists(select 1 from pg_attribute where attrelid=format('private.%I',t)::regclass and attnum>0 and not attisdropped and attacl is not null) then raise exception 'Unexpected column ACL %',t;end if;
 if exists(select 1 from pg_policies where schemaname='private' and tablename=t) then raise exception 'Unexpected policy %',t;end if;
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_any_column_privilege(r,format('private.%I',t),'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'Unexpected direct column privilege % %',r,t;end if;
 foreach priv in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'] loop
 if has_table_privilege(r,format('private.%I',t),priv) then raise exception 'Unexpected direct privilege % % %',r,t,priv;end if;
 end loop;end loop;
 end loop;
end $acl$;
set local role authenticated;
do $$begin begin perform 1 from private.finance_v2_orders;raise exception 'Private financial read allowed';exception when insufficient_privilege then null;end;end$$;
reset role;
set local role anon;
do $$begin begin perform 1 from private.commercial_test_order_terms;raise exception 'Anonymous private financial read allowed';exception when insufficient_privilege then null;end;end$$;
reset role;
set local role service_role;
do $$begin begin perform 1 from private.finance_v2_captures;raise exception 'Unexpected service-role direct read';exception when insufficient_privilege then null;end;end$$;
reset role;
-- Exact installed function authorization, independently verified in Testing001.
do $financial_quote_fn_acl$
declare n text; role_name text; obj oid; matches integer;
begin
 foreach n in array array['commercial_test_guard_access_bound_terms','commercial_test_guard_checkout_release','commercial_test_guard_exception_release','commercial_test_guard_flex_release','commercial_test_guard_monthly_release','commercial_test_guard_refund_lane','commercial_test_protect_order_terms','finance_v2_enforce_billing_snapshot','finance_v2_guard_order_refund_policy','commercial_test_assert_upgrade_activation_complete','guard_test_financial_association_retention','commercial_test_guard_legacy_upgrade_collision','commercial_test_guard_order_lifecycle','commercial_test_guard_refunded_upgrade_activation','commercial_test_guard_upgrade_provider_evidence','commercial_test_guard_exception_terms','commercial_test_guard_flex_terms','commercial_test_guard_monthly_terms','finance_v2_guard_legacy_initiation','commercial_test_hold_offer','commercial_test_resolve_offer_hold'] loop
  select count(*) into matches from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if matches<>1 then raise exception 'Missing or ambiguous financial function: %',n;end if;
  select p.oid into strict obj from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if not exists(select 1 from pg_proc p where p.oid=obj and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}')
  then raise exception 'Financial function ACL mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,obj,'EXECUTE') then raise exception 'Financial function role privilege: % %',n,role_name;end if;
  end loop;
 end loop;
end $financial_quote_fn_acl$;
-- Capture the exact tested quote-phase DDL before its intentional rollback.
-- psql variables survive SQL rollback. Only locally generated catalog DDL
-- is replayed, never rows, provider evidence, or external input.
alter table private.finance_v2_checkout_release enable row level security;
revoke all on private.finance_v2_checkout_release from public,anon,authenticated,service_role;
alter table private.commercial_test_exception_offers enable row level security;
revoke all on private.commercial_test_exception_offers from public,anon,authenticated,service_role;
alter table private.commercial_test_private_offers enable row level security;
revoke all on private.commercial_test_private_offers from public,anon,authenticated,service_role;
alter table private.commercial_test_offer_holds enable row level security;
revoke all on private.commercial_test_offer_holds from public,anon,authenticated,service_role;
do $quote_replay_guard$
begin
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname in ('finance_v2_checkout_release','commercial_test_exception_offers','commercial_test_private_offers','commercial_test_offer_holds') and c.relkind='r' and c.relrowsecurity and not c.relforcerowsecurity and c.relacl::text='{postgres=arwdDxtm/postgres}')<>4 then raise exception 'Quote replay parent ACL/DDL inventory mismatch';end if;
 if exists(select 1 from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname in ('finance_v2_checkout_release','commercial_test_exception_offers','commercial_test_private_offers','commercial_test_offer_holds') and a.attnum>0 and not a.attisdropped and (a.attidentity<>'' or a.attgenerated<>'' or a.attacl is not null)) then raise exception 'Unexpected quote parent generated column or ACL';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname in ('commercial_test_guard_exception_terms','commercial_test_guard_flex_terms','commercial_test_guard_monthly_terms','finance_v2_guard_legacy_initiation','commercial_test_exception_price','commercial_test_hold_offer','commercial_test_resolve_offer_hold') and p.proacl::text='{postgres=X/postgres}')<>7 then raise exception 'Quote replay function inventory mismatch';end if;
 if (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and t.tgname in ('commercial_test_guard_exception_terms','commercial_test_guard_flex_terms','commercial_test_guard_monthly_terms','commercial_test_hold_offer','commercial_test_resolve_offer_hold','aaa_finance_v2_legacy_order_guard','aaa_finance_v2_legacy_upgrade_guard') and not t.tgisinternal and t.tgenabled='O')<>7 then raise exception 'Quote replay trigger inventory mismatch';end if;
end $quote_replay_guard$;
with rels as (
 select c.oid,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname in ('finance_v2_checkout_release','commercial_test_exception_offers','commercial_test_private_offers','commercial_test_offer_holds')
), funcs as (
 select p.oid,p.proname,pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname in ('commercial_test_guard_exception_terms','commercial_test_guard_flex_terms','commercial_test_guard_monthly_terms','finance_v2_guard_legacy_initiation','commercial_test_exception_price','commercial_test_hold_offer','commercial_test_resolve_offer_hold')
), statements as (
 select 1 phase,f.proname name,pg_get_functiondef(f.oid) ddl from funcs f
 union all select 2,f.proname,format('revoke all on function private.%I(%s) from public,anon,authenticated,service_role',f.proname,f.args) from funcs f
 union all select 3,r.relname,format('create table private.%I (%s)',r.relname,string_agg(format('%I %s%s%s',a.attname,format_type(a.atttypid,a.atttypmod),case when d.adbin is not null then ' default '||pg_get_expr(d.adbin,d.adrelid) else '' end,case when a.attnotnull then ' not null' else '' end),', ' order by a.attnum))
 from rels r join pg_attribute a on a.attrelid=r.oid and a.attnum>0 and not a.attisdropped left join pg_attrdef d on d.adrelid=r.oid and d.adnum=a.attnum group by r.relname
 union all select case when k.contype='f' then 5 else 4 end,r.relname||':'||k.conname,format('alter table private.%I add constraint %I %s',r.relname,k.conname,pg_get_constraintdef(k.oid,true)) from rels r join pg_constraint k on k.conrelid=r.oid
 union all select 6,i.relname,pg_get_indexdef(x.indexrelid) from rels r join pg_index x on x.indrelid=r.oid join pg_class i on i.oid=x.indexrelid where x.indisunique and not exists(select 1 from pg_constraint k where k.conindid=x.indexrelid)
 union all select 7,r.relname,format('alter table private.%I enable row level security',r.relname) from rels r
 union all select 8,r.relname,format('revoke all on private.%I from public,anon,authenticated,service_role',r.relname) from rels r
 union all select 9,t.tgname,pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and t.tgname in ('commercial_test_guard_exception_terms','commercial_test_guard_flex_terms','commercial_test_guard_monthly_terms','commercial_test_hold_offer','commercial_test_resolve_offer_hold','aaa_finance_v2_legacy_order_guard','aaa_finance_v2_legacy_upgrade_guard') and not t.tgisinternal and t.tgenabled='O'
)
select jsonb_agg(ddl order by phase,name)::text as bmw_quote_replay_ddl from statements
\gset
rollback to savepoint quote_cutover_guard_replay;
\echo QUOTE_CUTOVER_AND_FINANCIAL_TABLE_ACL_REPLAY_PASSED

-- Actual catalog affiliate evidence lock dependencies and trigger definitions.
create table private."commercial_test_affiliate_snapshots" (
"order_id" uuid not null,
"account_id" uuid not null,
"affiliate_id" uuid,
"rate_bps" integer,
"attribution_at" timestamp with time zone,
"attribution_expires_at" timestamp with time zone,
"frozen_at" timestamp with time zone not null,
"eligibility" text not null,
"exception_rate_id" uuid
);
alter table private."commercial_test_affiliate_snapshots" enable row level security;
revoke all on private."commercial_test_affiliate_snapshots" from public,anon,authenticated,service_role;
create table private."commercial_test_commission_simulations" (
"order_id" uuid not null,
"affiliate_id" uuid not null,
"captured_minor" integer not null,
"rate_bps" integer not null,
"basis" text not null,
"recorded_at" timestamp with time zone not null
);
alter table private."commercial_test_commission_simulations" enable row level security;
revoke all on private."commercial_test_commission_simulations" from public,anon,authenticated,service_role;
create table private."commercial_test_exception_rates" (
"id" uuid default gen_random_uuid() not null,
"affiliate_id" uuid not null,
"rate_bps" integer not null,
"reason" text not null,
"created_by" uuid not null,
"starts_at" timestamp with time zone not null,
"ends_at" timestamp with time zone
);
alter table private."commercial_test_exception_rates" enable row level security;
revoke all on private."commercial_test_exception_rates" from public,anon,authenticated,service_role;
alter table private."commercial_test_affiliate_snapshots" add constraint "commercial_test_affiliate_snapshots_check" CHECK ((eligibility = 'referred'::text) = (affiliate_id IS NOT NULL));
alter table private."commercial_test_affiliate_snapshots" add constraint "commercial_test_affiliate_snapshots_check1" CHECK (affiliate_id IS NULL AND rate_bps IS NULL AND attribution_at IS NULL AND attribution_expires_at IS NULL AND exception_rate_id IS NULL OR affiliate_id IS NOT NULL AND rate_bps IS NOT NULL AND (rate_bps >= 100 AND rate_bps <= 3000 AND exception_rate_id IS NULL OR rate_bps >= 3001 AND rate_bps <= 5000 AND exception_rate_id IS NOT NULL) AND attribution_at IS NOT NULL AND attribution_expires_at IS NOT NULL AND attribution_at <= frozen_at AND attribution_expires_at > frozen_at);
alter table private."commercial_test_affiliate_snapshots" add constraint "commercial_test_affiliate_snapshots_eligibility_check" CHECK (eligibility = ANY (ARRAY['referred'::text, 'direct'::text, 'prior_purchase'::text]));
alter table private."commercial_test_affiliate_snapshots" add constraint "commercial_test_affiliate_snapshots_pkey" PRIMARY KEY (order_id);
alter table private."commercial_test_commission_simulations" add constraint "commercial_test_commission_simulation_order_id_affiliate_id_key" UNIQUE (order_id, affiliate_id);
alter table private."commercial_test_commission_simulations" add constraint "commercial_test_commission_simulations_basis_check" CHECK (basis = 'gross_test_simulation_v1'::text);
alter table private."commercial_test_commission_simulations" add constraint "commercial_test_commission_simulations_captured_minor_check" CHECK (captured_minor >= 1 AND captured_minor <= 10000000);
alter table private."commercial_test_commission_simulations" add constraint "commercial_test_commission_simulations_pkey" PRIMARY KEY (order_id);
alter table private."commercial_test_commission_simulations" add constraint "commercial_test_commission_simulations_rate_bps_check" CHECK (rate_bps >= 100 AND rate_bps <= 5000);
alter table private."commercial_test_exception_rates" add constraint "commercial_test_exception_rates_check" CHECK (ends_at IS NULL OR isfinite(ends_at) AND ends_at > starts_at);
alter table private."commercial_test_exception_rates" add constraint "commercial_test_exception_rates_pkey" PRIMARY KEY (id);
alter table private."commercial_test_exception_rates" add constraint "commercial_test_exception_rates_rate_bps_check" CHECK (rate_bps >= 3001 AND rate_bps <= 5000);
alter table private."commercial_test_exception_rates" add constraint "commercial_test_exception_rates_reason_check" CHECK (length(btrim(reason)) >= 8 AND length(btrim(reason)) <= 500);
alter table private."commercial_test_affiliate_snapshots" add constraint "commercial_test_affiliate_snapshots_exception_rate_id_fkey" FOREIGN KEY (exception_rate_id) REFERENCES private.commercial_test_exception_rates(id);
alter table private."commercial_test_affiliate_snapshots" add constraint "commercial_test_affiliate_snapshots_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.commercial_test_order_terms(order_id);
alter table private."commercial_test_commission_simulations" add constraint "commercial_test_commission_simulations_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.commercial_test_order_terms(order_id);
CREATE OR REPLACE FUNCTION private.commercial_test_lock_affiliate_evidence()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare purchase uuid; partner uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'commercial_requires_read_committed';
 end if;
 if tg_table_name='commercial_test_dispute_events' then
  if new.lane<>'ordinary' then return new; end if;
  purchase:=new.purchase_id;
 else
  purchase:=new.order_id;
 end if;
 for partner in
  select s.affiliate_id from private.commercial_test_affiliate_snapshots s where s.order_id=purchase and s.affiliate_id is not null
  union
  select c.affiliate_id from private.commercial_test_commission_simulations c where c.order_id=purchase
  order by 1
 loop
  perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||partner::text,0));
 end loop;
 return new;
end $function$;
revoke all on function private.commercial_test_lock_affiliate_evidence() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_affiliate_dispute_lock BEFORE INSERT ON private.commercial_test_dispute_events FOR EACH ROW EXECUTE FUNCTION private.commercial_test_lock_affiliate_evidence();
CREATE TRIGGER commercial_affiliate_refund_lock BEFORE INSERT ON private.commercial_test_verified_refunds FOR EACH ROW EXECUTE FUNCTION private.commercial_test_lock_affiliate_evidence();
do $affiliate_lock_acl$ begin
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname in ('commercial_test_affiliate_snapshots','commercial_test_commission_simulations','commercial_test_exception_rates') and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('service_role',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'Affiliate evidence direct ACL mismatch';end if;
end $affiliate_lock_acl$;
-- Both evidence triggers must obtain the exact partner advisory transaction
-- lock. Distinct synthetic partners prevent a false pass from an earlier lock.
do $affiliate_locks$ declare
 o uuid:='84000000-0000-4000-8000-000000000020';u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';
 a uuid:='84000000-0000-4000-8000-000000000040';b uuid:='84000000-0000-4000-8000-000000000041';lock_key bigint;
begin
 insert into private.commercial_test_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,attribution_at,attribution_expires_at,frozen_at,eligibility) values(o,u,a,1000,now()-interval '1 day',now()+interval '1 day',now(),'referred');
 lock_key:=hashtextextended('commercial-test-simulation:'||a::text,0);
 if exists(select 1 from pg_locks where locktype='advisory' and pid=pg_backend_pid() and granted and objsubid=1 and classid::bigint=((lock_key>>32)&4294967295) and objid::bigint=(lock_key&4294967295)) then raise exception 'Refund lock fixture already held';end if;
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at) values('rfnd_fixture_aff_lock',o,'pay_fixture_aff_lock',100,'INR',now());
 if not exists(select 1 from pg_locks where locktype='advisory' and pid=pg_backend_pid() and granted and mode='ExclusiveLock' and objsubid=1 and classid::bigint=((lock_key>>32)&4294967295) and objid::bigint=(lock_key&4294967295)) then raise exception 'Refund did not take partner lock';end if;
 insert into private.commercial_test_commission_simulations(order_id,affiliate_id,captured_minor,rate_bps,basis,recorded_at) values(o,b,90000,1000,'gross_test_simulation_v1',now());
 lock_key:=hashtextextended('commercial-test-simulation:'||b::text,0);
 if exists(select 1 from pg_locks where locktype='advisory' and pid=pg_backend_pid() and granted and objsubid=1 and classid::bigint=((lock_key>>32)&4294967295) and objid::bigint=(lock_key&4294967295)) then raise exception 'Dispute lock fixture already held';end if;
 insert into private.commercial_test_dispute_events(event_id,dispute_id,lane,payment_id,provider_order_id,account_id,project_id,purchase_id,capture_minor,disputed_minor,deducted_minor,currency,event_kind,provider_status,provider_event_at,payload_sha256) values('fixture-aff-dispute','disp_fixture_aff_lock','ordinary','pay_fixture_aff_lock','order_fixture_guard_source',u,p,o,90000,100,0,'INR','created','open',now(),repeat('b',64));
 if not exists(select 1 from pg_locks where locktype='advisory' and pid=pg_backend_pid() and granted and mode='ExclusiveLock' and objsubid=1 and classid::bigint=((lock_key>>32)&4294967295) and objid::bigint=(lock_key&4294967295)) then raise exception 'Dispute did not take simulation partner lock';end if;
 if (select count(*) from private.commercial_test_verified_refunds where refund_id='rfnd_fixture_aff_lock')<>1 or (select count(*) from private.commercial_test_dispute_events where event_id='fixture-aff-dispute')<>1 then raise exception 'Evidence lock test rows absent';end if;
end $affiliate_locks$;
\echo AFFILIATE_EVIDENCE_LOCK_GUARDS_PREPARED

-- Scoped exact schema readiness and deferred credit ledger replay. Attach
-- the actual functions, but rollback the synthetic test rows after the checks.
create table private.site_studio_schema_installation_state (
"singleton" boolean default true not null,
"ready" boolean default false not null,
"verified_at" timestamp with time zone,
"verification_reference" text,
"updated_at" timestamp with time zone default now() not null
);
alter table private.site_studio_schema_installation_state add constraint "site_studio_schema_installation_state_consistency" CHECK (ready = false AND verified_at IS NULL OR ready = true AND verified_at IS NOT NULL);
alter table private.site_studio_schema_installation_state add constraint "site_studio_schema_installation_state_pkey" PRIMARY KEY (singleton);
alter table private.site_studio_schema_installation_state add constraint "site_studio_schema_installation_state_singleton_check" CHECK (singleton IS TRUE);
alter table private.site_studio_schema_installation_state enable row level security;
revoke all on private.site_studio_schema_installation_state from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_assert_upgrade_financial_hold_clear(p_account uuid, p_project uuid, p_source uuid, p_review jsonb, p_reservation uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare source_id uuid; segment jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 if p_account is null or p_project is null or p_source is null or p_review is null
 or jsonb_typeof(p_review->'credit_segments') is distinct from 'array'
 then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
 if jsonb_array_length(p_review->'credit_segments')=0 then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project::text,0));
 -- Validate every funding segment, not only the most recent order.
 for source_id in select p_source union select (x->>'order_id')::uuid from jsonb_array_elements(p_review->'credit_segments') x
 loop
  if source_id is null or not exists(
   select 1 from private.site_test_payment_orders o
   join private.commercial_test_order_terms t on t.order_id=o.id
   join private.commercial_test_settlements s on s.order_id=o.id
   where o.id=source_id and o.owner_user_id=p_account and o.project_id=p_project
   and o.commercial_terms_id=o.id and o.status='paid' and o.verification_status='verified'
   and t.payment_mode='test' and t.amount_minor=o.amount_minor and t.currency=o.currency
   and s.provider_payment_id=o.provider_payment_id and s.provider_order_id=o.provider_order_id and s.paid_at=o.paid_at)
  then raise exception 'commercial_upgrade_credit_identity_invalid';end if;
  if exists(select 1 from private.commercial_test_verified_refunds f where f.order_id=source_id)
  or exists(select 1 from private.commercial_test_dispute_events e where e.lane='ordinary' and e.purchase_id=source_id)
  then raise exception 'commercial_upgrade_source_financial_review_required';end if;
 end loop;
 if p_reservation is not null and (
 exists(select 1 from private.commercial_test_upgrade_verified_refunds f where f.reservation_id=p_reservation)
 or exists(select 1 from private.commercial_test_dispute_events e where e.lane='upgrade' and e.purchase_id=p_reservation))
 then raise exception 'commercial_upgrade_capture_financial_review_required';end if;
end $function$;
revoke all on function private.commercial_test_assert_upgrade_financial_hold_clear(p_account uuid, p_project uuid, p_source uuid, p_review jsonb, p_reservation uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_assert_upgrade_ledger_complete(p_reservation uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s private.commercial_test_upgrade_settlements%rowtype;
 r private.commercial_test_upgrade_reservations%rowtype; segments jsonb; total bigint; n integer; first_source uuid;
begin
 select * into strict s from private.commercial_test_upgrade_settlements where reservation_id=p_reservation;
 select * into strict r from private.commercial_test_upgrade_reservations where id=p_reservation;
 select coalesce(jsonb_agg(jsonb_build_object('order_id',c.source_order_id,'amount_minor',c.source_amount_minor,
 'starts_at',c.source_starts_at,'expires_at',c.source_expires_at,'unused_credit_minor',c.credit_minor) order by c.ordinal),'[]'::jsonb),
 coalesce(sum(c.credit_minor),0),count(*)::integer into segments,total,n
 from private.commercial_test_upgrade_credit_consumptions c where c.reservation_id=p_reservation;
 select source_order_id into first_source from private.commercial_test_upgrade_credit_consumptions where reservation_id=p_reservation and ordinal=1;
 if n not between 1 and 32 or total<>s.consumed_credit_minor or total<>r.credit_minor
 or first_source is distinct from s.source_order_id or segments is distinct from r.review->'credit_segments'
 or exists(select 1 from generate_series(1,n) k where not exists(select 1 from private.commercial_test_upgrade_credit_consumptions c where c.reservation_id=p_reservation and c.ordinal=k))
 then raise exception 'commercial_upgrade_ledger_incomplete' using errcode='23514';end if;
end $function$;
revoke all on function private.commercial_test_assert_upgrade_ledger_complete(p_reservation uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.site_studio_schema_installation_ready()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select s.ready and s.verified_at is not null
      from private.site_studio_schema_installation_state s
     where s.singleton = true
  ), false);
$function$;
revoke all on function private.site_studio_schema_installation_ready() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_upgrade_financial_hold()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.commercial_test_upgrade_reservations%rowtype;
begin
 if tg_table_name='commercial_test_upgrade_reservations' then
  perform private.commercial_test_assert_upgrade_financial_hold_clear(new.account_id,new.project_id,new.source_order_id,new.review,null);
 else
  select * into strict r from private.commercial_test_upgrade_reservations where id=new.reservation_id;
  perform private.commercial_test_assert_upgrade_financial_hold_clear(r.account_id,r.project_id,r.source_order_id,r.review,r.id);
 end if;
 return new;
end $function$;
revoke all on function private.commercial_test_guard_upgrade_financial_hold() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_upgrade_ledger_constraint()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform private.commercial_test_assert_upgrade_ledger_complete(new.reservation_id);
 return null;
end $function$;
revoke all on function private.commercial_test_upgrade_ledger_constraint() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.guard_site_studio_payment_order_creation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not coalesce((select private.site_studio_schema_installation_ready()), false) then
    raise exception 'site_studio_schema_not_ready'
      using errcode = '55000';
  end if;
  return new;
end;
$function$;
revoke all on function private.guard_site_studio_payment_order_creation() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_upgrade_financial_hold_activation BEFORE INSERT ON private.commercial_test_upgrade_activations FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_upgrade_financial_hold();
CREATE CONSTRAINT TRIGGER commercial_upgrade_credit_complete AFTER INSERT ON private.commercial_test_upgrade_credit_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_upgrade_ledger_constraint();
CREATE CONSTRAINT TRIGGER commercial_upgrade_settlement_complete AFTER INSERT ON private.commercial_test_upgrade_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.commercial_test_upgrade_ledger_constraint();
CREATE TRIGGER site_test_payment_order_schema_readiness BEFORE INSERT ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.guard_site_studio_payment_order_creation();
savepoint schema_ledger_guard_cases;
do $schema_guard$ declare u uuid:='10000000-0000-4000-8000-000000000003';p uuid:='20000000-0000-4000-8000-000000000002';o uuid:=gen_random_uuid();begin
 if private.site_studio_schema_installation_ready() then raise exception 'Missing schema readiness row accepted';end if;
 begin
  insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(o,p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-schema-ready');
  raise exception 'Order accepted without schema readiness';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'site_studio_schema_not_ready' then raise;end if;end;
 insert into private.site_studio_schema_installation_state(singleton,ready) values(true,false);
 begin
  insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(o,p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-schema-ready');
  raise exception 'Order accepted with false readiness';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'site_studio_schema_not_ready' then raise;end if;end;
 update private.site_studio_schema_installation_state set ready=true,verified_at=now(),verification_reference='disposable fixture only' where singleton;
 if not private.site_studio_schema_installation_ready() then raise exception 'Verified synthetic schema readiness not recognized';end if;
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(o,p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-schema-ready');
 if not exists(select 1 from private.site_test_payment_orders where id=o and status='pending' and provider_order_id is null) then raise exception 'Ready schema order absent';end if;
end $schema_guard$;
do $ledger_guard$ declare
 o uuid:='84000000-0000-4000-8000-000000000020';r uuid:='84000000-0000-4000-8000-000000000021';cl uuid:='84000000-0000-4000-8000-000000000022';
 u uuid:='10000000-0000-4000-8000-000000000002';p uuid:='20000000-0000-4000-8000-000000000001';v uuid:='30000000-0000-4000-8000-000000000001';pkg text:='tpl_skillbridge_education_v1';
 start_at timestamptz:=now()-interval '60 days';end_at timestamptz:=start_at+interval '2160 hours';capture_at timestamptz;
begin
 -- A missing review must be rejected by the actual activation trigger even
 -- before downstream activation FK/billing checks are reached.
 begin
  insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(r,cl,now());
  raise exception 'Activation without credit review accepted';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_credit_identity_invalid' then raise;end if;end;
 select provider_captured_at into strict capture_at from private.commercial_test_upgrade_captures where reservation_id=r;
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at)
 values(o,'order_fixture_guard_source','pay_fixture_ledger_source',v,90,start_at,end_at,start_at,start_at);
 update private.commercial_test_upgrade_reservations set review=jsonb_build_object('credit_segments',jsonb_build_array(jsonb_build_object('order_id',o,'amount_minor',90000,'starts_at',start_at,'expires_at',end_at,'unused_credit_minor',30000))) where id=r;
 -- The source is not paid; the actual helper must not treat a settlement
 -- alone as authoritative financial proof.
 begin
  perform private.commercial_test_assert_upgrade_financial_hold_clear(u,p,o,(select review from private.commercial_test_upgrade_reservations where id=r),r);
  raise exception 'Unpaid credit source accepted';
 exception when raise_exception then if sqlerrm<>'commercial_upgrade_credit_identity_invalid' then raise;end if;end;
 -- Test the deferred settlement constraint independently from activation.
 begin
  insert into private.commercial_test_upgrade_settlements(reservation_id,account_id,project_id,package_id,source_order_id,target_days,target_revision,target_amount_minor,consumed_credit_minor,captured_minor,provider_order_id,provider_payment_id,currency,starts_at,expires_at)
  values(r,u,p,pkg,o,365,1,120000,30000,90000,'order_fixture_guard_upgrade','pay_fixture_guard_upgrade','INR',capture_at,capture_at+interval '8760 hours');
  set constraints private.commercial_upgrade_settlement_complete immediate;
  raise exception 'Settlement without ledger accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_ledger_incomplete' then raise;end if;end;
 insert into private.commercial_test_upgrade_settlements(reservation_id,account_id,project_id,package_id,source_order_id,target_days,target_revision,target_amount_minor,consumed_credit_minor,captured_minor,provider_order_id,provider_payment_id,currency,starts_at,expires_at)
 values(r,u,p,pkg,o,365,1,120000,30000,90000,'order_fixture_guard_upgrade','pay_fixture_guard_upgrade','INR',capture_at,capture_at+interval '8760 hours');
 begin
  insert into private.commercial_test_upgrade_credit_consumptions(source_order_id,reservation_id,ordinal,source_amount_minor,source_starts_at,source_expires_at,credit_minor) values(o,r,1,90000,start_at,end_at,29999);
  set constraints private.commercial_upgrade_credit_complete immediate;
  raise exception 'Mismatched credit ledger accepted';
 exception when check_violation then if sqlerrm<>'commercial_upgrade_ledger_incomplete' then raise;end if;end;
 insert into private.commercial_test_upgrade_credit_consumptions(source_order_id,reservation_id,ordinal,source_amount_minor,source_starts_at,source_expires_at,credit_minor) values(o,r,1,90000,start_at,end_at,30000);
 set constraints private.commercial_upgrade_credit_complete,private.commercial_upgrade_settlement_complete immediate;
 if not exists(select 1 from private.commercial_test_upgrade_credit_consumptions where source_order_id=o and reservation_id=r and credit_minor=30000) then raise exception 'Exact credit ledger absent';end if;
 -- Do not force the separate activation/billing constraint here: the outer
 -- savepoint rolls back this deliberately partial evidence chain.
end $ledger_guard$;
rollback to savepoint schema_ledger_guard_cases;
\echo SCOPED_SCHEMA_READINESS_AND_DEFERRED_LEDGER_GUARDS_PREPARED
-- Exact installed function authorization, independently verified in Testing001.
do $financial_ledger_fn_acl$
declare n text; role_name text; obj oid; matches integer;
begin
 foreach n in array array['commercial_test_lock_affiliate_evidence','commercial_test_assert_upgrade_financial_hold_clear','commercial_test_assert_upgrade_ledger_complete','site_studio_schema_installation_ready','commercial_test_guard_upgrade_financial_hold','commercial_test_upgrade_ledger_constraint','guard_site_studio_payment_order_creation'] loop
  select count(*) into matches from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if matches<>1 then raise exception 'Missing or ambiguous financial function: %',n;end if;
  select p.oid into strict obj from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if not exists(select 1 from pg_proc p where p.oid=obj and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}')
  then raise exception 'Financial function ACL mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,obj,'EXECUTE') then raise exception 'Financial function role privilege: % %',n,role_name;end if;
  end loop;
 end loop;
end $financial_ledger_fn_acl$;
