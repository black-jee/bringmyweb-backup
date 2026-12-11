import test from "node:test";
import assert from "node:assert/strict";
import {diagnoseLegacyOrders} from "../../supabase/functions/_shared/finance-v2-legacy-order-diagnostic.mjs";
import {getTestReconciliationJSON} from "../../supabase/functions/_shared/test-reconciliation-transport.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret:"fixture"};
const target={generation:"legacy",order_id:id(1),project_id:id(2),status:"created",receipt:"old_receipt",provider_order_id:"order_fixture",amount_minor:30000,currency:"INR",created_at:"2026-12-01T00:00:00Z"};
const order={id:target.provider_order_id,receipt:target.receipt,amount:30000,currency:"INR",status:"created",amount_paid:0,amount_due:30000,attempts:0};
const paid={...order,status:"paid",amount_paid:30000,amount_due:0,attempts:1};
const capture={id:"pay_fixture",order_id:order.id,amount:30000,currency:"INR",status:"captured",captured:true,created_at:1796083200,amount_refunded:0,refund_status:null};
const collection=(...items)=>({count:items.length,items});
function fixture({records=[target],responses=[order,collection()],error,offset=0,total=records.length,overrides={}}={}){
 const calls=[];
 const userClient={rpc:async(name,args)=>{calls.push([name,args]);assert.equal(name,"finance_v2_owner_legacy_order_targets");assert.deepEqual(args,{p_offset:offset});return error?{error}:{data:{target:"Testing001",offset,total,records}};}};
 const get=async url=>{calls.push(url);const next=responses.shift();if(next instanceof Error)throw next;return next;};
 return {calls,run:()=>diagnoseLegacyOrders({config:{...config,...overrides},userClient,get,offset})};
}
test("Unpaid observation is never cancellation or fulfillment",async()=>{const f=fixture();const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.readOnly,true);assert.equal(r.body.rows[0].observation,"unpaid_observed");assert.deepEqual(f.calls,[["finance_v2_owner_legacy_order_targets",{p_offset:0}],"https://api.razorpay.com/v1/orders/order_fixture","https://api.razorpay.com/v1/orders/order_fixture/payments"]);assert.equal("provider_order_id" in r.body.rows[0],false);});
test("Captured and refunded captures are distinguished",async()=>{for(const [p,expected] of [[capture,"capture_observed"],[{...capture,amount_refunded:500},"capture_review"]]){const f=fixture({responses:[paid,collection(p)]});assert.equal((await f.run()).body.rows[0].observation,expected);}});
test("Provider authorization or failed attempt is not treated as terminal",async()=>{for(const status of ["authorized","failed"]){const f=fixture({responses:[{...order,status:"attempted",attempts:1},collection({...capture,status,captured:false})]});assert.equal((await f.run()).body.rows[0].observation,"payment_pending");}});
test("Owner authorization failure prevents all provider calls",async()=>{const f=fixture({error:{code:"42501"}});assert.equal((await f.run()).status,403);assert.equal(f.calls.length,1);});
test("Live mode or wrong project never reaches the database or provider",async()=>{for(const overrides of [{mode:"live"},{keyId:"rzp_live_fixture"},{url:"https://wrong.supabase.co"}]){const f=fixture({overrides});assert.equal((await f.run()).status,503);assert.deepEqual(f.calls,[]);}});
test("Malformed identity and incomplete attempt collection fail closed",async()=>{for(const [responses,expected] of [[[ {...order,id:"order_other"} ],"identity_review"],[[{...order,amount:100}],"identity_review"],[[paid,collection()],"identity_review"],[[new Error("not found")],"provider_unavailable"]]){const f=fixture({responses});assert.equal((await f.run()).body.rows[0].observation,expected);}});
test("Uncertain provider reference lookup cannot become cancellation",async()=>{for(const [responses,expected] of [[[collection()],"provider_reference_unconfirmed"],[[collection(order,order)],"identity_review"],[[collection(order),collection()],"unpaid_observed"]]){const f=fixture({records:[{...target,status:"provider_unknown",provider_order_id:null}],responses});assert.equal((await f.run()).body.rows[0].observation,expected);}});
test("Unstarted local order is only a candidate and invokes no provider call",async()=>{const f=fixture({records:[{...target,status:"pending",provider_order_id:null}]});assert.equal((await f.run()).body.rows[0].observation,"unstarted_candidate");assert.equal(f.calls.length,1);});
test("Invalid records or duplicate IDs reject the entire page before provider IO",async()=>{for(const records of [[target,target],[{...target,provider_order_id:"../../other"}],[{...target,project_id:null}]]){const f=fixture({records});assert.equal((await f.run()).status,503);assert.equal(f.calls.length,1);}});
test("Pagination is bounded and does not claim full inventory",async()=>{const f=fixture({records:Array.from({length:4},(_,i)=>({...target,order_id:id(i+10),status:"pending",provider_order_id:null})),total:5});const r=await f.run();assert.equal(r.body.rows.length,4);assert.equal(r.body.hasMore,true);const invalid=fixture({offset:10001});assert.equal((await invalid.run()).status,400);});
test("Real shared transport is GET-only and rejects non-provider URLs",async()=>{const calls=[];const fetcher=async(url,init)=>{calls.push([url,init.method]);return new Response(JSON.stringify(order));};await getTestReconciliationJSON({url:"https://api.razorpay.com/v1/orders/order_fixture",keyId:config.keyId,keySecret:config.keySecret,fetcher});await assert.rejects(getTestReconciliationJSON({url:"https://example.invalid/v1/orders/order_fixture",keyId:config.keyId,keySecret:config.keySecret,fetcher}));assert.deepEqual(calls,[["https://api.razorpay.com/v1/orders/order_fixture","GET"]]);});

test("Current V2 order uses its deterministic receipt and is diagnosed without writes",async()=>{
 const current={...target,generation:"finance_v2",receipt:"fv2_"+target.order_id.replaceAll("-","")};
 const f=fixture({records:[current],responses:[{...order,receipt:current.receipt},collection()]});
 const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.rows[0].generation,"finance_v2");assert.equal(r.body.rows[0].observation,"unpaid_observed");
 const bad=fixture({records:[{...current,receipt:target.receipt}]});assert.equal((await bad.run()).status,503);assert.equal(bad.calls.length,1);
});
test("A V2 capture on file cannot be classified as unpaid",async()=>{
 const current={...target,generation:"finance_v2",status:"captured",receipt:"fv2_"+target.order_id.replaceAll("-","")};
 const f=fixture({records:[current],responses:[{...order,receipt:current.receipt},collection()]});
 assert.equal((await f.run()).body.rows[0].observation,"identity_review");
});
test("Unknown generation or legacy captured state is rejected before provider IO",async()=>{
 for(const t of [{...target,generation:"unknown"},{...target,status:"captured"}]){
  const f=fixture({records:[t]});assert.equal((await f.run()).status,503);assert.equal(f.calls.length,1);
 }
});
