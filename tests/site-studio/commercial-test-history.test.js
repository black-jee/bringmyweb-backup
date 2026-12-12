import test from "node:test";
import assert from "node:assert/strict";
import {validateHistoryPage,historyPresentation,historyCursor,fetchHistoryPage} from "../../src/site-studio/commercial/commercial-test-history.js";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const paid={project_id:id(1),order_id:id(2),source_lane:"test_base",order_kind:"publishing",plan_id:"commercial_test_90d",quoted_amount_minor:51000,captured_amount_minor:51000,recorded_paid_amount_minor:51000,currency:"INR",duration_days:90,order_status:"paid",payment_status:"paid",price_reason:"personal",receipt_reference:"test_abc…1234",provider_order_reference_masked:"order_a…1234",provider_payment_reference_masked:"pay_ab…1234",order_created_at:"2026-12-09T10:00:00.123456Z",first_verified_event_at:"2026-12-09T10:00:01Z",fulfilled_at:"2026-12-09T10:00:02Z",purchased_starts_at:"2026-12-09T10:00:02Z",purchased_expires_at:"2027-03-09T10:00:02Z",period_source:"frozen_settlement",is_current_billing_order:false,refund_review_status:null,capture_count:1};
const pending={...paid,order_id:id(3),order_status:"created",payment_status:"captured_pending_fulfillment",recorded_paid_amount_minor:null,fulfilled_at:null,purchased_starts_at:null,purchased_expires_at:null,period_source:"unavailable"};
test("capture and payment completion are separate",()=>{
 assert.equal(validateHistoryPage([paid],id(1))[0].captured_amount_minor,51000);
 assert.equal(historyPresentation(paid).recovery,false);
 assert.equal(historyPresentation(pending).recovery,true);
 assert.equal(historyPresentation(pending).paidLabel,null);
 assert.equal(historyPresentation(pending).showPeriod,false);
 assert.equal(historyPresentation({...paid,refund_review_status:"closed"}).refundLabel,"Review closed — not proof of refund");
 assert.equal(validateHistoryPage([{...paid,provider_payment_reference_masked:"pay_secret"}])[0].provider_payment_reference_masked,null);
});
test("reject wrong project, malformed financial facts, duplicate rows and invented periods",()=>{
 for(const bad of [{project_id:id(9)},{currency:"USD"},{quoted_amount_minor:0},{recorded_paid_amount_minor:70000},{captured_amount_minor:null},{capture_count:2},{period_source:"unavailable"},{purchased_expires_at:"2020-01-01"},{payment_status:"refunded"},{order_kind:"upgrade"}]) assert.throws(()=>validateHistoryPage([{...paid,...bad}],id(1)));
 assert.throws(()=>validateHistoryPage([paid,paid]));
 assert.equal(historyCursor(paid).p_before_created_at,paid.order_created_at);
});
test("legacy records retain historical amount without inventing a provider mode",()=>{
 const legacy={...paid,source_lane:"legacy_publishing",payment_status:"historical_recorded_paid",captured_amount_minor:null,fulfilled_at:null,period_source:"unavailable",purchased_starts_at:null,purchased_expires_at:null,capture_count:0};
 assert.equal(historyPresentation(validateHistoryPage([legacy])[0]).mode,"Legacy publishing record · provider mode not established");
 assert.equal(historyPresentation(legacy).recovery,false);
});
test("cursor preserves microseconds and rejects a repeated record",async()=>{
 const calls=[];const client={rpc:async(n,args)=>{calls.push({n,args});return {data:[paid]}}};
 const page=await fetchHistoryPage(client,id(1),null,1);
 assert.equal(page.next.p_before_created_at,paid.order_created_at);
 assert.equal(calls[0].n,"get_my_commercial_test_billing_history");
 await assert.rejects(fetchHistoryPage(client,id(1),page.next,1),/history_cursor_repeated/);
});

test("monthly payment history retains fixed plan identity, not Flex",()=>{
 const m={...paid,plan_id:"commercial_test_monthly",price_reason:"monthly",duration_days:30,quoted_amount_minor:39900,captured_amount_minor:39900,recorded_paid_amount_minor:39900,purchased_expires_at:"2027-01-08T10:00:02Z"};
 assert.equal(historyPresentation(validateHistoryPage([m],id(1))[0]).term,"Monthly · 30 days");
 assert.throws(()=>validateHistoryPage([{...m,plan_id:"commercial_test_flex"}]));
 assert.throws(()=>validateHistoryPage([{...m,price_reason:"standard"}]));
 assert.throws(()=>validateHistoryPage([{...m,duration_days:29}]));
});

test("commercial upgrades retain actual difference cash and distinct pagination lane",async()=>{
 const upgrade={...paid,source_lane:"commercial_upgrade",order_kind:"upgrade",price_reason:"upgrade",quoted_amount_minor:60901,captured_amount_minor:60901,recorded_paid_amount_minor:60901};
 assert.equal(validateHistoryPage([upgrade],id(1))[0].recorded_paid_amount_minor,60901);
 assert.equal(historyPresentation(upgrade).term,"Upgrade · 90 days");
 const p={...upgrade,order_status:"created",payment_status:"captured_pending_fulfillment",recorded_paid_amount_minor:null,fulfilled_at:null,purchased_starts_at:null,purchased_expires_at:null,period_source:"unavailable"};
 assert.equal(historyPresentation(validateHistoryPage([p])[0]).status,"Captured · upgrade pending");
 assert.equal(historyPresentation(p).recovery,false); // never invoke the base-order reconciliation adapter
 for(const bad of [{price_reason:null},{order_kind:"publishing"},{plan_id:"commercial_test_flex"},{duration_days:30},{recorded_paid_amount_minor:69900},{source_lane:"test_upgrade"}]) assert.throws(()=>validateHistoryPage([{...upgrade,...bad}]));
 const client={rpc:async(n,args)=>{assert.equal(args.p_before_lane,"commercial_upgrade");return {data:[]}}};
 assert.deepEqual(await fetchHistoryPage(client,id(1),historyCursor(upgrade),25),{rows:[],next:null});
});

test("stalled earlier payment read fails closed and aborts without retry",async()=>{
 let calls=0,signal;
 const client={rpc(){calls++;return {abortSignal(s){signal=s;return new Promise(()=>{});}};}};
 await assert.rejects(fetchHistoryPage(client,id(1),null,25,10),/history_unavailable/);
 assert.equal(signal.aborted,true);assert.equal(calls,1);
});
test("a transport ignoring cancellation still reaches the retryable error",async()=>{
 let calls=0;const client={rpc(){calls++;return new Promise(()=>{});}};
 await assert.rejects(fetchHistoryPage(client,id(1),null,25,10),/history_unavailable/);
 assert.equal(calls,1);
});
test("successful retry remains a separate read with unchanged financial validation",async()=>{
 let calls=0;const client={rpc(){calls++;return calls===1?new Promise(()=>{}):Promise.resolve({data:[paid]});}};
 await assert.rejects(fetchHistoryPage(client,id(1),null,25,10),/history_unavailable/);
 assert.deepEqual((await fetchHistoryPage(client,id(1),null,25,100)).rows,[paid]);
 assert.equal(calls,2);
});
