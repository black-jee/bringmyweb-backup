import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isTesting001,getTestReconciliationJSON,readBoundedProviderJSON,MAX_PROVIDER_RESPONSE_BYTES,assessTestOrderAttempts} from "../../supabase/functions/_shared/test-reconciliation-transport.mjs";
const origin="https://api.razorpay.com/v1",keyId="rzp_test_unit123",keySecret="fixture";
test("exact Testing001 identity only",()=>{assert.equal(isTesting001("https://vctyqqzedytovfsayqae.supabase.co"),true);for(const x of ["https://gttcbcmwibafbvkebhhh.supabase.co","https://vctyqqzedytovfsayqae.supabase.co.evil.invalid","https://vctyqqzedytovfsayqae.supabase.co/"])assert.equal(isTesting001(x),false);});
test("provider only exact Test GET paths",async()=>{
 let calls=0;const fetcher=async(url,init)=>{calls++;assert.equal(init.method,"GET");assert.equal(init.redirect,"error");assert.equal(init.cache,"no-store");return Response.json({status:"created"});};
 for(const suffix of ["/orders/order_fixture","/orders/order_fixture/payments","/orders?receipt=test_"+'a'.repeat(32)+"&count=100","/orders?count=100&receipt=upg_"+'a'.repeat(32)])assert.deepEqual(await getTestReconciliationJSON({url:origin+suffix,keyId,keySecret,fetcher}),{status:"created"});
 for(const url of [origin+"/orders",origin+"/orders/order_fixture/refund",origin+"/orders?count=100&receipt=abc&receipt=def",origin+"/orders?count=100&receipt=abc&expand=payments",origin+"/orders/order_fixture?x=y","https://evil.invalid/v1/orders/order_fixture"])await assert.rejects(getTestReconciliationJSON({url,keyId,keySecret,fetcher}),/not_allowed/);
 await assert.rejects(getTestReconciliationJSON({url:origin+"/orders/order_fixture",keyId:"rzp_live_unit123",keySecret,fetcher}),/not_allowed/);assert.equal(calls,4);
});
test("oversize declared response cancelled without parse",async()=>{let cancelled=false;const stream=new ReadableStream({cancel(){cancelled=true;}});await assert.rejects(readBoundedProviderJSON(new Response(stream,{headers:{"Content-Length":String(MAX_PROVIDER_RESPONSE_BYTES+1)}})),/too_large/);assert.equal(cancelled,true);});
test("chunked oversize response cancelled without parse",async()=>{let cancelled=false;const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(150000));c.enqueue(new Uint8Array(150000));},cancel(){cancelled=true;}});await assert.rejects(readBoundedProviderJSON(new Response(stream)),/too_large/);assert.equal(cancelled,true);});
test("invalid UTF8, JSON, arrays and error statuses fail closed",async()=>{for(const body of [new Uint8Array([255]),"{", "[]", "null"])await assert.rejects(readBoundedProviderJSON(new Response(body)),/invalid/);await assert.rejects(readBoundedProviderJSON(new Response("{}",{status:503})),/unavailable/);});
test("both handlers verify environment before constructing privileged client",()=>{for(const [name,varName] of [["reconcile-site-test-payment-order","supabaseUrl"],["reconcile-site-test-payment-upgrade-order","url"]]){const source=readFileSync(new URL("../../supabase/functions/"+name+"/index.ts",import.meta.url),"utf8");assert.ok(source.indexOf("!isTesting001("+varName+")")>=0);assert.ok(source.indexOf("!isTesting001("+varName+")")<source.indexOf("createClient("+varName));assert.match(source,/getTestReconciliationJSON/);}const upgrade=readFileSync(new URL("../../supabase/functions/reconcile-site-test-payment-upgrade-order/index.ts",import.meta.url),"utf8");assert.match(upgrade,/context\.provider_order_id && providerOrder\.id !== context\.provider_order_id/);assert.match(upgrade,/multiple_captured_payments_require_manual_review/);});

const oldOrder={orderId:"order_old",amountPaise:30000,currency:"INR",status:"paid",amountPaid:30000,amountDue:0,attempts:1};
const oldCapture={id:"pay_old",order_id:"order_old",amount:30000,currency:"INR",captured:true,status:"captured",created_at:1796500000,amount_refunded:0,refund_status:null};
const collection=items=>({count:items.length,items});
test("historical order recovery requires exact full capture and clear refund evidence",()=>{
 const good=assessTestOrderAttempts(oldOrder,collection([oldCapture]));
 assert.equal(good.kind,"capture");assert.equal(good.fulfillmentAllowed,true);assert.equal(good.capture.paymentId,"pay_old");
 for(const p of [{...oldCapture,amount_refunded:100},{...oldCapture,refund_status:"partial"},{...oldCapture,amount_refunded:undefined},{...oldCapture,refund_status:undefined}]){
  const r=assessTestOrderAttempts(oldOrder,collection([p]));assert.equal(r.kind,"capture");assert.equal(r.fulfillmentAllowed,false);assert.equal(r.capture.paymentId,"pay_old");
 }
});
test("historical order recovery cannot infer nonpayment from incomplete or active attempts",()=>{
 const empty={...oldOrder,status:"created",amountPaid:0,amountDue:30000,attempts:0};
 assert.equal(assessTestOrderAttempts(empty,collection([])).kind,"not_paid");
 const failed={...oldCapture,captured:false,status:"failed"};
 const pending={...empty,status:"attempted",attempts:1};
 assert.equal(assessTestOrderAttempts(pending,collection([failed])).kind,"pending");
 assert.equal(assessTestOrderAttempts(pending,collection([{...failed,status:"authorized"}])).kind,"pending");
 assert.equal(assessTestOrderAttempts(pending,collection([])).kind,"review");
 assert.equal(assessTestOrderAttempts(empty,{count:1,items:[]}).kind,"review");
});
test("historical recovery blocks malformed, foreign, duplicate or inconsistent payment evidence",()=>{
 for(const r of [
  assessTestOrderAttempts(oldOrder,collection([{...oldCapture,order_id:"order_other"}])),
  assessTestOrderAttempts(oldOrder,collection([{...oldCapture,amount:1}])),
  assessTestOrderAttempts(oldOrder,collection([{...oldCapture,created_at:0}])),
  assessTestOrderAttempts(oldOrder,{count:2,items:[oldCapture]}),
  assessTestOrderAttempts({...oldOrder,attempts:2},collection([oldCapture,oldCapture])),
  assessTestOrderAttempts({...oldOrder,attempts:2},collection([oldCapture,{...oldCapture,id:"pay_two"}])),
  assessTestOrderAttempts({...oldOrder,amountDue:1},collection([oldCapture])),
  assessTestOrderAttempts(oldOrder,collection([{...oldCapture,status:"refunded"}]))
 ]){assert.equal(r.kind,"review");assert.equal(r.fulfillmentAllowed,false);}
});
test("an exact capture with another unresolved attempt is retained but cannot automatically fulfill",()=>{
 const r=assessTestOrderAttempts({...oldOrder,attempts:2},collection([oldCapture,{...oldCapture,id:"pay_pending",status:"authorized",captured:false}]));
 assert.equal(r.kind,"capture");assert.equal(r.fulfillmentAllowed,false);
 const clear=assessTestOrderAttempts({...oldOrder,attempts:2},collection([oldCapture,{...oldCapture,id:"pay_failed",status:"failed",captured:false}]));
 assert.equal(clear.fulfillmentAllowed,true);
});
