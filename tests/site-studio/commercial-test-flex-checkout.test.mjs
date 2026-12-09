import test from "node:test";
import assert from "node:assert/strict";
import {runCommercialTestCheckout} from "../../supabase/functions/_shared/commercial-test-checkout.js";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",flag:"true",lane:"true",mode:"test",keyId:"rzp_test_fixture"};
const request={quoteId:id(1),reservationId:id(2)};
const frozen={order_id:id(3),quote_id:id(1),reservation_id:id(2),project_id:id(4),plan_id:"commercial_test_flex",price_reason:"flex",duration_days:1,flex_daily_minor:1500,amount_minor:1500,currency:"INR",receipt:"test_flex",payment_mode:"test",order_status:"pending",provider_order_id:null};
function fixture(overrides={},provider={},rpcError=null,timeout=false){
 let state="pending",posts=0,claims=0;
 const admin={async rpc(name,args){assert.equal(args.p_order_id,frozen.order_id);if(name==="claim_site_test_payment_provider_request"){claims++;if(state!=="pending")return {data:false};state="requesting";return {data:true};}if(name==="attach_site_test_payment_provider_order"){assert.equal(state,"requesting");state="created";return {data:true};}if(name==="mark_site_test_payment_order_provider_unknown"){state="provider_unknown";return {data:true};}throw Error("unexpected RPC");}};
 const userClient={async rpc(name,args){assert.equal(name,"commercial_test_submit_reservation");assert.equal(args.p_quote,request.quoteId);assert.equal(args.p_reservation,request.reservationId);return {data:{...frozen,...overrides},error:rpcError};}};
 const post=async payload=>{posts++;assert.equal(state,"requesting");assert.equal(payload.partial_payment,false);assert.equal(payload.amount,overrides.amount_minor??1500);if(timeout)throw Error("timeout");return {ok:true,body:{...payload,id:"order_flex_fixture",status:"created",...provider}};};
 return {run:()=>runCommercialTestCheckout({request,config,userClient,admin,post}),get posts(){return posts},get claims(){return claims},get state(){return state}};
}
test("all Flex durations and both proposed rates use exact frozen provider amount",async()=>{
 for(let days=1;days<=30;days++)for(const rate of [1500,1900]){const f=fixture({duration_days:days,flex_daily_minor:rate,amount_minor:days*rate});const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.amount,days*rate);assert.equal(r.body.durationDays,days);assert.equal(r.body.planId,"commercial_test_flex");assert.equal(f.posts,1);}
});
test("malformed Flex terms or regular low price never claim",async()=>{
 for(const bad of [{amount_minor:1},{duration_days:31},{flex_daily_minor:999},{price_reason:"personal"},{plan_id:"commercial_test_90d"},{payment_mode:"live"},{duration_days:90,price_reason:"standard",plan_id:"commercial_test_90d",flex_daily_minor:null,amount_minor:49999}]){const f=fixture(bad);assert.equal((await f.run()).status,503);assert.equal(f.claims,0);assert.equal(f.posts,0);}
});
test("disabled Flex release rejects before provider claim",async()=>{const f=fixture({}, {}, {message:"flex_checkout_unavailable"});const r=await f.run();assert.equal(r.status,503);assert.equal(r.body.error,"flex_checkout_unavailable");assert.equal(f.posts,0);assert.equal(f.claims,0);});
test("duplicate concurrent claims and paid replay do not create another order",async()=>{const f=fixture();const r=await Promise.all([f.run(),f.run()]);assert.equal(r.filter(x=>x.status===200).length,1);assert.equal(r.filter(x=>x.status===409).length,1);assert.equal(f.posts,1);const paid=fixture({order_status:"paid"});assert.equal((await paid.run()).status,409);assert.equal(paid.posts,0);});
test("provider mismatch or timeout stays recoverable without a second POST",async()=>{for(const f of [fixture({}, {amount:9000}),fixture({}, {},null,true)]){assert.equal((await f.run()).status,503);assert.equal(f.state,"provider_unknown");assert.equal((await f.run()).status,409);assert.equal(f.posts,1);}});
