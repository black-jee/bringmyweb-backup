import test from "node:test";
import assert from "node:assert/strict";
import {validateOwnerQueueCount,summarizeOwnerQueueCounts,readOwnerQueueCounts} from "../../src/site-studio/owner-queue-counts.js";
const valid={version:1,queue:"support",outstanding:125};
test("exact count supports queues larger than a list page",()=>assert.equal(validateOwnerQueueCount(valid,"support"),125));
test("wrong queue, malformed count, and extra fields fail closed",()=>{
 for(const row of [null,[],{...valid,version:2},{...valid,queue:"reports"},{...valid,outstanding:null},{...valid,outstanding:-1},{...valid,outstanding:1.5},{...valid,outstanding:Number.MAX_SAFE_INTEGER+1},{...valid,customer_email:"unexpected"}])assert.throws(()=>validateOwnerQueueCount(row,"support"));
});
test("zero, partial, unknown, disabled and unsafe totals remain distinguishable",()=>{
 assert.deepEqual(summarizeOwnerQueueCounts(["support","reports"],{support:0,reports:0}),{total:0,unknown:false});
 assert.deepEqual(summarizeOwnerQueueCounts(["support","reports"],{support:6,reports:null}),{total:6,unknown:true});
 assert.deepEqual(summarizeOwnerQueueCounts(["support"],{}),{total:0,unknown:true});
 assert.deepEqual(summarizeOwnerQueueCounts([],{}),{total:0,unknown:false});
 assert.deepEqual(summarizeOwnerQueueCounts(["support","reports"],{support:Number.MAX_SAFE_INTEGER,reports:1}),{total:0,unknown:true});
});
test("only enabled queues fetched; failure isolated from verified result",async()=>{
 const calls=[],signal=new AbortController().signal;
 const client={rpc(name,args){calls.push([name,args]);return {abortSignal(s){assert.equal(s,signal);return Promise.resolve(args.p_queue==="support"?{data:valid,error:null}:{data:null,error:new Error("unavailable")});}}}};
 assert.deepEqual(await readOwnerQueueCounts(client,["support","reports"],signal),{support:125,reports:null});
 assert.deepEqual(calls,[["owner_workspace_queue_count",{p_queue:"support"}],["owner_workspace_queue_count",{p_queue:"reports"}]]);
});
