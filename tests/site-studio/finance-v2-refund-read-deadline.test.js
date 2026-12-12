import test from "node:test";
import assert from "node:assert/strict";
import {createRefundApi,loadRefundApi} from "../../src/site-studio/finance-v2/refund-api.js";
const id="00000000-0000-4000-8000-000000000001";
const capability={target:"Testing001",mode:"test",released:false,intake_ready:true};
const config={deployment:"preview",url:"https://vctyqqzedytovfsayqae.supabase.co",flag:"true"};
const options={readTimeoutMs:10};
test("stalled refund history aborts and fails closed without automatic retry",async()=>{
 let calls=0,signal;
 const api=createRefundApi({rpc(){calls++;return {abortSignal(s){signal=s;return new Promise(()=>{});}};}},capability,options);
 await assert.rejects(api.list(id),/refund_read_unavailable/);
 assert.equal(signal.aborted,true);assert.equal(calls,1);
});
test("stalled notifications and owner queue are errors, not empty records",async()=>{
 let calls=0;const api=createRefundApi({rpc(){calls++;return new Promise(()=>{});}},capability,options);
 await assert.rejects(api.notifications(),/refund_read_unavailable/);
 await assert.rejects(api.queue({limit:50,offset:0}),/refund_read_unavailable/);
 assert.equal(calls,2);
});
test("unconfirmed capability and isolated scope cannot unlock execution",async()=>{
 const client={rpc(){return new Promise(()=>{});}};
 assert.equal(await loadRefundApi(client,config,options),null);
 const api=createRefundApi(client,capability,options);
 assert.equal(await api.isolatedScope(),null);
 assert.equal(api.executionReady,false);
 assert.equal(api.forRequest({id,captured_minor:24900},null),null);
});
test("manual retry reads fresh validated history without creating a refund",async()=>{
 const calls=[];const api=createRefundApi({rpc(name){calls.push(name);return calls.length===1?new Promise(()=>{}):Promise.resolve({data:[]});}},capability,options);
 await assert.rejects(api.list(id),/refund_read_unavailable/);
 assert.deepEqual(await api.list(id),[]);
 assert.deepEqual(calls,["finance_v2_list_refund_requests","finance_v2_list_refund_requests"]);
});
test("financial mutation paths do not use the read deadline or change authorization",async()=>{
 let resolve;const calls=[];const api=createRefundApi({rpc(name,args){calls.push([name,args]);return new Promise(r=>{resolve=r;});}},capability,options);
 const pending=api.request({order_id:id,request_key:id,reason:"technical_failure",details:"Verified issue",mobile:"+919876543210"});
 const outcome=await Promise.race([pending.then(()=>"settled",()=>"rejected"),new Promise(r=>setTimeout(()=>r("pending"),30))]);
 assert.equal(outcome,"pending");
 resolve({data:{request_id:id,status:"requested"}});
 assert.deepEqual(await pending,{request_id:id,status:"requested"});
 await assert.rejects(api.execute(id,"submit-refund"),/refund_execution_closed/);
 assert.equal(calls.length,1);
});
