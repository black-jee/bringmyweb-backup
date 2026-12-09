import {test} from "node:test";
import assert from "node:assert/strict";
import {discoverCommercialTestRefunds,parseCommercialRefundReviewRequest} from "../../supabase/functions/_shared/commercial-test-refund-discovery.js";
const payment={id:"pay_fixture",entity:"payment",order_id:"order_fixture",currency:"INR",amount:39900,amount_refunded:1500,status:"captured",captured:true};
const refund=(i,amount=1500,status="processed")=>({id:"rfnd_fixture_"+i,entity:"refund",payment_id:payment.id,currency:"INR",amount,status});
function fixture(pages,{before={},after={},maxPages=3}={}){
 let reads=0;const paths=[];
 const providerGet=async path=>{paths.push(path);if(path==="payments/pay_fixture"){return {ok:true,body:{...payment,...(reads++?after:before)}};}const n=Number(path.split("skip=")[1])/100;const items=pages[n]??[];return {ok:true,body:{entity:"collection",count:items.length,items}};};
 return {paths,run:()=>discoverCommercialTestRefunds({payment:payment.id,providerGet,maxPages})};
}
test("two processed refunds sum exactly to stable provider total, without payout authorization",async()=>{const t=fixture([[refund(1,500),refund(2,1000)]]);const r=await t.run();assert.equal(r.complete,true);assert.equal(r.payable,false);assert.equal(r.processedMinor,1500);assert.deepEqual(r.processedIds,["rfnd_fixture_1","rfnd_fixture_2"]);});
test("zero refund snapshot is complete only with stable zero provider total",async()=>{assert.equal((await fixture([[]],{before:{amount_refunded:0},after:{amount_refunded:0}}).run()).complete,true);assert.equal((await fixture([[]]).run()).complete,false);});
test("pending refund or changing provider total prevents complete review",async()=>{assert.equal((await fixture([[refund(1),refund(2,100,"pending")]]).run()).complete,false);assert.equal((await fixture([[refund(1)]],{after:{amount_refunded:1600}}).run()).complete,false);});
test("failed refund does not enter processed total",async()=>{const r=await fixture([[refund(1),refund(2,100,"failed")]]).run();assert.equal(r.complete,true);assert.equal(r.processedIds.length,1);});
test("full pages are bounded and a missing terminal page is never complete",async()=>{const items=Array.from({length:100},(_,i)=>refund(i,15));assert.equal((await fixture([items],{maxPages:1}).run()).complete,false);assert.equal((await fixture([items,[]]).run()).complete,true);});
test("duplicate, foreign, malformed and excessive refund facts fail closed",async()=>{for(const items of [[refund(1),refund(1)],[{...refund(1),payment_id:"pay_other"}],[{...refund(1),currency:"USD"}],[refund(1,30000),refund(2,30000)]])await assert.rejects(fixture([items]).run());});
test("invalid payment or page limit rejects discovery",async()=>{await assert.rejects(fixture([[]],{before:{captured:false}}).run());await assert.rejects(fixture([[]],{maxPages:11}).run());});

test("internal request names exactly one provider identifier and cannot supply amounts or release overrides",()=>{
 assert.deepEqual(parseCommercialRefundReviewRequest({refundId:"rfnd_fixture"}),{kind:"refund",id:"rfnd_fixture"});
 assert.deepEqual(parseCommercialRefundReviewRequest({paymentId:"pay_fixture"}),{kind:"inventory",id:"pay_fixture"});
 for(const body of [null,[],{}, {paymentId:"pay_fixture",refundId:"rfnd_fixture"},{refundId:"rfnd_fixture",amount:5},{paymentId:"pay_fixture",maxPages:100},{paymentId:"pay_fixture",mode:"live"},{paymentId:"../../secret"},{refundId:"pay_fixture"}])assert.throws(()=>parseCommercialRefundReviewRequest(body));
});

test("refund inventory rejects coerced provider order identifiers on either read",async()=>{
 for(const order_id of [["order_fixture"],{toString:()=>"order_fixture"},null,123]){
  await assert.rejects(fixture([[refund(1)]],{before:{order_id}}).run(),/refund_inventory_payment_invalid/);
  await assert.rejects(fixture([[refund(1)]],{after:{order_id}}).run(),/refund_inventory_payment_invalid/);
 }
});
