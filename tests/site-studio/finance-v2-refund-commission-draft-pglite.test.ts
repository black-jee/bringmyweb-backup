import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("refund commission revisions and gross recovery use verified cumulative amounts and frozen rates",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`alter table private.finance_v2_orders add primary key(id);
 create table private.finance_v2_refunds(order_id uuid,amount_minor integer);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,captured_minor integer,rate_bps integer,commission_minor bigint,primary key(order_id,revision));
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,amount_minor bigint);`);
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-intake-draft.sql"));
 await db.exec(await read("../../supabase/proposals/finance-v2-refund-commission-draft.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 for(const n of [10,11,12]){
  await q("insert into private.finance_v2_orders(id,account_id,project_id,amount_minor,currency,payment_mode) values($1,$2,$3,100000,'INR','test')",[id(n),id(n+100),id(n+200)]);
  await q("insert into private.finance_v2_first_acquisitions(order_id,account_id,affiliate_id,eligibility,rate_bps,captured_minor) values($1,$2,$3,'referred',$4,100000)",[id(n),id(n+100),id(20),n===11?5000:1500]);
  if(n!==12)await q("insert into private.finance_v2_commission_cost_reviews values($1,1,100000,$2,$3)",[id(n),n===11?5000:1500,n===11?40000:12000]);
 }
 const add=(n:number,amount:number)=>q("insert into private.finance_v2_refunds values($1,$2)",[id(n),amount]);
 const position=(n:number)=>call("select private.finance_v2_refund_commission_position($1) v",[id(n)]);
 const reconcile=(n:number,rev:number,total:number,tax=18000,fee=2000)=>call("select private.finance_v2_reconcile_refund_commission($1,$2,1,$3,$4,$5,'verified-cost-001','Verified retained cost records') v",[id(n),rev,total,tax,fee]);
 await q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa','yes',false)",[id(2)]);
 await add(10,50000);
 await assert.rejects(()=>reconcile(10,0,50000),/finance_v2_owner_mfa_required/);
 await q("select set_config('fixture.actor',$1,false)",[id(1)]);
 assert.equal((await position(10)).corrected_minor,null);
 assert.equal((await position(10)).review_required,true);
 assert.equal((await position(12)).gross_recovery_minor,null);
 await assert.rejects(()=>reconcile(10,0,49000),/refund_commission_evidence_changed/);
 const first=await reconcile(10,0,50000,8000,2000);
 assert.equal(first.corrected_minor,6000);assert.equal(first.reversal_minor,6000);
 assert.equal((await reconcile(10,0,50000,8000,2000)).duplicate,true);
 assert.equal((await position(10)).gross_recovery_minor,0);
 await q("insert into private.finance_v2_test_payout_receipts values($1,12000)",[id(10)]);
 assert.equal((await position(10)).gross_recovery_minor,6000);
 await add(10,50000);
 assert.equal((await position(10)).gross_recovery_minor,null);
 await assert.rejects(()=>reconcile(10,0,100000),/refund_commission_revision_changed/);
 const full=await reconcile(10,1,100000);assert.equal(full.corrected_minor,0);assert.equal(full.reversal_minor,12000);
 assert.equal((await position(10)).gross_recovery_minor,12000);
 await add(11,10000);
 assert.equal((await reconcile(11,0,10000,18000,2000)).corrected_minor,35000);
 assert.equal((await position(11)).gross_recovery_minor,0);
 await assert.rejects(()=>q("delete from private.finance_v2_refund_commission_adjustments"),/refund_commission_history_immutable/);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_commission_adjustments"),3);
 assert.equal(await call("select amount_minor v from private.finance_v2_test_payout_receipts where order_id=$1",[id(10)]),12000);
 for(const role of ["anon","authenticated","service_role"]){
  assert.equal(await call("select has_table_privilege($1,'private.finance_v2_refund_commission_adjustments','select') v",[role]),false);
  assert.equal(await call("select has_function_privilege($1,'private.finance_v2_reconcile_refund_commission(uuid,integer,integer,bigint,integer,integer,text,text)','execute') v",[role]),false);
 }
 }finally{await db.close();}
});
