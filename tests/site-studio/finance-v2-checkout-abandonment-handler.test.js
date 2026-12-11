import test from "node:test";
import assert from "node:assert/strict";
import {abandonVerifiedCheckout} from "../../supabase/functions/_shared/finance-v2-checkout-abandonment-handler-draft.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const target={target:"Testing001",mode:"test",order_id:id(1),account_id:id(2),project_id:id(3),currency:"INR",amount_minor:4900,provider_order_id:"order_fixture",receipt:"fv2_"+id(1).replaceAll("-","")};
const order={id:target.provider_order_id,receipt:target.receipt,amount:4900,currency:"INR",status:"created",amount_paid:0,amount_due:4900,attempts:0,partial_payment:false};
const empty={items:[],count:0};
function setup({config={},body={},lookup={data:target},responses=[order,empty,order,empty],saved={data:{order_id:id(1),project_id:id(3),abandoned:true,provider_cancelled:false}}}={}){
 const calls=[],writes=[],reads=[];
 const input={body:{action:"abandon-verified-checkout",orderRecordId:id(1),...body},config:{url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret:"fictional",closureFlag:"true",...config},userClient:{async rpc(name,args){calls.push({name,args});return lookup;}},admin:{async rpc(name,args){writes.push({name,args});return saved;}},get:async url=>{reads.push(url);const value=responses[reads.length-1];if(!value)throw Error("missing response");return value;}};
 return {run:()=>abandonVerifiedCheckout(input),calls,writes,reads};
}
test("closure demands exact test lane, owner target, consistent fresh read-only evidence and confirmed local result",async()=>{
 const s=setup();assert.deepEqual((await s.run()).body,{target:"Testing001",mode:"test",orderRecordId:id(1),abandoned:true,providerCancelled:false});assert.equal(s.reads.length,4);assert.equal(s.writes.length,1);assert.equal(s.writes[0].name,"finance_v2_service_abandon_checkout");assert.equal(s.writes[0].args.p_actor,id(2));assert.match(s.writes[0].args.p_hash,/^[a-f0-9]{64}$/);
 for(const config of [{closureFlag:undefined},{mode:"live"},{url:"https://other.supabase.co"},{keyId:"rzp_live_fixture"}]){const x=setup({config});assert.equal((await x.run()).status,503);assert.equal(x.calls.length,0);assert.equal(x.writes.length,0);}
 const unauthorized=setup({lookup:{error:{code:"42501"}}});assert.equal((await unauthorized.run()).status,403);assert.equal(unauthorized.reads.length,0);
 const wrong=setup({lookup:{data:{...target,order_id:id(9)}}});assert.equal((await wrong.run()).status,409);assert.equal(wrong.writes.length,0);
 const injected=setup({body:{providerId:"order_other"}});assert.equal((await injected.run()).status,400);assert.equal(injected.calls.length,0);
});
test("captured, authorized, inconsistent, partial, and unknown provider evidence never closes checkout",async()=>{
 const failed={id:"pay_failed",order_id:order.id,amount:4900,currency:"INR",status:"failed",captured:false,amount_refunded:0,refund_status:null};
 const attempted={...order,status:"attempted",attempts:1},failedList={items:[failed],count:1};
 const safe=setup({responses:[attempted,failedList,attempted,failedList]});assert.equal((await safe.run()).status,200);
 for(const responses of [[{...order,amount_paid:4900},empty],[{...order,partial_payment:true},empty],[attempted,{count:1,items:[{...failed,status:"authorized"}]}],[attempted,failedList,attempted,{count:1,items:[{...failed,id:"pay_new"}]}],[order,empty,attempted,failedList],[order,{count:1,items:[]}],[attempted,{count:1,items:[{...failed,amount_refunded:100}]}],[]]){
  const x=setup({responses});assert.notEqual((await x.run()).status,200);assert.equal(x.writes.length,0);
 }
 const refused=setup({saved:{error:{code:"42501"}}});assert.equal((await refused.run()).status,409);
});
