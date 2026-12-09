import test from "node:test";
import assert from "node:assert/strict";
import {parseCommercialUpgradeReviewRequest,runCommercialUpgradeReview} from "../../supabase/functions/_shared/commercial-test-upgrade-review-bridge.js";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const now=()=>1796800000000;
const expected=[{provider_order_id:"order_source",provider_payment_id:"pay_source",captured_minor:39900,currency:"INR"},{provider_order_id:"order_upgrade",provider_payment_id:"pay_upgrade",captured_minor:30000,currency:"INR"}];
const job={job_id:id(2),reservation_id:id(1),expected_payments:expected,expires_at:new Date(now()+120000).toISOString(),settlement_authorized:false};
const result={recorded:true,duplicate:false,job_id:id(2),clearance_id:id(3),settlement_authorized:false};
const ok=body=>({ok:true,status:200,body});
const collection=items=>ok({entity:"collection",count:items.length,items});
const payment=e=>({entity:"payment",id:e.provider_payment_id,order_id:e.provider_order_id,amount:e.captured_minor,currency:"INR",captured:true,status:"captured",amount_refunded:0,refund_status:null,created_at:1796799901,contact:"PRIVATE PHONE",email:"PRIVATE EMAIL",card:{number:"PRIVATE CARD"}});
const order=e=>({entity:"order",id:e.provider_order_id,amount:e.captured_minor,amount_paid:e.captured_minor,amount_due:0,currency:"INR",status:"paid",attempts:1,created_at:1796799900,notes:{secret:"PRIVATE NOTES"}});
function make(overrides={}){
 const calls=[],hashed=[],records=[];
 const args={reservationId:id(1),prepareReview:async r=>{assert.equal(r,id(1));calls.push("prepare");return job;},
 providerGet:async path=>{calls.push(path);if(path.startsWith("disputes?")||path.includes("/refunds?"))return collection([]);
 for(const e of expected){if(path==="payments/"+e.provider_payment_id)return ok(payment(e));if(path==="orders/"+e.provider_order_id)return ok(order(e));if(path==="orders/"+e.provider_order_id+"/payments")return collection([payment(e)]);}
 throw Error("unexpected route");},
 recordReview:async payload=>{calls.push("record");records.push(payload);return result;},now,
 digest:async s=>{hashed.push(s);return "a".repeat(64)},...overrides};
 return {args,calls,hashed,records};
}
test("accepts only reservation UUID, not financial facts",()=>{
 assert.equal(parseCommercialUpgradeReviewRequest({reservationId:id(1)}),id(1));
 for(const v of [null,[],{}, {reservationId:1},{reservationId:id(1),amount:1},{reservationId:id(1),paymentId:"pay_x"},{reservationId:"other"}])assert.throws(()=>parseCommercialUpgradeReviewRequest(v));
});
test("prepare, independently verify, record once, no activation",async()=>{
 const f=make();const out=await runCommercialUpgradeReview(f.args);
 assert.deepEqual(out,result);assert.equal(f.calls[0],"prepare");assert.equal(f.calls.at(-1),"record");assert.equal(f.records.length,1);
 const p=f.records[0];assert.equal(p.p_job,id(2));assert.equal(p.p_facts.length,2);assert.equal(p.p_trace.length,18);
 assert.equal(p.p_verified_at,new Date(now()).toISOString());
 assert.equal(p.p_trace.filter(x=>x.path==="disputes?count=100&skip=0").length,2);
 assert.equal(p.p_trace.filter(x=>x.path==="payments/pay_source").length,5);
 assert.ok(f.hashed.every(s=>!s.includes("PRIVATE")));
 assert.ok(p.p_trace.every(x=>Object.keys(x).sort().join(",")==="digest,path,status"&&x.digest==="a".repeat(64)));
});
test("reject untrusted database job and never contact provider",async()=>{
 for(const patch of [{job_id:"bad"},{reservation_id:id(9)},{settlement_authorized:true},{expires_at:"bad"},{expires_at:new Date(now()).toISOString()},{expires_at:new Date(now()+120001).toISOString()},{expected_payments:[]}]){const f=make({prepareReview:async()=>({...job,...patch})});await assert.rejects(runCommercialUpgradeReview(f.args));assert.equal(f.calls.length,0);}
});
test("provider or hashing failure cannot record clearance",async()=>{
 for(const overrides of [{providerGet:async()=>({ok:false,status:403,body:null})},{providerGet:async()=>({ok:true,status:201,body:{entity:"collection",count:0,items:[]}})},{digest:async()=>"bad"},{digest:async()=>{throw Error("hash unavailable")}}]){const f=make(overrides);await assert.rejects(runCommercialUpgradeReview(f.args));assert.equal(f.records.length,0);}
});
test("stale job cannot record even after valid preparation",async()=>{
 let n=0;const f=make({now:()=>now()+(n++>=3?120000:0)});await assert.rejects(runCommercialUpgradeReview(f.args));assert.equal(f.records.length,0);
});
test("database acknowledgement is strict and no automatic repeat",async()=>{
 for(const patch of [{recorded:false},{duplicate:"true"},{job_id:id(8)},{clearance_id:"bad"},{settlement_authorized:true}]){let count=0;const f=make({recordReview:async()=>{count++;return {...result,...patch}}});await assert.rejects(runCommercialUpgradeReview(f.args));assert.equal(count,1);}
 let count=0;const f=make({recordReview:async()=>{count++;throw Error("unknown write outcome")}});await assert.rejects(runCommercialUpgradeReview(f.args));assert.equal(count,1);
});
test("exact duplicate acknowledgement remains read-only",async()=>{
 const f=make({recordReview:async()=>({...result,duplicate:true})});assert.equal((await runCommercialUpgradeReview(f.args)).duplicate,true);
});
