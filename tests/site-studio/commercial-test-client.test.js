import test from "node:test";
import assert from "node:assert/strict";
import {validateQuote,validateCheckoutState,reservationAction,validateCheckoutOrder,classifyReconciliation,submitCheckout,verifyCheckout,reconcileCheckout} from "../../src/site-studio/commercial/commercial-test-client.js";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const r={id:id(1),quote_id:id(2),project_id:id(3),draft_id:id(4),days:90,due_minor:51000,renewal_minor:69900,currency:"INR",price_reason:"personal",expires_at:"2099-01-01T00:00:00Z",status:"reserved",can_cancel:true,reconciliation_required:false};
const o={orderRecordId:id(5),orderId:"order_fixture",keyId:"rzp_test_fixture",mode:"test",projectId:r.project_id,quoteId:r.quote_id,reservationId:r.id,amount:51000,currency:"INR",durationDays:90,planId:"commercial_test_90d"};
const scope={projectId:r.project_id,draftId:r.draft_id};
test("quote and reservation scope",()=>{
 assert.equal(validateQuote({...r,review_only:true},90).due_minor,51000);
 assert.equal(validateCheckoutState({enabled:true,reservation:r}).reservation.id,r.id);
 assert.throws(()=>validateCheckoutState({enabled:true,reservation:{...r,project_id:null}}));
 assert.throws(()=>validateQuote({...r,review_only:true,due_minor:1},90));
 assert.equal(reservationAction({enabled:true,reservation:r},scope),"checkout");
 assert.equal(reservationAction({enabled:true,reservation:r},{...scope,projectId:id(9)}),"other_site");
 assert.equal(reservationAction({enabled:false,reservation:r},scope),"disabled");
 assert.equal(reservationAction({enabled:true,reservation:{...r,expires_at:"2000-01-01T00:00:00Z"}},scope),"expired");
 assert.equal(reservationAction({enabled:true,reservation:{...r,status:"submitted",order_status:"created",order_id:id(5)}},scope),"check_then_resume");
 assert.equal(reservationAction({enabled:true,reservation:{...r,status:"submitted",order_status:"captured_pending_fulfillment",order_id:id(5)}},scope),"recover");
});
test("provider contract rejects changes",()=>{
 assert.equal(validateCheckoutOrder(o,r).amount,51000);
 for(const bad of [{amount:69900},{mode:"live"},{keyId:"rzp_live_fixture"},{projectId:id(9)},{quoteId:id(9)},{reservationId:id(9)},{durationDays:365},{currency:"USD"},{planId:"publish_3_months"},{orderId:"invalid"}])assert.throws(()=>validateCheckoutOrder({...o,...bad},r));
});
test("only explicitly verified reconciliation is classified as confirmed",()=>{
 assert.equal(classifyReconciliation({ok:true,reconciled:true,payment:"not_paid"}),"unpaid");
 assert.equal(classifyReconciliation({ok:true,payment:"not_paid"}),"unknown");
 assert.equal(classifyReconciliation({ok:true,reconciled:true,payment:"verified",published:true}),"verified");
 assert.equal(classifyReconciliation({ok:true,reconciled:true,payment:"captured_publication_pending"}),"captured");
});
test("submit sends only reserved identity, verification falls back to same order reconciliation",async()=>{
 const calls=[];const client={functions:{async invoke(name,args){calls.push({name,args});return {data:name==="create-site-test-payment-order"?o:name==="verify-site-test-payment"?{ok:false}:{ok:true,reconciled:true,payment:"verified",published:true}}}}};
 assert.equal((await submitCheckout(client,r)).orderRecordId,id(5));
 assert.deepEqual(calls[0].args.body,{quoteId:r.quote_id,reservationId:r.id});
 assert.equal(await verifyCheckout(client,o,{razorpay_order_id:o.orderId,razorpay_payment_id:"pay_fixture",razorpay_signature:"a".repeat(64)}),"verified");
 assert.equal(calls[2].name,"reconcile-site-test-payment-order");
});

test("monthly quote and 30-day Flex quote are disjoint, and monthly has its own release gate",()=>{
 const m={...r,days:30,due_minor:39900,renewal_minor:39900,price_reason:"monthly",review_only:true};
 const flex={...m,due_minor:45000,renewal_minor:45000,price_reason:"flex",flex_daily_minor:1500};
 assert.equal(validateQuote(m,30,"monthly").due_minor,39900);
 assert.equal(validateQuote(flex,30,"flex").due_minor,45000);
 assert.throws(()=>validateQuote(m,30));assert.throws(()=>validateQuote(flex,30,"monthly"));
 assert.throws(()=>validateQuote({...m,flex_daily_minor:1330},30,"monthly"));
 assert.throws(()=>validateQuote({...m,renewal_minor:45000},30,"monthly"));
 assert.equal(reservationAction({enabled:true,monthly_enabled:true,reservation:m},scope),"checkout");
 assert.equal(reservationAction({enabled:true,flex_enabled:true,reservation:m},scope),"disabled");
 assert.equal(reservationAction({enabled:true,monthly_enabled:false,reservation:{...m,status:"submitted",order_status:"created",order_id:id(5)}},scope),"recover");
 assert.equal(validateCheckoutOrder({...o,amount:39900,durationDays:30,planId:"commercial_test_monthly"},m).amount,39900);
 assert.throws(()=>validateCheckoutOrder({...o,amount:39900,durationDays:30,planId:"commercial_test_flex"},m));
});

test("mismatched or missing callback order identity only checks the original saved order",async()=>{
 for(const returnedOrder of ["order_other",undefined,null]){
  const calls=[];const client={functions:{async invoke(name,args){calls.push({name,args});return {data:{ok:true,reconciled:true,payment:"captured_publication_pending"}}}}};
  assert.equal(await verifyCheckout(client,o,{razorpay_order_id:returnedOrder,razorpay_payment_id:"pay_fixture",razorpay_signature:"a".repeat(64)}),"captured");
  assert.deepEqual(calls,[{name:"reconcile-site-test-payment-order",args:{body:{orderId:o.orderRecordId}}}]);
 }
});
test("reconciliation transport failure remains unknown and never creates a replacement order",async()=>{
 const calls=[];const client={functions:{async invoke(name,args){calls.push({name,args});throw Error("network unavailable");}}};
 assert.equal(await reconcileCheckout(client,o.orderRecordId),"unknown");
 assert.equal(await verifyCheckout(client,o,{razorpay_order_id:o.orderId,razorpay_payment_id:"pay_fixture",razorpay_signature:"a".repeat(64)}),"unknown");
 assert.deepEqual(calls.map(c=>c.name),["reconcile-site-test-payment-order","verify-site-test-payment","reconcile-site-test-payment-order"]);
 assert.equal(calls[2].args.body.orderId,o.orderRecordId);
 await assert.rejects(reconcileCheckout(client,"invalid"),/commercial_order_invalid/);
 assert.equal(calls.length,3);
});
test("malformed optional release flags cannot be treated as a valid checkout state",()=>{
 for(const flag of ["monthly_enabled","flex_enabled","exception_enabled"]){
  for(const malformed of ["true",1,null])assert.throws(()=>validateCheckoutState({enabled:true,reservation:null,[flag]:malformed}),/commercial_state_invalid/);
  assert.equal(validateCheckoutState({enabled:true,reservation:null,[flag]:false})[flag],false);
 }
});
