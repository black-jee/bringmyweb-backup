import test from "node:test";
import assert from "node:assert/strict";
import {runFinanceV2RefundRecovery} from "../../supabase/functions/_shared/finance-v2-refund-recovery-handler-draft.mjs";
const intent={request_id:"00000000-0000-4000-8000-000000000001",order_id:"00000000-0000-4000-8000-000000000002",provider_payment:"pay_fixture",provider_order:"order_fixture",amount_minor:10000,captured_minor:30000,baseline_refunded_minor:0,receipt:"fvr_00000000000040008000000000000001"};
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",recoveryFlag:"true",keyId:"rzp_test_fixture",keySecret:"fixture"};
function fixture({wrongReceipt=false,duplicateReceipt=false,pending=false,changedDetail=false,denied=false}={}){
 const gets=[],writes=[];
 const refund={entity:"refund",id:"rfnd_fixture",payment_id:intent.provider_payment,amount:10000,currency:"INR",receipt:wrongReceipt?"wrong":intent.receipt,status:pending?"pending":"processed",created_at:1760000000};
 const payment={entity:"payment",id:intent.provider_payment,order_id:intent.provider_order,amount:30000,currency:"INR",amount_refunded:pending?0:duplicateReceipt?20000:10000,captured:true,status:"captured",created_at:1759999999};
 const providerGet=async path=>{gets.push(path);return {ok:true,body:path.startsWith("refunds/")?{...refund,receipt:changedDetail?"different":refund.receipt}:path.includes("/refunds?")?{entity:"collection",count:duplicateReceipt?2:1,items:duplicateReceipt?[refund,{...refund,id:"rfnd_other"}]:[refund]}:payment};};
 const userClient={rpc:async(name,args)=>{assert.equal(name,"finance_v2_refund_recovery_target");assert.equal(args.p_request,intent.request_id);return denied?{error:{message:"denied"}}:{data:intent};}};
 const admin={rpc:async(name,args)=>{writes.push({name,args});return {data:{recorded:true,duplicate:writes.length>1,order_id:intent.order_id,status:"reconciling"}};}};
 return {gets,writes,providerGet,userClient,admin};
}
const input={body:{action:"recover-refund",requestId:intent.request_id},config};
test("lost submission response recovered by exact receipt and independent refund/payment GETs",async()=>{
 const f=fixture();
 for(let n=0;n<2;n++)assert.deepEqual((await runFinanceV2RefundRecovery({...input,...f})).body,{requestId:intent.request_id,status:"reconciling",providerProcessed:true,moneyConfirmed:false});
 assert.equal(f.writes.length,2);assert.deepEqual(f.writes[0],f.writes[1]);assert.equal(f.writes[0].name,"finance_v2_record_refund_recovery");assert.equal(f.writes[0].args.p_receipt,intent.receipt);assert.match(f.writes[0].args.p_hash,/^[a-f0-9]{64}$/);
 assert.ok(f.gets.includes("refunds/rfnd_fixture"));
});
test("ambiguous, pending or conflicting evidence never writes financial records",async()=>{
 for(const options of [{wrongReceipt:true},{duplicateReceipt:true},{pending:true},{changedDetail:true}]){const f=fixture(options);assert.equal((await runFinanceV2RefundRecovery({...input,...f})).body.status,"review_required");assert.equal(f.writes.length,0);}
});
test("disabled recovery, unauthorized owner and extra browser amounts are rejected",async()=>{
 const f=fixture({denied:true});
 assert.equal((await runFinanceV2RefundRecovery({...input,...f})).status,403);
 assert.equal((await runFinanceV2RefundRecovery({...input,...f,config:{...config,recoveryFlag:"false"}})).status,503);
 assert.equal((await runFinanceV2RefundRecovery({...input,...f,body:{...input.body,amount:100}})).status,400);
 assert.equal(f.gets.length,0);assert.equal(f.writes.length,0);
});
