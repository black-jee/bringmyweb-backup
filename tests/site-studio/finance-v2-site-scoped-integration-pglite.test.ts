import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const sql=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
Deno.test("site-scoped billing forward and rollback execute atomically on a disposable schema",async()=>{
 const db=new PGlite();
 try {
  await db.exec(await sql("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
  const forward=await sql("../../supabase/proposals/finance-v2-site-scoped-integration-bundle.sql");
  const rollback=await sql("../../supabase/proposals/finance-v2-site-scoped-integration-rollback.sql");
  const preflight=await sql("../../supabase/proposals/finance-v2-site-scoped-integration-preflight.sql");
  const query=async (s:string,params:unknown[]=[])=>await db.query(s,params);
  const call=async (s:string,params:unknown[]=[]) => (await db.query<{value:any}>(s,params)).rows[0].value;
  const actor=async(n:number)=>{await query("select set_config('fixture.actor',$1,false)",[id(n)]);};
  const noHelpers=async()=>assert.equal(await call("select to_regprocedure('public.finance_v2_site_recovery_targets(uuid)') is null and to_regprocedure('private.finance_v2_verified_paid_republish(uuid,uuid,text,timestamptz)') is null as value"),true);
  const rejectBundle=async(source:string,error:RegExp)=>{
   await assert.rejects(db.exec(source),error);
   await db.exec("rollback;");
  };
  await db.exec("insert into private.finance_v2_checkout_release(singleton,enabled,legacy_new_orders_retired) values(true,true,true);insert into private.site_test_payment_lane_settings(singleton,enabled) values(true,true)");
  await noHelpers();
  await rejectBundle(forward,/site_scoped_integration_requires_closed_checkout/);
  await noHelpers();
  await db.exec("update private.finance_v2_checkout_release set enabled=false");
  await query("insert into private.finance_v2_orders(id,status) values($1,'reserved')",[id(50)]);
  await rejectBundle(forward,/site_scoped_integration_requires_resolved_v2_reservations/);
  await noHelpers();
  await query("delete from private.finance_v2_orders where id=$1",[id(50)]);
  const checks=await db.query<{check_name:string,passed:boolean}>(preflight);
  assert.equal(checks.rows.length,14);
  assert.deepEqual(checks.rows.filter(x=>!x.passed),[]);
  await db.exec(forward);
  assert.equal(await call("select has_function_privilege('authenticated','public.finance_v2_site_recovery_targets(uuid)','execute') and not has_function_privilege('anon','public.finance_v2_site_recovery_targets(uuid)','execute') and not has_function_privilege('service_role','public.finance_v2_site_recovery_targets(uuid)','execute') as value"),true);
  assert.equal(await call("select not has_function_privilege('authenticated','private.finance_v2_verified_paid_republish(uuid,uuid,text,timestamptz)','execute') as value"),true);
  const pkg="tpl_biostudio_v1";
  await query("insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values($1,'1',1,true)",[pkg]);
  for(const [project,draft,owner] of [[11,21,1],[12,22,1],[13,23,2]]){
   await query("insert into public.site_projects(id,owner_user_id,status) values($1,$2,'draft')",[id(project),id(owner)]);
   await query("insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version) values($1,$2,$3,1,$4,'1',1)",[id(draft),id(project),id(owner),pkg]);
  }
  await query("insert into private.finance_v2_plans(id,package_id) values($1,$2)",[id(30),pkg]);
  await query("insert into private.finance_v2_plan_revisions(plan_id,revision,label,days,amount_minor,first_amount_minor,enabled) values($1,1,'Monthly',30,50000,30000,true)",[id(30)]);
  await query("insert into private.site_test_payment_orders(id,project_id,owner_user_id,status,verification_status,provider_order_id,created_at) values($1,$2,$3,'created','pending','order_fixture',now())",[id(40),id(11),id(1)]);
  await actor(1);
  const state=async(n:number)=>await call("select public.finance_v2_publish_state($1) as value",[id(n)]);
  assert.equal((await state(21)).block,"legacy_order_review");
  assert.equal((await state(22)).block,"other_checkout");
  await query("insert into private.finance_v2_first_acquisitions(account_id) values($1)",[id(1)]);
  const independent=await state(22);
  assert.equal(independent.block,null);
  assert.equal(independent.payment_enabled,true);
  assert.equal(independent.plans[0].price_reason,"regular");
  assert.equal(independent.plans[0].amount_minor,50000);
  assert.equal((await state(21)).block,"legacy_order_review");
  const recovery=async(n:number)=>await call("select public.finance_v2_site_recovery_targets($1) as value",[id(n)]);
  assert.deepEqual((await recovery(21)).targets,[{order_id:id(40),project_id:id(11),action:"verify"}]);
  assert.deepEqual((await recovery(22)).targets,[]);
  await assert.rejects(recovery(23),/finance_v2_draft_not_owned_or_available/);
  await actor(2);
  assert.equal((await state(23)).plans[0].price_reason,"first_purchase");
  await assert.rejects(recovery(21),/finance_v2_draft_not_owned_or_available/);
  await actor(1);
  await query("insert into private.site_test_payment_orders(id,project_id,owner_user_id,status,verification_status,created_at) values($1,$2,$3,'pending','pending',now())",[id(41),id(12),id(1)]);
  await query("insert into private.site_test_payment_webhook_events(order_id,provider_event_id) values($1,'evt_fixture')",[id(41)]);
  assert.deepEqual((await recovery(22)).targets,[]);
  assert.equal(await call("select public.cancel_my_unclaimed_test_order($1,$2) as value",[id(41),id(12)]),false);
  await query("delete from private.site_test_payment_webhook_events where order_id=$1",[id(41)]);
  assert.deepEqual((await recovery(22)).targets,[{order_id:id(41),project_id:id(12),action:"cancel_unstarted"}]);
  assert.equal(await call("select public.cancel_my_unclaimed_test_order($1,$2) as value",[id(41),id(12)]),true);
  assert.equal(await call("select public.cancel_my_unclaimed_test_order($1,$2) as value",[id(40),id(11)]),false);
  // Rollback changes definitions only, never historical payment rows.
  await db.exec(rollback);
  await noHelpers();
  assert.equal(await call("select status as value from private.site_test_payment_orders where id=$1",[id(40)]),"created");
  assert.equal(await call("select status as value from private.site_test_payment_orders where id=$1",[id(41)]),"failed");
  const after=await db.query<{check_name:string,passed:boolean}>(preflight);
  assert.deepEqual(after.rows.filter(x=>!x.passed),[]);
 } finally {await db.close();}
});
