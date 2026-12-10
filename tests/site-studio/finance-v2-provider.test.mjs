import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {runFinanceV2Provider,parseFinanceV2Request} from "../../supabase/functions/_shared/finance-v2-provider.mjs";
const id="00000000-0000-4000-8000-000000000001",actor="00000000-0000-4000-8000-000000000002",receipt="fv2_"+id.replaceAll("-",""),keySecret="fixture_only";
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret,submitFlag:"true"};
const base={order_id:id,payment_mode:"test",currency:"INR",amount_minor:25000,receipt,status:"requesting",provider_order_id:null,claimed:true,project_id:"00000000-0000-4000-8000-000000000003"};
const provider={id:"order_fixture",receipt,amount:25000,currency:"INR",status:"created",amount_paid:0,amount_due:25000};
const payment={id:"pay_fixture",order_id:provider.id,amount:25000,currency:"INR",status:"captured",captured:true,created_at:1796889600};
function fixture(overrides={}){
 const calls=[],requests=[];
 const admin={async rpc(name,args){calls.push({name,args});if(name==="finance_v2_claim_provider")return {data:{...base,...overrides.claim}};if(name==="finance_v2_record_capture")return {data:{recorded:true,publication_pending:true}};if(name==="finance_v2_fulfill")return overrides.fulfillment||{error:{message:"finance_v2_fulfillment_closed"}};return {data:true};}};
 const userClient={async rpc(name,args){calls.push({name,args});return {data:{...base,status:"created",provider_order_id:provider.id,...overrides.context}};}};
 const request=async(path,method,body)=>{requests.push({path,method,body});if(overrides.request)return overrides.request(path,method,body);if(method==="POST")return {ok:true,body:provider};if(path.endsWith("/payments"))return {ok:true,body:{count:1,items:[payment]}};if(path.startsWith("payments/"))return {ok:true,body:payment};return {ok:true,body:{...provider,status:"paid",amount_paid:25000,amount_due:0}};};
 return {calls,requests,run:(body={action:"submit",orderRecordId:id},cfg=config)=>runFinanceV2Provider({body,actor,config:cfg,userClient,admin,request})};
}
test("request rejects browser-supplied prices and unknown fields",()=>{assert.throws(()=>parseFinanceV2Request({action:"submit",orderRecordId:id,amount:1}));});
test("wrong project, Live Mode and disabled flag never reach provider",async()=>{for(const cfg of [{...config,url:"https://other.supabase.co"},{...config,mode:"live"},{...config,submitFlag:"false"}]){const f=fixture();assert.equal((await f.run(undefined,cfg)).status,503);assert.equal(f.calls.length,0);assert.equal(f.requests.length,0);}});
test("submission claims once and uses exact frozen amount and receipt",async()=>{const f=fixture();const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.amount,25000);assert.deepEqual(f.requests,[{path:"orders",method:"POST",body:{amount:25000,currency:"INR",receipt,partial_payment:false}}]);assert.deepEqual(f.calls.map(x=>x.name),["finance_v2_claim_provider","finance_v2_attach_provider"]);});
test("existing or uncertain claim never posts a second order",async()=>{for(const status of ["requesting","provider_unknown","created","captured"]){const f=fixture({claim:{claimed:false,status}});assert.equal((await f.run()).status,409);assert.equal(f.requests.length,0);}});
test("provider timeout and mismatched amount are retained as uncertainty",async()=>{for(const request of [()=>{throw Error("timeout");},()=>({ok:true,body:{...provider,amount:1}})]){const f=fixture({request});assert.equal((await f.run()).status,409);assert.equal(f.calls.at(-1).name,"finance_v2_provider_unknown");}});
test("invalid signature does not read provider or persist evidence",async()=>{const f=fixture();assert.equal((await f.run({action:"verify",orderRecordId:id,paymentId:payment.id,signature:"a".repeat(64)})).status,401);assert.equal(f.requests.length,0);});
test("signed exact captured payment records evidence without publication claim",async()=>{const f=fixture();const signature=createHmac("sha256",keySecret).update(provider.id+"|"+payment.id).digest("hex");const r=await f.run({action:"verify",orderRecordId:id,paymentId:payment.id,signature});assert.equal(r.status,202);assert.equal(r.body.status,"captured_publication_pending");assert.equal(f.calls.at(-2).name,"finance_v2_record_capture");assert.equal(f.calls.at(-2).args.p_amount,25000);assert.equal(f.calls.at(-1).name,"finance_v2_fulfill");assert.equal(r.body.published,undefined);});
test("check recovers exact capture without callback or duplicate provider POST",async()=>{const f=fixture();assert.equal((await f.run({action:"check",orderRecordId:id})).status,202);assert.ok(f.requests.every(r=>r.method==="GET"));});
test("incorrect amount, partial payment, duplicate captures or unknown order do not record evidence",async()=>{for(const request of [(path)=>({ok:true,body:{...provider,status:"paid",amount_paid:1,amount_due:24999}}),(path)=>path.endsWith("/payments")?{ok:true,body:{count:2,items:[payment,{...payment,id:"pay_other"}]}}:{ok:true,body:{...provider,status:"paid",amount_paid:25000,amount_due:0}},(path)=>path.endsWith("/payments")?{ok:true,body:{count:1,items:[{...payment,amount:1}]}}:{ok:true,body:{...provider,status:"paid",amount_paid:25000,amount_due:0}}]){const f=fixture({request});assert.equal((await f.run({action:"check",orderRecordId:id})).status,409);assert.ok(!f.calls.some(c=>c.name==="finance_v2_record_capture"));}});
test("unpaid order is identified without initiating another provider order",async()=>{const f=fixture({request:()=>({ok:true,body:provider})});const result=await f.run({action:"check",orderRecordId:id});assert.equal(result.body.status,"not_paid");assert.equal(result.body.sameOrder,true);assert.ok(f.requests.every(r=>r.method==="GET"));});

test("verified capture is committed before exact fulfillment response",async()=>{
 const f=fixture({fulfillment:{data:{applied:true,order_id:id,project_id:base.project_id,expires_at:"2027-01-24T00:00:00.000Z"}}});
 const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.status,200);assert.equal(r.body.status,"fulfilled");assert.equal(r.body.evidenceRecorded,true);assert.equal(r.body.alreadyFinalized,false);assert.deepEqual(f.calls.slice(-2).map(x=>x.name),["finance_v2_record_capture","finance_v2_fulfill"]);
});
test("malformed fulfillment or another project cannot claim successful fulfillment",async()=>{
 const f=fixture({fulfillment:{data:{applied:true,order_id:id,project_id:actor,expires_at:"2027-01-24T00:00:00.000Z"}}});const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.status,202);assert.equal(r.body.status,"captured_publication_pending");
});
