import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
import {buildRefundCandidate} from "../../scripts/build-refund-installation-candidate.mjs";
Deno.test("complete refund candidate installs atomically on schema-only Testing001 snapshot and remains closed",async()=>{
 const db=new PGlite();
 try{
  await db.exec(await Deno.readTextFile(new URL("./fixtures/finance-v2-refund-installation-schema.sql",import.meta.url)));
  const q=async(sql:string)=>(await db.query<{v:any}>(sql)).rows[0].v;
  const existing=await q("select count(*)::int v from private.finance_v2_orders");
  const before=await q("select md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) v");
  const statusBefore=await q("select md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure)) v");
  const guardBefore=await q("select md5(pg_get_functiondef('private.finance_v2_guard_approved_cost()'::regprocedure)) v");
  await db.exec(buildRefundCandidate());
  assert.equal(await q("select to_regclass('private.finance_v2_refund_requests') is null v"),true);
  assert.equal(await q("select md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) v"),before);
  assert.equal(await q("select to_regprocedure('public.finance_v2_my_refund_affiliate_history()') is null v"),true);
  assert.equal(await q("select md5(pg_get_functiondef('private.finance_v2_guard_approved_cost()'::regprocedure)) v"),guardBefore);
  await db.exec(buildRefundCandidate({rollback:false}));
  assert.equal(await q("select private.finance_v2_refund_release_ready() v"),false);
  assert.equal(await q("select count(*)::int v from private.finance_v2_orders"),existing);
  assert.equal(await q("select count(*)::int v from private.finance_v2_refund_requests"),0);
  assert.notEqual(await q("select md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) v"),before);
  assert.equal(await q("select has_function_privilege('anon','public.finance_v2_submit_refund_request(uuid,uuid,text,text)','execute') v"),false);
  assert.equal(await q("select has_function_privilege('authenticated','public.finance_v2_submit_refund_request(uuid,uuid,text,text)','execute') v"),true);
  assert.equal(await q("select has_function_privilege('service_role','private.finance_v2_observe_refund_execution(uuid,text,text,text)','execute') v"),false);
  assert.equal(await q("select has_table_privilege('authenticated','private.finance_v2_refund_requests','select') v"),false);
  assert.equal(await q("select has_table_privilege('service_role','private.finance_v2_refund_email_attempts','insert') v"),false);
  await assert.rejects(()=>db.exec("select private.finance_v2_require_refund_release()"),/finance_v2_refund_release_closed/);
  assert.notEqual(await q("select md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure)) v"),statusBefore);
  assert.notEqual(await q("select md5(pg_get_functiondef('private.finance_v2_guard_approved_cost()'::regprocedure)) v"),guardBefore);
  assert.equal(await q("select reloptions @> array['security_invoker=true'] v from pg_class where oid='private.finance_v2_payment_review'::regclass"),true);
  assert.equal(await q("select has_function_privilege('authenticated','private.finance_v2_refund_review_reconciled(uuid)','execute') v"),false);
  assert.equal(await q("select position('finance_v2_refunded_capture_not_fulfillable' in pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure))>0 v"),true);
  for(const signature of ["public.finance_v2_my_refund_affiliate_history()","public.finance_v2_my_refund_payment_history(uuid)"]){
   assert.equal(await q("select to_regprocedure('"+signature+"') is not null v"),true);
   assert.equal(await q("select has_function_privilege('anon','"+signature+"','execute') v"),false);
   assert.equal(await q("select has_function_privilege('authenticated','"+signature+"','execute') v"),true);
  }
  assert.equal(await q("select private.finance_v2_refund_release_ready() v"),false);
  // Isolated fixture only: exercise the real policy trigger/wrapper with a minimal
  // reservation implementation, without pretending to test the complete checkout.
  await db.exec("create or replace function auth.uid() returns uuid language sql stable as 'select ''00000000-0000-4000-8000-000000000002''::uuid'; create or replace function private.is_active_account_for_write() returns boolean language sql as 'select true';");
  await db.exec(`create or replace function public.finance_v2_reserve_order(p_draft uuid,p_plan uuid,p_revision integer,p_expected_amount_minor integer,p_expected_draft_revision bigint,p_request uuid) returns jsonb language plpgsql as $fixture$
  begin
   if p_expected_amount_minor=999 then raise exception 'fixture_price_changed';end if;
   if not exists(select 1 from private.finance_v2_orders where request_id=p_request) then
    insert into private.finance_v2_orders(id,account_id,project_id,draft_id,plan_id,plan_revision,draft_revision,amount_minor,request_id,payment_mode)
    values(p_request,auth.uid(),p_draft,p_draft,p_plan,p_revision,p_expected_draft_revision,p_expected_amount_minor,p_request,'test');
   end if;
   return jsonb_build_object('id',p_request);
  end $fixture$;`);
  // Fixture has no auth rows: assert the actual active-account guard first.
  await assert.rejects(()=>db.exec("select public.finance_v2_withdrawal_capability()"),/refund_sign_in_required/);
  await db.exec("create or replace function private.is_active_account() returns boolean language sql as 'select true';");
  const mode=async()=>await q("select public.finance_v2_withdrawal_capability()->>'withdrawal_mode' v");
  assert.equal(await mode(),"legacy");
  assert.equal(await q("select has_function_privilege('anon','public.finance_v2_withdrawal_capability()','execute') v"),false);
  await db.exec("update private.finance_v2_refund_release set withdrawal_cutover_ready=true");
  assert.equal(await mode(),"paused");
  await db.exec("update private.finance_v2_refund_release set enabled=true,publishing_cutover_ready=true,provider_acceptance_ready=true,retention_ready=true,policy_ready=true");
  assert.equal(await mode(),"net");
  await db.exec("update private.finance_v2_refund_release set enabled=false");
  assert.equal(await mode(),"paused");
  await db.exec("update private.finance_v2_refund_release set withdrawal_cutover_ready=false,publishing_cutover_ready=false,provider_acceptance_ready=false,retention_ready=false,policy_ready=false");
  assert.equal(await mode(),"legacy");
  const args="'00000000-0000-4000-8000-000000000100','00000000-0000-4000-8000-000000000101',1,10000,1,";
  const key=(n:number)=>"'00000000-0000-4000-8000-"+String(n).padStart(12,"0")+"'";
  const old=(n:number)=>"select public.finance_v2_reserve_order("+args+key(n)+") v";
  const accepted=(n:number)=>"select public.finance_v2_reserve_order_with_refund_policy("+args+key(n)+",'refund-v1-72h') v";
  await q(old(200));
  await db.exec("update private.finance_v2_refund_release set policy_ready=true");
  await assert.rejects(()=>q(old(201)),/refund_policy_acceptance_required/);
  await assert.rejects(()=>q(accepted(200)),/refund_policy_historical_order/);
  assert.deepEqual(await q(accepted(201)),await q(accepted(201)));
  assert.equal(await q("select count(*)::int v from private.finance_v2_refund_policy_acceptances"),1);
  await assert.rejects(()=>q(accepted(202).replace("10000,1,","999,1,")),/fixture_price_changed/);
  assert.equal(await q("select count(*)::int v from private.finance_v2_refund_policy_acceptances"),1);
  assert.equal(await q("select private.finance_v2_refund_release_ready() v"),false);
 }finally{await db.close();}
});
