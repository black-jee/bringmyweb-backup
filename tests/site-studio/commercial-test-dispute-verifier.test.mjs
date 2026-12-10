import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {verifyCommercialTestDispute} from "../../supabase/functions/_shared/commercial-test-dispute-verifier.mjs";
const config={enabled:true,mode:"test",accountId:"acc_fixture",keyId:"rzp_test_fixture",keySecret:"synthetic-key",webhookSecret:"synthetic-webhook"};
const now=Date.parse("2026-01-01T00:00:00Z");
const payment={entity:"payment",id:"pay_fixture",order_id:"order_fixture",currency:"INR",amount:39900,captured:true,status:"captured"};
const dispute={entity:"dispute",id:"disp_fixture",payment_id:payment.id,currency:"INR",amount:10000,amount_deducted:0,status:"open"};
const order={entity:"order",id:payment.order_id,currency:"INR",amount:39900,amount_paid:39900,status:"paid"};
function fixture(kind="created",status="open"){return {entity:"event",account_id:config.accountId,event:"payment.dispute."+kind,created_at:now/1000-30,payload:{payment:{entity:{...payment}},dispute:{entity:{...dispute,status}}}}}
function args(event=fixture(),overrides={},provider={}){
 const raw=new TextEncoder().encode(JSON.stringify(event));
 const signature=createHmac("sha256",config.webhookSecret).update(raw).digest("hex");
 const calls=[];
 const fetchImpl=async(url,options)=>{
 calls.push(url);
 assert.equal(options.method,"GET");assert.equal(options.redirect,"error");
 assert.ok(url.startsWith("https://api.razorpay.com/v1/"));
 assert.equal(options.headers.Authorization,"Basic "+btoa(config.keyId+":"+config.keySecret));
 const path=url.split("/v1/")[1];
 const data={"disputes/disp_fixture":{...dispute,status:"lost"},"payments/pay_fixture":payment,"orders/order_fixture":order,...provider}[path];
 return {ok:!!data,json:async()=>data};
 };
 return {input:{raw,signature,eventId:"evt_fixture",config,fetchImpl,now,...overrides},calls};
}
for(const [kind,status] of Object.entries({created:"open",action_required:"open",under_review:"under_review",won:"won",lost:"lost",closed:"closed"})){
 test("signed "+kind+" accepts independently verified identity",async()=>{
 const {input,calls}=args(fixture(kind,status));const x=await verifyCommercialTestDispute(input);
 assert.equal(x.p_kind,kind);assert.equal(x.p_status,status);assert.equal(x.p_capture,39900);assert.equal(x.p_mode,"test");
 assert.match(x.p_event,/^sha256:[a-f0-9]{64}$/);assert.equal(calls.length,3);assert.equal(x.p_event,"sha256:"+x.p_hash);
 });
}
test("unsigned event ID changes cannot duplicate signed evidence",async()=>{
 const {input}=args();const a=await verifyCommercialTestDispute(input);
 assert.deepEqual(await verifyCommercialTestDispute({...input,eventId:"evt_other"}),a);
});
for(const [label,modify,code] of [
 ["live mode",x=>x.config={...config,mode:"live"},"disabled"],
 ["live key",x=>x.config={...config,keyId:"rzp_live_fixture"},"disabled"],
 ["disabled",x=>x.config={...config,enabled:false},"disabled"],
 ["wrong signature",x=>x.signature="0".repeat(64),"signature_invalid"],
 ["oversize",x=>x.raw=new Uint8Array(262145),"request_invalid"],
 ["missing event header",x=>x.eventId="","request_invalid"]
])test(label+" rejected before provider access",async()=>{const {input,calls}=args();modify(input);await assert.rejects(verifyCommercialTestDispute(input),new RegExp(code));assert.equal(calls.length,0)});
for(const [label,modify] of [
 ["wrong merchant",e=>e.account_id="acc_other"],
 ["bad event type",e=>e.event="payment.dispute.unknown"],
 ["wrong state",e=>e.payload.dispute.entity.status="won"],
 ["different payment",e=>e.payload.dispute.entity.payment_id="pay_other"],
 ["invalid currency",e=>e.payload.dispute.entity.currency="USD"],
 ["excess amount",e=>e.payload.dispute.entity.amount=40000],
 ["negative deduction",e=>e.payload.dispute.entity.amount_deducted=-1],
 ["missing order",e=>e.payload.payment.entity.order_id=null],
 ["uncaptured",e=>e.payload.payment.entity.captured=false],
 ["future event",e=>e.created_at=now/1000+1]
])test(label+" rejected even with correct signature",async()=>{const e=fixture();modify(e);const {input,calls}=args(e);await assert.rejects(verifyCommercialTestDispute(input),/payload_invalid/);assert.equal(calls.length,0)});
for(const [path,value] of [
 ["disputes/disp_fixture",{...dispute,payment_id:"pay_other"}],
 ["payments/pay_fixture",{...payment,amount:40000}],
 ["orders/order_fixture",{...order,amount_paid:0}],
 ["orders/order_fixture",null]
])test("provider mismatch or unavailable: "+path+" "+String(value?.amount_paid),async()=>{const {input}=args(fixture(),{}, {[path]:value});await assert.rejects(verifyCommercialTestDispute(input),/provider_identity_mismatch|provider_unavailable/)});
