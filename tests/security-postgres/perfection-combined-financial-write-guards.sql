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
