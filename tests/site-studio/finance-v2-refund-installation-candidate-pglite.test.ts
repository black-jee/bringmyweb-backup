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
  await db.exec(buildRefundCandidate());
  assert.equal(await q("select to_regclass('private.finance_v2_refund_requests') is null v"),true);
  assert.equal(await q("select md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) v"),before);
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
 }finally{await db.close();}
});
