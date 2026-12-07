import assert from "node:assert/strict";
import {createHmac,createHash} from "node:crypto";
import {makeHandler} from "./handler.ts";
const secret="isolated-fixture-not-a-live-secret";
const id="12345678-1234-1234-1234-123456789abc";
const env:Record<string,string>={SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",RAZORPAY_MODE:"live",RAZORPAY_LIVE_WEBHOOK_SECRET:secret,SUPABASE_SERVICE_ROLE_KEY:"fixture-only"};
const payload={event:"order.paid",created_at:1796688000,payload:{order:{entity:{id:"order_fixture",status:"paid",amount:30000,amount_paid:30000,currency:"INR"}},payment:{entity:{id:"pay_fixture",order_id:"order_fixture",status:"captured",captured:true,amount:30000,currency:"INR"}}}};
const body=JSON.stringify(payload);
const sign=(raw:string,key=secret)=>createHmac("sha256",key).update(raw).digest("hex");
function request(raw=body,sig=sign(raw),eventId="evt_fixture"){
 return new Request("https://fixture.invalid/webhook",{method:"POST",headers:{"x-razorpay-signature":sig,"x-razorpay-event-id":eventId},body:raw});
}
function fixture(lane:"base"|"upgrade"|"unknown"|"collision"="base",settings:Record<string,string>={},fail?:string){
 const calls:{name:string,args:Record<string,unknown>}[]=[];
 let clients=0,seen=false;
 const context=(l:string)=>({lane:l,internal_order_id:id,amount_minor:30000,currency:"INR"});
 const handler=makeHandler(n=>({...env,...settings})[n],(url,key)=>{
  assert.equal(url,env.SUPABASE_URL);assert.equal(key,env.SUPABASE_SERVICE_ROLE_KEY);clients++;
  return async(name,args)=>{
   calls.push({name,args});
   if(name===fail)return {data:null,error:{code:"55000"}};
   if(name==="classify_site_live_paid_order")return {data:lane==="unknown"?[]:lane==="collision"?[context("base"),context("upgrade")]:[context(lane)],error:null};
   const expectedLane=lane==="upgrade"?"upgrade":"publishing";
   assert.ok(name.includes(expectedLane),"wrong lane RPC");
   const idKey=lane==="upgrade"?"upgrade_order_id":"order_id";
   if(name.startsWith("record_")){
    assert.equal(args.p_provider_order_id,"order_fixture");assert.equal(args.p_provider_payment_id,"pay_fixture");
    assert.equal(args.p_amount_minor,30000);assert.equal(args.p_currency,"INR");
    assert.equal(args.p_payload_sha256,createHash("sha256").update(body).digest("hex"));
    assert.equal(args.p_verification_source,"webhook");assert.equal(args.p_event_id,"evt_fixture");
    if(lane==="upgrade")assert.equal(args.p_upgrade_order_id,id);
    return {data:[{recorded:true,duplicate_event:seen,[idKey]:id}],error:null};
   }
   if(name.startsWith("fulfill_")){assert.equal(args.p_event_id,"evt_fixture");const applied=!seen;seen=true;return {data:[{applied,[idKey]:id,project_id:id}],error:null}}
   throw Error("unexpected RPC");
  };
 });
 return {handler,calls,clients:()=>clients};
}
for(const lane of ["base","upgrade"] as const)Deno.test("signed "+lane+" and duplicate",async()=>{
 const f=fixture(lane);const first=await f.handler(request());assert.equal(first.status,200);const a=await first.json();assert.equal(a.lane,lane);assert.equal(a.alreadyFinalized,false);assert.equal(a.duplicateEvent,false);
 const second=await f.handler(request());assert.equal(second.status,200);const b=await second.json();assert.equal(b.alreadyFinalized,true);assert.equal(b.duplicateEvent,true);assert.equal(f.calls.length,6);
});
const invalidCases:[string,()=>Request,Record<string,string>,number][]=[
 ["GET",()=>new Request("https://fixture.invalid"),{},405],
 ["wrong project",()=>request(),{SUPABASE_URL:"https://vctyqqzedytovfsayqae.supabase.co"},503],
 ["test mode",()=>request(),{RAZORPAY_MODE:"test"},503],
 ["missing webhook secret",()=>request(),{RAZORPAY_LIVE_WEBHOOK_SECRET:""},503],
 ["missing service key",()=>request(),{SUPABASE_SERVICE_ROLE_KEY:""},503],
 ["wrong HMAC",()=>request(body,sign(body,"other-fixture-key")),{},401],
 ["changed signed bytes",()=>request(body+" ",sign(body)),{},401],
 ["missing HMAC",()=>request(body,""),{},401],
 ["malformed signed JSON",()=>request("{"),{},400],
 ["missing event ID",()=>request(body,sign(body),""),{},400],
 ["wrong event",()=>request(JSON.stringify({...payload,event:"payment.captured"})),{},400],
 ["not captured",()=>request(JSON.stringify({...payload,payload:{...payload.payload,payment:{entity:{...payload.payload.payment.entity,captured:false}}}})),{},400],
 ["wrong payment order",()=>request(JSON.stringify({...payload,payload:{...payload.payload,payment:{entity:{...payload.payload.payment.entity,order_id:"order_other"}}}})),{},400],
 ["oversize",()=>request("x".repeat(1_000_001)),{},413],
];
for(const [label,req,settings,status] of invalidCases)Deno.test(label,async()=>{const f=fixture("base",settings);assert.equal((await f.handler(req())).status,status);assert.equal(f.clients(),0);assert.equal(f.calls.length,0)});
for(const lane of ["unknown","collision"] as const)Deno.test(lane+" retries without evidence",async()=>{const f=fixture(lane);assert.equal((await f.handler(request())).status,503);assert.equal(f.calls.length,1)});
Deno.test("evidence failure does not fulfill",async()=>{const f=fixture("base",{},"record_site_live_publishing_payment_evidence");assert.equal((await f.handler(request())).status,503);assert.equal(f.calls.length,2)});
Deno.test("fulfillment failure retains evidence status",async()=>{const f=fixture("upgrade",{},"fulfill_site_live_payment_upgrade_evidence");const r=await f.handler(request());assert.equal(r.status,503);assert.equal((await r.json()).evidenceRecorded,true);assert.equal(f.calls.length,3)});
Deno.test("thrown database error retries",async()=>{const h=makeHandler(n=>env[n],()=>()=>{throw Error("fixture unavailable")});assert.equal((await h(request())).status,503)});
