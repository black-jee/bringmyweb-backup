import test from "node:test";
import assert from "node:assert/strict";
import {validateOwnerQueueCount,summarizeOwnerQueueCounts,readOwnerQueueCounts,readLegacyOwnerQueueCounts} from "../../src/site-studio/owner-queue-counts.js";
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

test("legacy deployment uses existing inboxes and never requests the Preview aggregate",async()=>{
 const signal=new AbortController().signal,calls=[];
 const reply=data=>({abortSignal(s){assert.equal(s,signal);return Promise.resolve({data,error:null});}});
 const client={rpc(name,args){calls.push(name);assert.equal(args.p_limit,50);return reply(name==="list_site_customer_support_tickets"?[{status:"new"},{status:"in_progress"},{status:"closed"}]:[{status:"pending"}]);},from(table){assert.equal(table,"consultation_requests");const chain={select(fields,opts){assert.deepEqual(opts,{count:"exact",head:true});return chain;},eq(){return chain;},abortSignal(s){assert.equal(s,signal);return Promise.resolve({count:125,error:null});}};return chain;}};
 assert.deepEqual(await readLegacyOwnerQueueCounts(client,["support","reviews","template_requests"],signal),{support:2,reviews:1,template_requests:125});
 assert.deepEqual(calls,["list_site_customer_support_tickets","list_site_customer_reviews"]);
});
test("legacy capped lists and failed requests never become verified zero",async()=>{
 const client={rpc(name){return {abortSignal(){return Promise.resolve(name==="list_site_customer_support_tickets"?{data:Array.from({length:50},()=>({status:"new"})),error:null}:{data:null,error:true});}}}};
 assert.deepEqual(await readLegacyOwnerQueueCounts(client,["support","reviews","reports"],new AbortController().signal),{support:null,reviews:null,reports:null});
});
