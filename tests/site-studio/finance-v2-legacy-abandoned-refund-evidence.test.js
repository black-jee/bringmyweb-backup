import test from "node:test";
import assert from "node:assert/strict";
import {verifyLegacyAbandonedRefundEvidence} from "../../supabase/functions/_shared/finance-v2-legacy-abandoned-refund-evidence-draft.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const target={order_id:id(1),account_id:id(2),project_id:id(3),currency:"INR",amount_minor:30000,provider_order_id:"order_fixture",provider_payment_id:"pay_fixture",receipt:"old_fixed_checkout"};
const timestamp=1700000000;
const order={id:target.provider_order_id,receipt:target.receipt,amount:30000,currency:"INR",status:"paid",amount_paid:30000,amount_due:0,attempts:1,partial_payment:false};
const payment={id:target.provider_payment_id,entity:"payment",order_id:order.id,amount:30000,currency:"INR",status:"refunded",captured:true,amount_refunded:30000,refund_status:"full",created_at:timestamp};
const refunds=[{id:"rfnd_first",entity:"refund",payment_id:payment.id,amount:10000,currency:"INR",status:"processed",created_at:timestamp+1},{id:"rfnd_second",entity:"refund",payment_id:payment.id,amount:20000,currency:"INR",status:"processed",created_at:timestamp+2}];
const collection=items=>({entity:"collection",items,count:items.length});
function setup({config={},scope={},change=(p,b,n)=>b}={}){
 const paths=[],counts={};
 const providerGet=async path=>{paths.push(path);counts[path]=(counts[path]||0)+1;let body;
 if(path==="orders/"+order.id)body=order;
 else if(path==="orders/"+order.id+"/payments")body=collection([payment]);
 else if(path==="payments/"+payment.id)body=payment;
 else if(path==="payments/"+payment.id+"/refunds?count=100&skip=0")body=collection(refunds);
 else if(path.startsWith("refunds/"))body=refunds.find(r=>"refunds/"+r.id===path);
 else throw Error("unexpected provider route");
 body=change(path,structuredClone(body),counts[path]);
 return {ok:body!==null,body};
 };
 return {paths,run:()=>verifyLegacyAbandonedRefundEvidence({target:{...target,...scope},config:{url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret:"fictional",...config},providerGet,now:()=>1700000100000})};
}
test("complete fixed-price late refund evidence is read only and never releases holds",async()=>{
 const s=setup();const v=await s.run();assert.equal(v.complete,true);assert.equal(v.status,"full_refund_observed");assert.equal(v.holdReleaseAvailable,false);assert.equal(v.refundedMinor,30000);assert.equal(v.refunds.length,2);assert.match(v.evidenceHash,/^[a-f0-9]{64}$/);assert.equal(s.paths.filter(p=>p==="orders/"+order.id).length,2);assert.equal(s.paths.filter(p=>p==="refunds/rfnd_first").length,1);
 for(const config of [{mode:"live"},{keyId:"rzp_live_fixture"},{url:"https://wrong.supabase.co"}]){const x=setup({config});assert.equal((await x.run()).complete,false);assert.equal(x.paths.length,0);}
});
test("partial, pending, ambiguous, mismatched or changing provider evidence is never complete",async()=>{
 const variants=[
 (p,b)=>p==="orders/"+order.id?{...b,receipt:"wrong"}:b,
 (p,b)=>p==="orders/"+order.id+"/payments"?collection([{...payment,amount_refunded:10000,refund_status:"partial"}]):b,
 (p,b)=>p==="orders/"+order.id+"/payments"?collection([payment,{...payment,id:"pay_competing",status:"authorized",captured:false}]):b,
 (p,b)=>p.includes("/refunds?")?collection([refunds[0],{...refunds[1],status:"pending"}]):b,
 (p,b)=>p==="refunds/rfnd_second"?{...b,amount:19999}:b,
 (p,b,n)=>p.includes("/refunds?")&&n===2?collection([refunds[0],{...refunds[1],id:"rfnd_changed"}]):b,
 (p,b)=>p==="refunds/rfnd_first"?null:b
 ];
 for(const change of variants){const v=await setup({change}).run();assert.equal(v.complete,false);assert.equal(v.holdReleaseAvailable,false);}
});
