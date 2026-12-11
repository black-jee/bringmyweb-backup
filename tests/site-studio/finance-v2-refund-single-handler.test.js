import test from "node:test";import assert from "node:assert/strict";import {runSingleRefund} from "../../supabase/functions/_shared/finance-v2-single-refund-handler.mjs";
const id="00000000-0000-4000-8000-000000000001",config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret:"synthetic"};
test("isolated transport rejects missing scope before any provider access; no general RPC fallback",async()=>{
 const calls=[];const args={body:{action:"single-submit-refund",requestId:id},config,userClient:{rpc:async(name)=>{calls.push(name);return {error:true};}},providerGet:async()=>{throw Error("unexpected GET")},fetchImpl:async()=>{throw Error("unexpected POST")}};
 assert.equal((await runSingleRefund(args)).status,403);assert.deepEqual(calls,["finance_v2_single_refund_prepare"]);
 assert.equal((await runSingleRefund({...args,config:{...config,mode:"live"}})).status,503);
 assert.equal((await runSingleRefund({...args,body:{...args.body,amount:1}})).status,400);
 assert.equal((await runSingleRefund({...args,body:{action:"single-recover-refund",requestId:id}})).status,403);assert.deepEqual(calls,["finance_v2_single_refund_prepare","finance_v2_single_refund_recovery_target"]);
});
