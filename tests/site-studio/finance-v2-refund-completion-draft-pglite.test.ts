import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("verified completion is atomic, idempotent and supports subsequent partial refunds",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`alter table private.finance_v2_orders add primary key(id);
 create table private.finance_v2_refunds(order_id uuid,amount_minor integer,refund_id text,provider_payment_id text,currency text);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,captured_minor integer,rate_bps integer,commission_minor bigint,primary key(order_id,revision));
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,amount_minor bigint);
 create or replace function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('role',current_setting('fixture.role',true)) $$;`);
 for(const file of ["intake","commission","access","execution","completion"])await db.exec(await read("../../supabase/proposals/finance-v2-refund-"+file+"-draft.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 const actor=(n:number,mfa="yes")=>q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa',$2,false)",[id(n),mfa]);
 const start="2026-12-01T00:00:00Z",end="2026-12-31T00:00:00Z";
 await q("insert into private.finance_v2_orders(id,account_id,project_id,package_id,amount_minor,currency,payment_mode,duration_days,status) values($1,$2,$3,'tpl_biostudio_v1',30000,'INR','test',30,'fulfilled')",[id(10),id(2),id(100)]);
 await q("insert into private.finance_v2_captures(order_id,amount_minor,currency,recorded_at,provider_order_id,provider_payment_id) values($1,30000,'INR',clock_timestamp(),'order_fixture','pay_fixture')",[id(10)]);
 await q("insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,starts_at,expires_at,coverage_starts_at) values($1,$2,$3,'tpl_biostudio_v1',$4,$5,$4)",[id(10),id(2),id(100),start,end]);
 await q("insert into private.finance_v2_first_acquisitions(order_id,account_id,affiliate_id,eligibility,rate_bps,captured_minor) values($1,$2,$3,'referred',1500,30000)",[id(10),id(2),id(20)]);
 await q("insert into private.finance_v2_commission_cost_reviews values($1,1,30000,1500,4500)",[id(10)]);
 const list=()=>call("select private.finance_v2_my_refund_requests($1) v",[id(10)]);
 const request=async(n:number,amount:number)=>{
 await actor(2);const r=await call("select private.finance_v2_request_refund($1,$2,'technical_failure','Verified technical issue') v",[id(10),id(n)]);
 await actor(1);await call("select private.finance_v2_decide_refund($1,'approved',$2,'Verified owner decision') v",[r.request_id,amount]);
 const i=await call("select private.finance_v2_prepare_refund_execution($1) v",[r.request_id]);return i;
 };
 const observe=async(i:any,rf:string)=>{
 await q("insert into private.finance_v2_refunds values($1,$2,$3,'pay_fixture','INR')",[id(10),i.amount_minor,rf]);
 await q("select set_config('fixture.role','service_role',false)");
 return call("select private.finance_v2_observe_refund_execution($1,$2,'processed',$3) v",[i.request_id,rf,"a".repeat(64)]);
 };
 const finish=(i:any,retained:string|null)=>call("select private.finance_v2_finalize_refund($1,$2,0,0,'verified-cost','Verified completion evidence') v",[i.request_id,retained]);
 const hold=()=>call("select private.finance_v2_refund_request_hold($1) v",[id(10)]);
 const i=await request(1000,10000);assert.equal(await hold(),true);
 await assert.rejects(()=>finish(i,"2026-12-21T00:00:00Z"));
 await observe(i,"rfnd_first");
 await actor(2);assert.equal((await list())[0].status,"reconciling");
 await assert.rejects(()=>finish(i,"2026-12-21T00:00:00Z"),/finance_v2_owner_mfa_required/);
 await actor(1);await assert.rejects(()=>finish(i,"2027-01-01T00:00:00Z"),/refund_access_end_invalid/);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_commission_adjustments"),0);
 assert.equal(await hold(),true);
 const first=await finish(i,"2026-12-21T00:00:00Z");assert.equal(first.status,"processed");
 assert.equal((await finish(i,"2026-12-21T00:00:00Z")).duplicate,true);assert.equal(await hold(),false);
 await actor(2);assert.equal((await list())[0].status,"processed");
 await actor(3);await assert.rejects(list,/refund_order_unavailable/);
 const second=await request(1001,20000);assert.equal(second.baseline_refunded_minor,10000);
 await observe(second,"rfnd_second");await finish(second,null);
 assert.equal(await hold(),false);
 assert.equal(await call("select corrected_commission_minor v from private.finance_v2_refund_commission_adjustments order by revision desc limit 1"),0);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refund_completions"),2);
 assert.equal(await call("select count(*)::int v from private.finance_v2_refunds"),2);
 assert.equal(new Date(await call("select retained_end v from private.finance_v2_refund_access_adjustments order by revision desc limit 1")).toISOString(),new Date(start).toISOString());
 assert.equal(new Date(await call("select expires_at v from private.finance_v2_settlements where order_id=$1",[id(10)])).toISOString(),new Date(end).toISOString());
 for(const role of ["anon","authenticated","service_role"])assert.equal(await call("select has_function_privilege($1,'private.finance_v2_finalize_refund(uuid,timestamptz,integer,integer,text,text)','execute') v",[role]),false);
 }finally{await db.close();}
});
