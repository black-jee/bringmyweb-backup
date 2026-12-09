import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCommercialTestOrderPayload } from '../../supabase/functions/_shared/commercial-test-order-payload.js';
const id = n => '00000000-0000-4000-8000-'+String(n).padStart(12, '0');
const order = Object.freeze({order_id:id(1), quote_id:id(2), reservation_id:id(3), payment_mode:'test',currency:'INR',receipt:'test_0123456789abcdef0123456789abcdef',amount_minor:51000,duration_days:90});

test('private 90-day offer preserves the exact frozen amount', () => {
  assert.deepEqual(buildCommercialTestOrderPayload(order), {
    amount:51000,currency:'INR',receipt:order.receipt,partial_payment:false,
    notes:{publishing_quote_id:id(2),duration_days:'90'},
  });
});
test('all candidate amounts and annual terms use server values, not a price table', () => {
  for (const [amount_minor,duration_days] of [[54900,90],[69900,90],[74900,90],[89900,90],[199900,365],[249900,365],[61234,90]]) {
    const result=buildCommercialTestOrderPayload({...order,amount_minor,duration_days});
    assert.equal(result.amount,amount_minor);
    assert.equal(result.notes.duration_days,String(duration_days));
  }
});
test('catalogue edits and client-looking extra fields cannot rewrite the frozen amount', () => {
  const result=buildCommercialTestOrderPayload({...order,amount:1,days:1,revision:99,regular_minor:69900});
  assert.equal(result.amount,51000);
  assert.equal(result.notes.duration_days,'90');
  assert.equal(Object.hasOwn(result,'revision'),false);
});
for (const [key,value] of [['payment_mode','live'],['payment_mode',undefined],['currency','USD'],['amount_minor',49999],['amount_minor',10000001],['amount_minor',51000.5],['amount_minor','51000'],['amount_minor',NaN],['duration_days',30],['duration_days','90'],['quote_id',null],['reservation_id','invalid'],['order_id',null],['receipt','bad receipt'],['receipt','x'.repeat(41)]]) {
  test('fails closed: '+key+' = '+String(value), () => {
    assert.throws(()=>buildCommercialTestOrderPayload({...order,[key]:value}),/invalid_frozen_commercial_test_order/);
  });
}
test('missing order fails closed',()=>assert.throws(()=>buildCommercialTestOrderPayload(null),/invalid_frozen_commercial_test_order/));

// Use the existing provider-claim implementation unchanged. The admin and
// provider are mocks: these tests never create a Razorpay order or payment.
import { createClaimedBaseOrder } from '../../supabase/functions/_shared/claimed-base-order.ts';
const claim = 'claim_site_test_payment_provider_request';
const attach = 'attach_site_test_payment_provider_order';
const unknown = 'mark_site_test_payment_order_provider_unknown';
function fixture() {
  const calls=[];
  let state='pending', posts=0;
  const admin={async rpc(name,args) {
    calls.push(name);
    assert.equal(args.p_order_id,order.order_id);
    if(name===claim) { if(state!=='pending') return {data:false};state='requesting';return {data:true}; }
    if(name===attach) { assert.equal(state,'requesting');state='created';return {data:true}; }
    if(name===unknown) {state='provider_unknown';return {data:true};}
    throw new Error('unexpected RPC');
  }};
  const post=async(overrides={})=>{
    posts++;
    const payload=buildCommercialTestOrderPayload(order);
    return {ok:true,body:{...payload,id:'order_fixture',status:'created',...overrides}};
  };
  return {admin,post,calls,get state(){return state},get posts(){return posts}};
}
test('existing claim adapter accepts a synthetic ₹510 provider order', async()=>{
  const f=fixture();
  const result=await createClaimedBaseOrder('test',f.admin,order,()=>f.post());
  assert.deepEqual(result,{status:200,providerId:'order_fixture'});
  assert.deepEqual(f.calls,[claim,attach]);
});
for(const overrides of [{amount:70000},{currency:'USD'},{receipt:'wrong'},{status:'attempted'}]) {
  test('mismatched provider response stays recoverable: '+Object.keys(overrides)[0],async()=>{
    const f=fixture();
    const result=await createClaimedBaseOrder('test',f.admin,order,()=>f.post(overrides));
    assert.equal(result.status,503);
    assert.equal(result.body.reconciliationRequired,true);
    assert.equal(f.state,'provider_unknown');
    assert.deepEqual(f.calls,[claim,unknown]);
    const retry=await createClaimedBaseOrder('test',f.admin,order,()=>f.post());
    assert.equal(retry.status,409);
    assert.equal(f.posts,1);
  });
}
test('concurrent claims with a mock atomic claim permit only one provider POST',async()=>{
  const f=fixture();
  const results=await Promise.all([1,2].map(()=>createClaimedBaseOrder('test',f.admin,order,()=>f.post())));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal(f.posts,1);
});
test('provider timeout leaves a durable reconciliation requirement in the mock',async()=>{
  const f=fixture();
  const result=await createClaimedBaseOrder('test',f.admin,order,async()=>{throw new Error('timeout')});
  assert.equal(result.status,503);
  assert.equal(f.state,'provider_unknown');
  const retry=await createClaimedBaseOrder('test',f.admin,order,()=>f.post());
  assert.equal(retry.status,409);
  assert.equal(f.posts,0);
});

test("monthly payload requires exact fixed plan identity and amount",()=>{
 const monthly={...order,plan_id:"commercial_test_monthly",price_reason:"monthly",duration_days:30,amount_minor:39900,renewal_minor:39900};
 assert.equal(buildCommercialTestOrderPayload(monthly).amount,39900);
 for(const bad of [{plan_id:"commercial_test_flex"},{price_reason:"standard"},{duration_days:29},{renewal_minor:45000},{flex_daily_minor:1330},{exception_discount_bps:100},{amount_minor:999},{payment_mode:"live"}])assert.throws(()=>buildCommercialTestOrderPayload({...monthly,...bad}));
});
