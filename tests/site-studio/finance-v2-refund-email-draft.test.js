import test from "node:test";
import assert from "node:assert/strict";
import {sendReservedRefundEmailDraft,refundEmailText} from "../../supabase/functions/_shared/finance-v2-refund-email-draft.mjs";
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",emailFlag:"true",apiKey:"fixture",sender:"sender@example.test",testSink:"sink@example.test"};
const reservation={claimed:true,attempt_id:"00000000-0000-4000-8000-000000000001",request_id:"00000000-0000-4000-8000-000000000002",event:"processed",amount_minor:30000,customer_email:"private@example.test"};
test("email transport uses only configured test sink and stable reservation identity",async()=>{
 let calls=0;
 const result=await sendReservedRefundEmailDraft({reservation,config,fetchImpl:async(url,init)=>{calls++;assert.equal(url,"https://api.brevo.com/v3/smtp/email");const body=JSON.parse(init.body);assert.deepEqual(body.to,[{email:config.testSink}]);assert.equal(body.headers.IdempotencyKey,reservation.attempt_id);assert.match(body.subject,/^\[TEST\]/);assert.match(body.textContent,/additional time/);assert.doesNotMatch(init.body,/private@example/);return new Response(JSON.stringify({messageId:"fixture-accepted"}),{status:201});}});
 assert.equal(calls,1);assert.deepEqual(result,{outcome:"accepted",messageId:"fixture-accepted"});
});
test("wrong environment, disabled flag and unclaimed event never make a network call",async()=>{
 const fetchImpl=async()=>{assert.fail("must not send");};
 for(const c of [{...config,mode:"live"},{...config,url:"https://example.test"},{...config,emailFlag:"false"},{...config,testSink:"invalid"}])assert.equal((await sendReservedRefundEmailDraft({reservation,config:c,fetchImpl})).outcome,"skipped");
 assert.equal((await sendReservedRefundEmailDraft({reservation:{...reservation,claimed:false},config,fetchImpl})).outcome,"skipped");
 assert.equal(refundEmailText({...reservation,event:"approved",amount_minor:0}),null);
});
test("provider error, missing evidence and timeout never report delivery or automatically retry",async()=>{
 for(const mock of [async()=>{throw Error("timeout");},async()=>new Response("{}",{status:201}),async()=>new Response("{}",{status:429}),async()=>new Response("x".repeat(17000),{status:201})]){
 let calls=0;const r=await sendReservedRefundEmailDraft({reservation,config,fetchImpl:async()=>{calls++;return mock();}});
 assert.equal(calls,1);assert.deepEqual(r,{outcome:"uncertain",messageId:null});
 }
});
