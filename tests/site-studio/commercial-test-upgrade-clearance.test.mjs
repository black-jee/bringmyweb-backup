import test from "node:test";
import assert from "node:assert/strict";
import {reviewCommercialUpgradeProvider} from "../../supabase/functions/_shared/commercial-test-upgrade-clearance.js";
import {requestRazorpayApi} from "../../supabase/functions/_shared/razorpay-provider-core.js";
const now=()=>1796800000000;
const expectedPayments=[{provider_order_id:"order_source",provider_payment_id:"pay_source",captured_minor:39900,currency:"INR"},{provider_order_id:"order_upgrade",provider_payment_id:"pay_upgrade",captured_minor:30000,currency:"INR"}];
const collection=items=>({ok:true,body:{entity:"collection",count:items.length,items}});
const payment=e=>({entity:"payment",id:e.provider_payment_id,order_id:e.provider_order_id,amount:e.captured_minor,currency:"INR",captured:true,status:"captured",amount_refunded:0,refund_status:null,created_at:1796799901});
const order=e=>({entity:"order",id:e.provider_order_id,amount:e.captured_minor,amount_paid:e.captured_minor,amount_due:0,currency:"INR",status:"paid",attempts:1,created_at:1796799900});
const dispute=(id,payment_id="pay_unrelated",status="open")=>({entity:"dispute",id:"disp_"+id,payment_id,status,created_at:1796799950});
function fixture(change){
 const calls=[];
 const providerGet=async path=>{
  calls.push(path);
  let r;
  if(path.startsWith("disputes?"))r=collection([]);
  else for(const e of expectedPayments){
   if(path==="payments/"+e.provider_payment_id)r={ok:true,body:payment(e)};
   if(path==="orders/"+e.provider_order_id)r={ok:true,body:order(e)};
   if(path==="orders/"+e.provider_order_id+"/payments")r=collection([payment(e)]);
   if(path==="payments/"+e.provider_payment_id+"/refunds?count=100&skip=0")r=collection([]);
  }
  if(!r)throw Error("unexpected test route "+path);
  return change?.(path,r,calls)??r;
 };
 return {calls,providerGet};
}
const run=(change,overrides={})=>{const f=fixture(change);return reviewCommercialUpgradeProvider({mode:"test",expectedPayments,providerGet:f.providerGet,now,...overrides});};
test("complete clean provider evidence, only review not authorization",async()=>{
 const f=fixture();const v=await reviewCommercialUpgradeProvider({mode:"test",expectedPayments,providerGet:f.providerGet,now});
 assert.equal(v.review_complete,true);assert.equal(v.settlement_authorized,false);assert.equal(v.clearance_recorded,false);assert.equal(v.requires_atomic_database_revalidation,true);
 assert.deepEqual(v.facts,expectedPayments.map(e=>({...e,mode:"test",refunded_minor:0,pending_refunds:0,open_disputes:0,refund_inventory_complete:true,dispute_inventory_complete:true})));
 assert.equal(f.calls.filter(p=>p.startsWith("disputes?")).length,2);
 assert.equal(f.calls.filter(p=>p==="payments/pay_source").length,5);
});
test("reject live mode, duplicate payment/order, wrong currency and malformed amount",async()=>{
 for(const options of [{mode:"live"},{expectedPayments:[expectedPayments[0],expectedPayments[0]]},{expectedPayments:[expectedPayments[0],{...expectedPayments[1],provider_order_id:"order_source"}]},{expectedPayments:[expectedPayments[0],{...expectedPayments[1],currency:"USD"}]},{expectedPayments:[expectedPayments[0],{...expectedPayments[1],captured_minor:"30000"}]}])await assert.rejects(run(null,options),/commercial_upgrade_provider_request_invalid/);
});
test("reject provider payment identity, money, refund and capture mismatches",async()=>{
 for(const patch of [{id:"pay_other"},{order_id:"order_other"},{amount:1},{currency:"USD"},{status:"authorized"},{captured:false},{amount_refunded:1},{refund_status:"partial"},{created_at:1796800001},{entity:"order"}])
 await assert.rejects(run((p,r)=>p==="payments/pay_source"?{ok:true,body:{...r.body,...patch}}:r));
});
test("reject wrong order or ambiguous payment attempts",async()=>{
 for(const patch of [{id:"order_wrong"},{amount_paid:1},{amount_due:1},{status:"attempted"},{attempts:2},{currency:"USD"}])await assert.rejects(run((p,r)=>p==="orders/order_source"?{ok:true,body:{...r.body,...patch}}:r));
 await assert.rejects(run((p,r)=>p==="orders/order_source/payments"?collection([payment(expectedPayments[0]),payment(expectedPayments[0])]):r));
 await assert.rejects(run((p,r)=>p==="orders/order_source/payments"?collection([]):r));
});
test("reject pending, processed or incomplete refunds",async()=>{
 for(const status of ["pending","processed"])await assert.rejects(run((p,r)=>p.includes("/refunds?")?collection([{entity:"refund",id:"rfnd_one",payment_id:p.includes("pay_source")?"pay_source":"pay_upgrade",currency:"INR",amount:10,status}]):r));
 await assert.rejects(run((p,r)=>p.includes("/refunds?")?{ok:false,body:null}:r));
});
test("all dispute states require manual review, for source or difference",async()=>{
 for(const id of ["pay_source","pay_upgrade"])for(const state of ["open","under_review","lost","won","closed"])await assert.rejects(run((p,r)=>p.startsWith("disputes?")?collection([dispute("target",id,state)]):r));
});
test("reject malformed, failed, duplicated or changing dispute inventory",async()=>{
 await assert.rejects(run((p,r)=>p.startsWith("disputes?")?{ok:false,body:null}:r));
 await assert.rejects(run((p,r)=>p.startsWith("disputes?")?collection([dispute("x"),dispute("x")]):r));
 await assert.rejects(run((p,r)=>p.startsWith("disputes?")?collection([{...dispute("x"),status:"unknown"}]):r));
 await assert.rejects(run((p,r,c)=>p.startsWith("disputes?")&&c.filter(x=>x.startsWith("disputes?")).length===2?collection([dispute("new")]):r));
});
test("bounded dispute pages: full page without terminal page blocks",async()=>{
 const page=Array.from({length:100},(_,i)=>dispute(String(i)));
 await assert.rejects(run((p,r)=>p.startsWith("disputes?")?collection(page):r,{maxDisputePages:1}));
 const v=await run((p,r)=>p==="disputes?count=100&skip=0"?collection(page):r,{maxDisputePages:2});assert.equal(v.review_complete,true);
});
test("late payment change or overlong evidence window blocks",async()=>{
 await assert.rejects(run((p,r,c)=>p==="payments/pay_source"&&c.filter(x=>x===p).length===5?{ok:true,body:{...r.body,amount_refunded:1}}:r));
 let i=0;await assert.rejects(run(null,{now:()=>now()+(i++>0?91000:0)}));
});
test("dispute transport accepts only bounded read-only Test Mode paths",async()=>{
 const calls=[];const fetchImpl=async(url,init)=>{calls.push({url,init});return {ok:true,status:200,json:async()=>({entity:"collection",count:0,items:[]})}};
 const options={keyId:"rzp_test_fake",keySecret:"fake",mode:"test",fetchImpl};
 await requestRazorpayApi({...options,path:"disputes?count=100&skip=100"});
 assert.equal(calls[0].url,"https://api.razorpay.com/v1/disputes?count=100&skip=100");assert.equal(calls[0].init.method,"GET");
 for(const patch of [{mode:"live",keyId:"rzp_live_fake"},{path:"disputes?count=101&skip=0"},{path:"disputes?count=100&skip=1"},{path:"disputes?count=100&skip=1000"},{path:"disputes?count=100&skip=0&expand[]=payment"},{method:"POST"},{body:{}}])await assert.rejects(requestRazorpayApi({...options,path:"disputes?count=100&skip=0",...patch}),/razorpay_api_path_not_allowed/);
 assert.equal(calls.length,1);
});
