import test from "node:test";
import assert from "node:assert/strict";
import {runRefundEmailWorker} from "../../supabase/functions/_shared/finance-v2-refund-email-worker-draft.mjs";
const id="00000000-0000-4000-8000-000000000001",attempt="00000000-0000-4000-8000-000000000002";
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",emailFlag:"true",apiKey:"fixture",sender:"sender@example.test",testSink:"sink@example.test"};
function fixture({denied=false,timeout=false,unrecorded=false}={}){
 let claimed=false;const calls=[],sends=[];
 const userClient={rpc:async name=>{calls.push(name);return denied?{error:{message:"denied"}}:{data:{request_id:id,event:"processed"}};}};
 const admin={rpc:async(name,args)=>{calls.push(name);if(name==="finance_v2_claim_refund_email"){assert.equal(args.p_request,id);if(claimed)return {data:{claimed:false}};claimed=true;return {data:{claimed:true,request_id:id,attempt_id:attempt,event:"processed",amount_minor:30000}};}assert.equal(name,"finance_v2_finish_refund_email");assert.equal(args.p_attempt,attempt);assert.equal(args.p_outcome,timeout?"uncertain":"accepted");return unrecorded?{error:{message:"unknown"}}:{data:{recorded:true}};}};
 const fetchImpl=async(url,init)=>{sends.push(JSON.parse(init.body));if(timeout)throw Error("timeout");return new Response(JSON.stringify({messageId:"fixture-accepted"}),{status:201});};
 return {userClient,admin,fetchImpl,calls,sends};
}
const input={body:{action:"send-next-refund-test-email"},config};
test("worker claims one event and only sends to configured test sink",async()=>{
 const f=fixture();
 assert.deepEqual((await runRefundEmailWorker({...input,...f})).body,{status:"accepted",sent:false,providerAccepted:true});
 assert.deepEqual(f.sends[0].to,[{email:config.testSink}]);
 assert.equal((await runRefundEmailWorker({...input,...f})).body.status,"already_claimed");
 assert.equal(f.sends.length,1);
});
test("no send on disabled, unauthorized or browser-supplied recipient",async()=>{
 const f=fixture({denied:true});
 assert.equal((await runRefundEmailWorker({...input,...f,config:{...config,emailFlag:"false"}})).status,503);
 assert.equal((await runRefundEmailWorker({...input,...f,body:{...input.body,email:"other@example.test"}})).status,400);
 assert.equal((await runRefundEmailWorker({...input,...f})).status,403);
 assert.deepEqual(f.calls,["finance_v2_owner_refund_email_target"]);assert.equal(f.sends.length,0);
});
test("ambiguous provider or failed result recording never re-sends",async()=>{
 for(const options of [{timeout:true},{unrecorded:true}]){
 const f=fixture(options);const r=await runRefundEmailWorker({...input,...f});
 assert.equal(r.body.status,options.timeout?"uncertain":"review_required");assert.equal(r.body.sent,false);
 assert.equal((await runRefundEmailWorker({...input,...f})).body.status,"already_claimed");
 assert.equal(f.sends.length,1);
 }
});
