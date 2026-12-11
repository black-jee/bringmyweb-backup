import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const read=(path:string)=>Deno.readTextFile(new URL(path,import.meta.url));
Deno.test("refund validity projection retains independent payments and rejects stale or unauthorized adjustments",async()=>{
 const db=new PGlite();
 try{
 await db.exec(await read("./fixtures/finance-v2-site-scoped-integration-schema.sql"));
 await db.exec(`alter table private.finance_v2_orders add primary key(id);
 create table private.finance_v2_refunds(order_id uuid,amount_minor integer);
 create table private.finance_v2_commission_cost_reviews(order_id uuid,revision integer,captured_minor integer,rate_bps integer,commission_minor bigint,primary key(order_id,revision));
 create table private.finance_v2_test_payout_receipts(order_id uuid primary key,amount_minor bigint);`);
 for(const file of ["intake","commission","access","publication-gate"])await db.exec(await read("../../supabase/proposals/finance-v2-refund-"+file+"-draft.sql"));
 const q=(s:string,p:unknown[]=[])=>db.query(s,p);
 const call=async(s:string,p:unknown[]=[]) => (await db.query<{v:any}>(s,p)).rows[0].v;
 const actor=(n:number,mfa="yes")=>q("select set_config('fixture.actor',$1,false),set_config('fixture.mfa',$2,false)",[id(n),mfa]);
 const start="2026-12-01T00:00:00Z",end="2026-12-31T00:00:00Z",next="2027-01-30T00:00:00Z";
 for(const [n,project,from,to] of [[10,100,start,end],[11,100,end,next],[12,101,start,end]] as const){
  await q("insert into private.finance_v2_orders(id,account_id,project_id,package_id,amount_minor,currency,payment_mode,duration_days,status) values($1,$2,$3,'tpl_biostudio_v1',30000,'INR','test',30,'fulfilled')",[id(n),id(2),id(project)]);
  await q("insert into private.finance_v2_captures(order_id,amount_minor,currency,provider_order_id,recorded_at) values($1,30000,'INR','order_'||$1::uuid::text,'2026-12-01T00:00:00Z')",[id(n)]);
  await q("insert into private.finance_v2_provider_orders(order_id,provider_order_id,status) values($1,'order_'||$1::uuid::text,'captured')",[id(n)]);
  await q("insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,starts_at,expires_at,coverage_starts_at,fulfilled_at) values($1,$2,$3,'tpl_biostudio_v1',$4,$5,$6,$6)",[id(n),id(2),id(project),from,to,start]);
 }
 const intervals=(project=100,owner=2)=>call("select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at),'[]'::jsonb) v from private.finance_v2_refund_paid_intervals($1,$2)x",[id(owner),id(project)]);
 const decide=(n:number,rev:number,total:number,retained:string)=>call("select private.finance_v2_decide_refund_access($1,$2,$3,$4,'Verified service adjustment') v",[id(n),rev,total,retained]);
 const add=(n:number,a:number)=>q("insert into private.finance_v2_refunds values($1,$2)",[id(n),a]);
 const asIso=(v:string)=>new Date(v).toISOString();
 const access=(at:string,project=100,pkg="tpl_biostudio_v1")=>call("select private.finance_v2_refund_publication_gate($1,$2,$3,$4) v",[id(2),id(project),pkg,at]);
 const before=await intervals();assert.equal(before.length,2);
 assert.deepEqual(await intervals(100,3),[]);
 await add(11,30000);
 assert.equal(await access("2026-12-20T00:00:00Z"),true);
 assert.equal(await access("2027-01-10T00:00:00Z"),false);
 assert.equal(await access("2026-12-20T00:00:00Z",100,"wrong_package"),false);
 assert.equal(await access("2026-12-20T00:00:00Z",101),true);
 const after=await intervals();assert.equal(asIso(after[0].retained_end),asIso(end));assert.equal(asIso(after[1].retained_end),asIso(end));assert.equal(after[1].review_required,false);
 assert.equal(asIso((await intervals(101))[0].retained_end),asIso(end));
 await add(10,10000);assert.equal((await intervals())[0].retained_end,null);assert.equal((await intervals())[0].review_required,true);
 await actor(2);await assert.rejects(()=>decide(10,0,10000,"2026-12-21T00:00:00Z"),/finance_v2_owner_mfa_required/);
 await actor(1);await assert.rejects(()=>decide(10,0,9000,"2026-12-21T00:00:00Z"),/refund_access_evidence_changed/);
 await assert.rejects(()=>decide(11,0,30000,next),/refund_access_end_invalid/);
 const result=await decide(10,0,10000,"2026-12-21T00:00:00Z");assert.equal(result.revision,1);
 assert.equal((await decide(10,0,10000,"2026-12-21T00:00:00Z")).duplicate,true);
 assert.equal(asIso((await intervals())[0].retained_end),asIso("2026-12-21T00:00:00Z"));
 assert.equal(await access("2026-12-20T00:00:00Z"),true);
 assert.equal(await access("2026-12-21T00:00:00Z"),false);
 await add(10,5000);assert.equal((await intervals())[0].review_required,true);
 await assert.rejects(()=>decide(10,1,15000,"2026-12-25T00:00:00Z"),/refund_access_regression/);
 await decide(10,1,15000,"2026-12-16T00:00:00Z");
 assert.equal(asIso((await intervals())[0].retained_end),asIso("2026-12-16T00:00:00Z"));
 await add(10,15000);
 assert.equal(await access("2026-12-05T00:00:00Z"),false);assert.equal(asIso((await intervals())[0].retained_end),asIso(start));
 assert.equal(asIso(await call("select expires_at v from private.finance_v2_settlements where order_id=$1",[id(10)])),asIso(end));
 assert.equal(asIso((await intervals(101))[0].retained_end),asIso(end));
 await assert.rejects(()=>q("delete from private.finance_v2_refund_access_adjustments"),/refund_commission_history_immutable/);
 for(const role of ["anon","authenticated","service_role"])assert.equal(await call("select has_function_privilege($1,'private.finance_v2_decide_refund_access(uuid,integer,bigint,timestamptz,text)','execute') v",[role]),false);
 }finally{await db.close();}
});
