import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("refund intent freezes the approved payment and requires independently recorded processed evidence",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`alter table private.finance_v2_orders add primary key(id);
 create table private.finance_v2_refunds(order_id uuid,amount_minor integer,refund_id text,provider_payment_id text,currency text);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,captured_minor integer,rate_bps integer,commission_minor bigint,primary key(order_id,revision));
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,amount_minor bigint);
 create or replace function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('role',current_setting('fixture.role',true)) $$;`);
 for(const file of ["intake","commission","execution"])await db.exec(await read("../../supabase/proposals/finance-v2-refund-"+file+"-draft.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 const actor=(n:number,mfa="yes")=>q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa',$2,false)",[id(n),mfa]);
 await q("insert into private.finance_v2_orders(id,account_id,project_id,amount_minor,currency,payment_mode) values($1,$2,$3,30000,'INR','test')",[id(10),id(2),id(100)]);
 await q("insert into private.finance_v2_captures(order_id,amount_minor,currency,recorded_at,provider_order_id,provider_payment_id) values($1,30000,'INR',clock_timestamp(),'order_fixture','pay_fixture')",[id(10)]);
 await actor(2);
 const r=await call("select private.finance_v2_request_refund($1,$2,'technical_failure','Verified technical issue') v",[id(10),id(1000)]);
 const prepare=()=>call("select private.finance_v2_prepare_refund_execution($1) v",[r.request_id]);
 await assert.rejects(prepare,/finance_v2_owner_mfa_required/);
 await actor(1);await assert.rejects(prepare);
 await call("select private.finance_v2_decide_refund($1,'approved',10000,'Verified owner decision') v",[r.request_id]);
 const intent=await prepare();assert.equal(intent.amount_minor,10000);assert.equal(intent.provider_payment,"pay_fixture");assert.equal(intent.receipt,"fvr_"+r.request_id.replaceAll("-",""));assert.deepEqual(await prepare(),intent);
 const observe=(state:string,refund="rfnd_fixture",hash="a".repeat(64))=>call("select private.finance_v2_observe_refund_execution($1,$2,$3,$4) v",[r.request_id,refund,state,hash]);
 await assert.rejects(()=>observe("pending"),/refund_execution_service_required/);
 await q("select set_config('fixture.role','service_role',false)");
 await assert.rejects(()=>observe("processed"),/refund_execution_verified_record_required/);
 assert.equal((await observe("pending")).duplicate,false);
 await assert.rejects(()=>observe("pending","rfnd_other"),/refund_execution_identity_conflict/);
 await q("insert into private.finance_v2_refunds values($1,10000,'rfnd_fixture','pay_fixture','INR')",[id(10)]);
 assert.equal((await observe("processed")).duplicate,false);assert.equal((await observe("processed")).duplicate,true);
 await assert.rejects(()=>observe("failed"),/refund_execution_terminal_review/);
 await assert.rejects(()=>q("delete from private.finance_v2_refund_execution_intents"),/refund_commission_history_immutable/);
 for(const role of ["anon","authenticated","service_role"])assert.equal(await call("select has_function_privilege($1,'private.finance_v2_observe_refund_execution(uuid,text,text,text)','execute') v",[role]),false);
 }finally{await db.close();}
});
