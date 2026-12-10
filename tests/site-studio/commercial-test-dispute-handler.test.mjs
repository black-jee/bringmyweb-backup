import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {createCommercialTestDisputeHandler} from "../../supabase/functions/_shared/commercial-test-dispute-handler.mjs";
const url="https://vctyqqzedytovfsayqae.supabase.co";
const config={enabled:true,mode:"test",accountId:"acc_fixture",keyId:"rzp_test_fixture",keySecret:"test-key",webhookSecret:"test-hook"};
const now=Date.parse("2026-01-01T00:00:00Z");
const payment={entity:"payment",id:"pay_fixture",order_id:"order_fixture",currency:"INR",amount:39900,captured:true,status:"captured"};
const dispute={entity:"dispute",id:"disp_fixture",payment_id:payment.id,currency:"INR",amount:10000,amount_deducted:0,status:"open"};
const order={entity:"order",id:payment.order_id,currency:"INR",amount:39900,amount_paid:39900,status:"paid"};
const envelope={entity:"event",account_id:config.accountId,event:"payment.dispute.created",created_at:now/1000-30,payload:{payment:{entity:payment},dispute:{entity:dispute}}};
function fixture(options={}){
 const raw=JSON.stringify(envelope);
 const signature=createHmac("sha256",config.webhookSecret).update(raw).digest("hex");
 const calls=[];
 const fetchImpl=async(target,init)=>{
   calls.push({target,init});
   if(target.startsWith("https://api.razorpay.com/v1/")){
     assert.equal(init.method,"GET");
     assert.equal(init.headers.Authorization,"Basic "+btoa(config.keyId+":"+config.keySecret));
     assert.equal(init.headers.apikey,undefined);
     const data={"payments/pay_fixture":payment,"orders/order_fixture":order,"disputes/disp_fixture":dispute}[target.split("/v1/")[1]];
     return {ok:!!data&&!options.providerDown,json:async()=>data};
   }
   assert.equal(target,url+"/rest/v1/rpc/commercial_test_ingest_verified_dispute");
   assert.equal(init.method,"POST");
   assert.equal(init.headers.apikey,"synthetic-service");
   assert.equal(init.headers.Authorization,"Bearer synthetic-service");
   const evidence=JSON.parse(init.body);
   assert.equal(evidence.p_event,"sha256:"+evidence.p_hash);
   assert.equal(evidence.p_payment,payment.id);
   assert.equal(evidence.p_mode,"test");
   assert.equal(init.redirect,"error");
   if(options.dbThrow)throw Error("synthetic private error with secret");
   return {ok:!options.dbDown,json:async()=>options.dbResult??{recorded:true,duplicate:false,financial_hold_required:true}};
 };
 const handler=createCommercialTestDisputeHandler({config,projectUrl:url,serviceKey:"synthetic-service",fetchImpl,now:()=>now,...options.handler});
 const request=(override={})=>new Request(url+"/functions/v1/razorpay-commercial-test-dispute-webhook",{method:"POST",body:raw,headers:{"x-razorpay-signature":signature,"x-razorpay-event-id":"evt_fixture"},...override});
 return {handler,request,calls};
}
test("verified webhook records exactly one RPC after three provider reads",async()=>{
 const {handler,request,calls}=fixture();const response=await handler(request());
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:"recorded"});
 assert.equal(calls.length,4);assert.ok(calls.slice(0,3).every(x=>x.target.startsWith("https://api.razorpay.com/")));
 assert.equal(response.headers.get("cache-control"),"no-store");
});
test("duplicate delivery acknowledged only after database confirmation",async()=>{
 const {handler,request}=fixture({dbResult:{recorded:true,duplicate:true,financial_hold_required:true}});
 assert.deepEqual(await (await handler(request())).json(),{status:"duplicate"});
});
for(const [label,handlerOptions] of [
 ["other project",{projectUrl:"https://gttcbcmwibafbvkebhhh.supabase.co"}],
 ["untrusted URL",{projectUrl:"https://example.invalid"}],
 ["disabled",{config:{...config,enabled:false}}],
 ["live",{config:{...config,mode:"live"}}],
 ["missing key",{serviceKey:""}]
])test(label+" fails closed without network",async()=>{
 const {handler,request,calls}=fixture({handler:handlerOptions});assert.equal((await handler(request())).status,503);assert.equal(calls.length,0);
});
test("non-POST does not read provider",async()=>{
 const {handler,calls}=fixture();assert.equal((await handler(new Request(url))).status,405);assert.equal(calls.length,0);
});
test("tampered signature never reaches provider or RPC",async()=>{
 const {handler,request,calls}=fixture();assert.equal((await handler(request({headers:{"x-razorpay-signature":"0".repeat(64),"x-razorpay-event-id":"evt_fixture"}}))).status,401);assert.equal(calls.length,0);
});
test("oversized declared body rejected",async()=>{
 const {handler,request,calls}=fixture();assert.equal((await handler(request({headers:{"content-length":"262145"}}))).status,413);assert.equal(calls.length,0);
});
test("oversized actual body rejected with no declared length",async()=>{
 const {handler,request,calls}=fixture();assert.equal((await handler(request({body:"x".repeat(262145)}))).status,413);assert.equal(calls.length,0);
});
test("provider outage never records evidence",async()=>{
 const {handler,request,calls}=fixture({providerDown:true});assert.equal((await handler(request())).status,503);assert.equal(calls.length,3);
});
for(const [label,options] of [
 ["database unavailable",{dbDown:true}],
 ["database exception",{dbThrow:true}],
 ["database false result",{dbResult:{recorded:false}}],
 ["database missing hold",{dbResult:{recorded:true,duplicate:false}}],
 ["database missing duplicate flag",{dbResult:{recorded:true,financial_hold_required:true}}]
])test(label+" never acknowledges success or leaks details",async()=>{
 const {handler,request,calls}=fixture(options);const response=await handler(request());assert.equal(response.status,503);
 assert.equal(calls.length,4);assert.doesNotMatch(await response.text(),/secret|synthetic|fixture/);
});
