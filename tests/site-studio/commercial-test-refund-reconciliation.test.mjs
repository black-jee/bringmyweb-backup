import {test} from "node:test";
import assert from "node:assert/strict";
import {reconcileCommercialTestRefund} from "../../supabase/functions/_shared/commercial-test-refund-reconciliation.js";
const refund={id:"rfnd_fixture",entity:"refund",payment_id:"pay_fixture",amount:1500,currency:"INR",status:"processed",created_at:200};
const payment={id:"pay_fixture",entity:"payment",order_id:"order_fixture",amount:39900,currency:"INR",status:"captured",captured:true,amount_refunded:1500,created_at:100};
function fixture(f={},p={},saved={recorded:true,duplicate:false,order_id:"00000000-0000-4000-8000-000000000001"}){
 const reads=[],writes=[];
 return {reads,writes,run:()=>reconcileCommercialTestRefund({refund:refund.id,now:300000,providerGet:async path=>{reads.push(path);return {ok:true,body:path.startsWith("refunds/")?{...refund,...f}:{...payment,...p}};},recordRefund:async args=>{writes.push(args);return saved;}})};
}
test("processed refund reads both provider records and uses provider amounts only",async()=>{
 const t=fixture();const r=await t.run();assert.equal(r.recorded,true);assert.deepEqual(t.reads,["refunds/rfnd_fixture","payments/pay_fixture"]);assert.equal(t.writes.length,1);assert.equal(t.writes[0].p_amount,1500);assert.equal(t.writes[0].p_capture_amount,39900);
});
test("pending and failed refunds cannot adjust balances",async()=>{for(const status of ["pending","failed"]){const t=fixture({status});assert.equal((await t.run()).recorded,false);assert.equal(t.writes.length,0);assert.equal(t.reads.length,1);}});
test("full refunded payment accepted with matching capture evidence",async()=>{const t=fixture({amount:39900},{status:"refunded",amount_refunded:39900});assert.equal((await t.run()).recorded,true);});
test("invalid refund evidence fails closed",async()=>{for(const f of [{id:"rfnd_wrong"},{currency:"USD"},{amount:0},{amount:1.5},{created_at:301},{status:"unknown"},{payment_id:"../../secret"}]){const t=fixture(f);await assert.rejects(t.run());assert.equal(t.writes.length,0);}});
test("mismatched payment evidence fails closed",async()=>{for(const p of [{id:"pay_other"},{order_id:"bad"},{currency:"USD"},{amount:1000},{captured:false},{amount_refunded:1499},{amount_refunded:40000},{created_at:201}]){const t=fixture({},p);await assert.rejects(t.run());assert.equal(t.writes.length,0);}});
test("unconfirmed database result never reports success",async()=>{await assert.rejects(fixture({}, {}, {recorded:false}).run());});
test("database retry is reported without another financial effect",async()=>{const t=fixture({}, {}, {recorded:true,duplicate:true,order_id:"00000000-0000-4000-8000-000000000001"});assert.equal((await t.run()).duplicate,true);});

test("only payment entities can support a verified refund",async()=>{
 for(const entity of [undefined,null,"refund","order"]){const t=fixture({}, {entity});await assert.rejects(t.run(),/refund_payment_mismatch/);assert.equal(t.writes.length,0);}
});
test("database acknowledgment must identify a canonical local order UUID",async()=>{
 for(const order_id of ["", "order-local", "order_fixture", null, undefined, []]){const t=fixture({}, {}, {recorded:true,duplicate:false,order_id});await assert.rejects(t.run(),/refund_evidence_unconfirmed/);}
});
