import test from "node:test";
import assert from "node:assert/strict";
import {routeFinanceV2PaidEvent} from "../../supabase/functions/_shared/finance-v2-paid-webhook-router.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret:"fixture",submitFlag:"false"};
const event={orderId:"order_fixture",paymentId:"pay_fixture",amountPaise:2900,currency:"INR"};
const receipt="fv2_"+id(1).replaceAll("-","");
function fixture({unmatched=false,lookupError=false,wrongPayment=false,wrongProvider=false,unknown=false,pending=false,refunded=false,malformedRefund=false,regressedRefund=false,competing=false}={}){
 const calls=[],requests=[];
 const payment={id:wrongPayment?"pay_other":"pay_fixture",order_id:"order_fixture",amount:2900,currency:"INR",status:"captured",captured:true,created_at:1796970000,amount_refunded:0,refund_status:null};
 if(refunded||malformedRefund||regressedRefund)Object.assign(payment,{status:"refunded",amount_refunded:malformedRefund?100:2900,refund_status:"full"});
 const provider={id:"order_fixture",receipt,amount:2900,amount_paid:2900,amount_due:0,currency:"INR",status:"paid",attempts:competing?2:1};
 const items=[payment,...(competing?[{...payment,id:"pay_competing",status:"authorized",captured:false,amount_refunded:0,refund_status:null}]:[])];
 const admin={async rpc(name,args){calls.push({name,args});
 if(name==="finance_v2_service_webhook_context")return lookupError?{error:{message:"unavailable"}}:{data:unmatched?{matched:false}:{matched:true,actor:id(2),order_id:id(1),project_id:id(3),status:unknown?"provider_unknown":"created",provider_order_id:unknown?null:wrongProvider?"order_other":"order_fixture",receipt,amount_minor:2900,currency:"INR",payment_mode:"test",duration_days:7,resume_allowed:false}};
 if(name==="finance_v2_attach_provider")return {data:true};
 if(name==="finance_v2_record_capture")return {data:{recorded:true,publication_pending:true}};
 if(name==="finance_v2_record_provider_review")return {data:true};
 if(name==="finance_v2_legacy_provider_anchor")return {data:{required:false}};
 if(name==="finance_v2_fulfill")return pending?{error:{message:"draft changed"}}:{data:{order_id:id(1),project_id:id(3),applied:true,expires_at:"2026-12-18T00:00:00Z"}};
 throw Error(name);
 }};
 const request=async(path,method)=>{requests.push({path,method});assert.equal(method,"GET");
 if(path==="orders?count=100&receipt="+receipt)return {ok:true,body:{count:1,items:[provider]}};
 if(path==="orders/order_fixture")return {ok:true,body:provider};
 if(path==="orders/order_fixture/payments")return {ok:true,body:{count:items.length,items}};
 if(path==="payments/"+payment.id)return {ok:true,body:regressedRefund?{...payment,status:"captured",amount_refunded:0,refund_status:null}:payment};
 throw Error(path);
 };
 return {calls,requests,admin,request};
}
test("verified Finance V2 paid webhook uses independent GET evidence and no new checkout",async()=>{
 for(const unknown of [false,true]){
 const f=fixture({unknown});
 const r=await routeFinanceV2PaidEvent({event,receipt,config,...f});
 assert.deepEqual(r,{status:200,body:{ok:true,evidenceRecorded:true,fulfilled:true}});
 assert.equal(f.calls.filter(x=>x.name==="finance_v2_record_capture").length,1);
 assert.equal(f.calls.find(x=>x.name==="finance_v2_record_capture").args.p_payment,event.paymentId);
 assert.equal(f.calls.filter(x=>x.name==="finance_v2_attach_provider").length,unknown?1:0);
 assert.ok(f.requests.every(x=>x.method==="GET"));
 }
});
test("durable capture is acknowledged even when fulfillment is pending",async()=>{
 const f=fixture({pending:true});const r=await routeFinanceV2PaidEvent({event,receipt,config,...f});
 assert.deepEqual(r,{status:200,body:{ok:true,evidenceRecorded:true,fulfilled:false}});
});
test("only positively unmatched legacy order falls through, conflicts and unavailable lookups fail closed",async()=>{
 for(const options of [{lookupError:true},{wrongPayment:true},{wrongProvider:true},{unmatched:true}]){
 const f=fixture(options);const r=await routeFinanceV2PaidEvent({event,receipt,config,...f});
 assert.equal(r.status,503);assert.equal(f.calls.some(x=>x.name==="finance_v2_record_capture"),false);
 }
 const f=fixture({unmatched:true});assert.equal(await routeFinanceV2PaidEvent({event,receipt:"old_receipt",config,...f}),null);
 assert.equal(f.requests.length,0);
});
test("webhook cannot cross environments or accept wrong amounts",async()=>{
 const f=fixture();assert.equal((await routeFinanceV2PaidEvent({event,receipt,config:{...config,url:"https://other.supabase.co"},...f})).status,503);
 assert.equal(f.calls.length,0);
 assert.equal((await routeFinanceV2PaidEvent({event:{...event,amountPaise:3000},receipt,config,...f})).status,503);
 assert.equal(f.requests.length,0);
});

test("a fully refunded late paid webhook preserves original capture hash and never fulfills",async()=>{
 const original=fixture();await routeFinanceV2PaidEvent({event,receipt,config,...original});
 for(const competing of [false,true]){
  const f=fixture({refunded:true,competing});
  const r=await routeFinanceV2PaidEvent({event,receipt,config,...f});
  assert.deepEqual(r,{status:200,body:{ok:true,evidenceRecorded:true,fulfilled:false}});
  const record=f.calls.find(x=>x.name==="finance_v2_record_capture");
  assert.equal(record.args.p_hash,original.calls.find(x=>x.name==="finance_v2_record_capture").args.p_hash);
  assert.equal(f.calls.some(x=>x.name==="finance_v2_fulfill"),false);
  assert.deepEqual(f.calls.filter(x=>x.name==="finance_v2_record_provider_review").map(x=>x.args.p_reason),competing?["competing_attempt","refund_reported"]:["refund_reported"]);
 }
});
test("inconsistent refunded evidence stays unresolved",async()=>{
 for(const options of [{malformedRefund:true},{regressedRefund:true}]){
  const f=fixture(options);assert.equal((await routeFinanceV2PaidEvent({event,receipt,config,...f})).status,503);
  assert.equal(f.calls.some(x=>x.name==="finance_v2_record_capture"),false);
  assert.equal(f.calls.some(x=>x.name==="finance_v2_fulfill"),false);
 }
});
