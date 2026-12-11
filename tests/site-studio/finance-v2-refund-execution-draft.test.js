import test from "node:test";
import assert from "node:assert/strict";
import {submitFinanceV2RefundDraft} from "../../supabase/functions/_shared/finance-v2-refund-execution-draft.mjs";
const intent={request_id:"00000000-0000-4000-8000-000000000001",order_id:"00000000-0000-4000-8000-000000000002",provider_payment:"pay_fixture",provider_order:"order_fixture",amount_minor:10000,captured_minor:30000,baseline_refunded_minor:0,receipt:"fvr_00000000000040008000000000000001"};
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",executionFlag:"true",keyId:"rzp_test_fixture",keySecret:"fixture"};
function fixture({refunds=[],total=0,wrongOrder=false,timeout=false,wrongReceipt=false}={}){
 const requests=[];let claimed=false;
 const claimSubmission=async requestId=>{assert.equal(requestId,intent.request_id);if(claimed)return {claimed:false};claimed=true;return {claimed:true,request_id:requestId,permit_id:"00000000-0000-4000-8000-000000000009",intent};};
 const providerGet=async path=>path.includes("/refunds?")?{ok:true,body:{entity:"collection",count:refunds.length,items:refunds}}:{ok:true,body:{id:intent.provider_payment,entity:"payment",order_id:wrongOrder?"order_other":intent.provider_order,currency:"INR",amount:30000,amount_refunded:total,captured:true,status:"captured"}};
 const fetchImpl=async(url,options)=>{requests.push({url,options});if(timeout)throw Error("network");return new Response(JSON.stringify({entity:"refund",id:"rfnd_fixture",payment_id:intent.provider_payment,amount:10000,currency:"INR",receipt:wrongReceipt?"wrong":intent.receipt,status:"processed"}),{status:200});};
 return {requests,providerGet,fetchImpl,claimSubmission};
}
test("refund draft posts exact approved amount and deterministic idempotency key, never confirms money from POST",async()=>{
 const f=fixture();
 const r=await submitFinanceV2RefundDraft({intent,config,...f});
 assert.deepEqual(r,{status:"provider_observed",providerRefund:"rfnd_fixture",providerState:"processed",moneyConfirmed:false});
 const {url,options}=f.requests[0];
 assert.equal(url,"https://api.razorpay.com/v1/payments/pay_fixture/refund");assert.equal(options.method,"POST");assert.equal(options.headers["X-Refund-Idempotency"],intent.receipt);assert.deepEqual(JSON.parse(options.body),{amount:10000,speed:"normal",receipt:intent.receipt});
});
test("wrong target, disabled execution, altered approval or wrong provider identity never submits",async()=>{
 for(const [i,c,opts] of [[intent,{...config,mode:"live"},{}],[intent,{...config,executionFlag:"false"},{}],[{...intent,amount_minor:30001},config,{}],[intent,config,{wrongOrder:true}],[intent,config,{total:10000}],[intent,config,{refunds:[{entity:"refund",id:"rfnd_pending",payment_id:"pay_fixture",amount:10000,currency:"INR",status:"pending"}]}]]){
 const f=fixture(opts);assert.equal((await submitFinanceV2RefundDraft({intent:i,config:c,...f})).status,"review_required");assert.equal(f.requests.length,0);
 }
});
test("uncertain response never reports success; repeated invocation cannot submit another refund",async()=>{
 const f=fixture({timeout:true});for(let n=0;n<2;n++)assert.deepEqual(await submitFinanceV2RefundDraft({intent,config,...f}),{status:"review_required",moneyConfirmed:false});
 assert.equal(f.requests.length,1);
 const wrong=fixture({wrongReceipt:true});assert.equal((await submitFinanceV2RefundDraft({intent,config,...wrong})).moneyConfirmed,false);
});

test("missing, denied or inconsistent committed permit prevents provider POST",async()=>{
 for(const claimSubmission of [undefined,async()=>({claimed:false}),async()=>({claimed:true,permit_id:"00000000-0000-4000-8000-000000000009",request_id:intent.request_id,intent:{...intent,amount_minor:1}})]){
 const f=fixture();assert.equal((await submitFinanceV2RefundDraft({intent,config,...f,claimSubmission})).status,"review_required");assert.equal(f.requests.length,0);
 }
});

import {runFinanceV2RefundSubmission} from "../../supabase/functions/_shared/finance-v2-refund-submission-handler-draft.mjs";
test("provider handler accepts only request identity and requires owner-authorized RPCs",async()=>{
 const f=fixture();const calls=[];
 const userClient={rpc:async(name,args)=>{calls.push(name);assert.equal(args.p_request,intent.request_id);return {data:name==="finance_v2_prepare_refund_submission"?intent:await f.claimSubmission(args.p_request)};}};
 const input={body:{action:"submit-refund",requestId:intent.request_id},config:{...config,lane:"true"},userClient,...f};
 assert.equal((await runFinanceV2RefundSubmission({...input,body:{...input.body,amount:100}})).status,400);
 assert.equal((await runFinanceV2RefundSubmission({...input,config:{...input.config,executionFlag:"false"}})).status,503);
 assert.equal(calls.length,0);
 assert.equal((await runFinanceV2RefundSubmission({...input,userClient:{rpc:async()=>({error:{message:"denied"}})}})).status,403);
 assert.equal(f.requests.length,0);
 assert.deepEqual((await runFinanceV2RefundSubmission(input)).body,{requestId:intent.request_id,status:"provider_observed",moneyConfirmed:false});
 assert.deepEqual(calls,["finance_v2_prepare_refund_submission","finance_v2_claim_refund_submission"]);
 assert.equal((await runFinanceV2RefundSubmission(input)).body.status,"review_required");
 assert.equal(f.requests.length,1);
});
