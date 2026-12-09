import assert from 'node:assert/strict';
import test from 'node:test';
import {isCommercialTestCheckoutEnabled,parseCommercialCheckoutRequest,runCommercialTestCheckout} from '../../supabase/functions/_shared/commercial-test-checkout.js';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const config=Object.freeze({url:'https://vctyqqzedytovfsayqae.supabase.co',flag:'true',lane:'true',mode:'test',keyId:'rzp_test_fixture'});
const request=Object.freeze({quoteId:id(1),reservationId:id(2)});
const frozen=Object.freeze({order_id:id(3),quote_id:id(1),reservation_id:id(2),project_id:id(4),plan_id:'commercial_test_90d',duration_days:90,amount_minor:51000,currency:'INR',receipt:'test_fixture',payment_mode:'test',order_status:'pending',provider_order_id:null});
function fixture({order={},error=null,provider={},throwPost=false}={}) {
  let state='pending',posts=0,submits=0,claims=0;
  const userClient={async rpc(name,args){submits++;assert.equal(name,'commercial_test_submit_reservation');assert.deepEqual(args,{p_quote:request.quoteId,p_reservation:request.reservationId});return {data:{...frozen,...order},error};}};
  const admin={async rpc(name,args){assert.equal(args.p_order_id,frozen.order_id);if(name==='claim_site_test_payment_provider_request'){claims++;if(state!=='pending')return {data:false};state='requesting';return {data:true};}if(name==='attach_site_test_payment_provider_order'){assert.equal(state,'requesting');state='created';return {data:true};}if(name==='mark_site_test_payment_order_provider_unknown'){state='provider_unknown';return {data:true};}throw Error('unexpected RPC');}};
  const post=async payload=>{posts++;assert.equal(state,'requesting');assert.equal(payload.amount,order.amount_minor??51000);assert.equal(payload.partial_payment,false);if(throwPost)throw Error('timeout');return {ok:true,body:{...payload,id:'order_fixture',status:'created',...provider}};};
  const run=overrides=>runCommercialTestCheckout({request,config,userClient,admin,post,...overrides});
  return {run,get posts(){return posts},get submits(){return submits},get claims(){return claims},get state(){return state}};
}
test('commercial path is restricted to canonical Testing001 and explicit test flags',()=>{
  assert.equal(isCommercialTestCheckoutEnabled(config),true);
  for(const override of [{url:'https://gttcbcmwibafbvkebhhh.supabase.co'},{url:config.url+'.evil.example'},{url:config.url+'/rest/v1'},{url:config.url+'?x=1'},{flag:undefined},{flag:'false'},{lane:'false'},{mode:'live'},{keyId:'rzp_live_fixture'}]) assert.equal(isCommercialTestCheckoutEnabled({...config,...override}),false);
});
test('disabled path does not call either database or provider',async()=>{const f=fixture();assert.equal((await f.run({config:{...config,flag:'false'}})).status,503);assert.deepEqual([f.submits,f.claims,f.posts],[0,0,0]);});
test('request permits only exact reservation and quote IDs',()=>{assert.deepEqual(parseCommercialCheckoutRequest(request),request);for(const body of [null,[],{}, {...request,amount:1},{...request,planId:'publish_1_month'},{...request,projectId:id(4)},{quoteId:id(1)}, {...request,reservationId:'invalid'}]) assert.throws(()=>parseCommercialCheckoutRequest(body),/commercial_request_invalid/);});
test('private ₹510 checkout uses the frozen amount and returns matching identifiers',async()=>{const f=fixture();const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.amount,51000);assert.equal(r.body.orderId,'order_fixture');assert.equal(r.body.projectId,id(4));assert.equal(r.body.mode,'test');assert.equal(r.body.durationDays,90);assert.equal(f.posts,1);});
test('annual amount is not derived from the legacy price catalogue',async()=>{const f=fixture({order:{amount_minor:249900,plan_id:'commercial_test_365d',duration_days:365}});const r=await f.run();assert.equal(r.body.amount,249900);assert.equal(r.body.durationDays,365);});
for(const override of [{quote_id:id(9)},{reservation_id:id(9)},{project_id:'bad'},{plan_id:'publish_1_month'},{payment_mode:'live'},{amount_minor:1},{currency:'USD'},{order_status:'unexpected'}]) test('bad server contract cannot claim: '+Object.keys(override)[0],async()=>{const f=fixture({order:override});assert.equal((await f.run()).status,503);assert.equal(f.claims,0);assert.equal(f.posts,0);});
for(const status of ['requesting','provider_unknown','captured_pending_fulfillment','failed','paid']) test('replay never starts new POST: '+status,async()=>{const f=fixture({order:{order_status:status}});const r=await f.run();assert.equal(r.status,409);assert.equal(f.claims,0);assert.equal(f.posts,0);if(status==='paid')assert.equal(r.body.alreadyPaid,true);if(['requesting','provider_unknown','captured_pending_fulfillment'].includes(status))assert.equal(r.body.reconciliationRequired,true);});
test('already created order reopens the same provider order',async()=>{const f=fixture({order:{order_status:'created',provider_order_id:'order_existing'}});const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.orderId,'order_existing');assert.equal(f.posts,0);});
test('unexpected provider identity on pending order is not retried',async()=>{const f=fixture({order:{provider_order_id:'order_existing'}});assert.equal((await f.run()).status,409);assert.equal(f.claims,0);});
test('database release rejection and unknown errors stay safe',async()=>{for(const [error,expected,status] of [[{message:'commercial_quote_checkout_unavailable'},'commercial_quote_checkout_unavailable',503],[{message:'commercial_offer_changed'},'commercial_offer_changed',409],[{message:'private data',code:'42501'},'site_not_available',404],[{message:'private data'},'commercial_order_unavailable',503]]){const f=fixture({error});const r=await f.run();assert.equal(r.status,status);assert.equal(r.body.error,expected);assert.equal(f.posts,0);}});
test('concurrent mock claims allow exactly one provider POST',async()=>{const f=fixture();const results=await Promise.all([f.run(),f.run()]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(f.posts,1);});
for(const opts of [{throwPost:true},{provider:{amount:70000}},{provider:{receipt:'wrong'}}]) test('uncertain response requires recovery '+JSON.stringify(opts),async()=>{const f=fixture(opts);const r=await f.run();assert.equal(r.status,503);assert.equal(r.body.reconciliationRequired,true);assert.equal(f.state,'provider_unknown');assert.equal((await f.run()).status,409);assert.equal(f.posts,1);});

test("monthly checkout uses frozen amount and distinct plan identifier",async()=>{
 const f=fixture({order:{plan_id:"commercial_test_monthly",price_reason:"monthly",duration_days:30,amount_minor:39900,renewal_minor:39900}});
 const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.planId,"commercial_test_monthly");assert.equal(r.body.amount,39900);assert.equal(r.body.durationDays,30);assert.equal(f.posts,1);
});
test("monthly gate denial prevents provider claim and post",async()=>{
 const f=fixture({error:{message:"monthly_checkout_unavailable"}});
 const r=await f.run();assert.equal(r.status,503);assert.equal(r.body.error,"monthly_checkout_unavailable");assert.equal(f.claims,0);assert.equal(f.posts,0);
});
test("monthly cannot masquerade as a 30-day Flex order",async()=>{
 const f=fixture({order:{plan_id:"commercial_test_flex",price_reason:"monthly",duration_days:30,amount_minor:39900,renewal_minor:39900}});
 assert.equal((await f.run()).status,503);assert.equal(f.claims,0);assert.equal(f.posts,0);
});
