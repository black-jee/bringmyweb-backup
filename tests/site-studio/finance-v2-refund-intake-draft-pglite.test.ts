import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("refund intake preserves immutable policy, ownership, amounts and owner MFA",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec("alter table private.finance_v2_orders add primary key(id);alter table private.finance_v2_captures add primary key(order_id);create table private.finance_v2_refunds(order_id uuid,amount_minor integer);");
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-intake-draft.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 const actor=async(n:number,mfa="no")=>q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa',$2,false)",[id(n),mfa]);
 for(const n of [10,11,12,13,14,15]){
  await q("insert into private.finance_v2_orders(id,account_id,project_id,amount_minor,currency,payment_mode) values($1,$2,$3,10000,'INR',$4)",[id(n),id(2),id(n+100),n===15?"live":"test"]);
  if(n===10||n===11||n===12){
 await q("update private.finance_v2_orders set request_id=$2,draft_id=$3,plan_id=$4,plan_revision=1,draft_revision=1 where id=$1",[id(n),id(n+200),id(n+300),id(n+400)]);
 await q("insert into private.finance_v2_refund_policy_acceptances(account_id,request_key,draft_id,plan_id,plan_revision,draft_revision,amount_minor,policy_version) values($1,$2,$3,$4,1,1,10000,'refund-v1-72h')",[id(2),id(n+200),id(n+300),id(n+400)]);
 }
 if(n!==14)await q("insert into private.finance_v2_captures(order_id,amount_minor,currency,recorded_at) values($1,10000,'INR',clock_timestamp()-$2::integer*interval '1 hour')",[id(n),n===11?73:2]);
 }
 const request=(n:number,k:number,reason="changed_mind",detail="Customer requests review")=>call("select private.finance_v2_request_refund($1,$2,$3,$4) v",[id(n),id(k),reason,detail]);
 const decide=(r:string,decision:string,amount:number,reason="Verified owner decision")=>call("select private.finance_v2_decide_refund($1,$2,$3,$4) v",[r,decision,amount,reason]);
 const hold=(n:number)=>call("select private.finance_v2_refund_request_hold($1) v",[id(n)]);
 await actor(3);await assert.rejects(()=>request(10,1000),/refund_order_unavailable/);
 await actor(2);await assert.rejects(()=>request(14,1001),/refund_capture_required/);await assert.rejects(()=>request(15,1002),/refund_order_unavailable/);
 await assert.rejects(()=>request(11,1003),/refund_standard_window_closed/);
 await q("update private.finance_v2_captures set recorded_at=clock_timestamp()-interval '100 hours' where order_id=$1",[id(13)]);
 const historical=await request(13,999);assert.equal(historical.within_window,false);
 assert.equal(await call("select policy_version v from private.finance_v2_refund_requests where id=$1",[historical.request_id]),"legacy-manual-review");
 const r=await request(10,1004);assert.equal(r.within_window,true);assert.deepEqual(await request(10,1004),r);
 await assert.rejects(()=>request(10,1004,"technical_failure"),/refund_request_key_conflict/);
 await assert.rejects(()=>request(10,1005),/refund_request_already_open/);
 assert.equal(await hold(10),true);assert.equal(await hold(12),false);
 const late=await request(11,1006,"technical_failure");assert.equal(late.within_window,false);
 await q("insert into private.finance_v2_refunds values($1,2500)",[id(10)]);
 await assert.rejects(()=>decide(r.request_id,"approved",7500),/finance_v2_owner_mfa_required/);
 await actor(1);await assert.rejects(()=>decide(r.request_id,"approved",7500),/finance_v2_owner_mfa_required/);
 await actor(1,"yes");await assert.rejects(()=>decide(r.request_id,"approved",7501),/refund_amount_exceeds_remaining/);
 const approved=await decide(r.request_id,"approved",7500);assert.equal(approved.money_moved,false);assert.deepEqual(await decide(r.request_id,"approved",7500),approved);
 await assert.rejects(()=>decide(r.request_id,"rejected",0),/refund_decision_conflict/);
 assert.equal(await hold(10),true);
 await decide(late.request_id,"rejected",0);assert.equal(await hold(11),false);
 await actor(2);const other=await request(11,1007,"other");await actor(1,"yes");await assert.rejects(()=>decide(other.request_id,"approved",100),/refund_exception_required/);
 await q("insert into private.finance_v2_refunds values($1,10000)",[id(12)]);await actor(2);await assert.rejects(()=>request(12,1008),/refund_no_remaining_amount/);
 for(const role of ["anon","authenticated","service_role"]){
 assert.equal(await call("select has_function_privilege($1,'private.finance_v2_request_refund(uuid,uuid,text,text)','execute') v",[role]),false);
 assert.equal(await call("select has_function_privilege($1,'private.finance_v2_decide_refund(uuid,text,integer,text)','execute') v",[role]),false);
 assert.equal(await call("select has_table_privilege($1,'private.finance_v2_refund_requests','select') v",[role]),false);
 }
 assert.equal(await call("select count(*)::int v from private.finance_v2_refunds"),2);
 }finally{await db.close();}
});
