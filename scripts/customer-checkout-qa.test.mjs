import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runCheckout} from './customer-checkout-qa.mjs';
const API='https://vctyqqzedytovfsayqae.supabase.co',O='11111111-1111-4111-8111-111111111111',P='22222222-2222-4222-8222-222222222222',D='33333333-3333-4333-8333-333333333333',V='44444444-4444-4444-8444-444444444444';
const hash=x=>createHash('sha256').update(x).digest('hex');
const expected={owner:hash(O),project:hash(P),draft:hash(D)};
const token='e30.'+Buffer.from(JSON.stringify({sub:O,session_id:P,role:'authenticated',iss:API+'/auth/v1'})).toString('base64url')+'.fixture';
function mock({occupied=false,wrongMode=false,duplicate=false}={}){
 let n=0;const calls=[];
 return {calls,request:async(url,init)=>{
  assert.equal(new URL(url).origin,API);assert.equal(init.redirect,'error');const route=new URL(url).pathname;calls.push(route);
  let data;
  switch(route){
   case '/auth/v1/token':data={access_token:token};break;
   case '/auth/v1/user':data={id:O,email_confirmed_at:'yes'};break;
   case '/rest/v1/profiles':data=[];break;
   case '/rest/v1/site_projects':data=[{id:P,name:'BMW disposable customer QA',slug:'qa-site',status:'published'}];break;
   case '/rest/v1/site_drafts':data=[{id:D,revision:2,package_id:'tpl_biostudio_v1',package_version:'1.0.0',schema_version:1}];break;
   case '/rest/v1/rpc/load_site_draft':data=[{document:{site:{title:'BMW disposable QA edited'}}}];break;
   case '/rest/v1/rpc/get_my_site_publishing_entitlement':data=[{entitlement_status:'active',entitlement_type:'trial',starts_at:'2026-12-07T00:00:00Z',expires_at:'2026-12-08T00:00:00Z'}];break;
   case '/rest/v1/rpc/get_my_site_publishing_payment_history':data=n||occupied?[{project_id:P,order_id:V,plan_id:'publish_1_month',amount_minor:30000,duration_days:30,currency:'INR',order_status:'created',paid_at:null}]:[];break;
   case '/functions/v1/create-site-test-payment-order':n++;assert.equal(JSON.parse(init.body).projectId,P);assert.equal(JSON.parse(init.body).planId,'publish_1_month');data={mode:wrongMode?'live':'test',keyId:'rzp_test_fixture',orderId:duplicate&&n===2?'order_duplicate':'order_fixture',orderRecordId:V,amount:30000,currency:'INR',planId:'publish_1_month'};break;
   default:throw Error('unexpected request');
  }
  return new Response(JSON.stringify(data),{status:200});
 }};
}
const run=m=>runCheckout({email:'fixture@example.invalid',password:'fixture',expected,request:m.request,log:()=>{}});
test('one checkout intent and replay, never capture',async()=>{const m=mock();assert.equal(await run(m),true);assert.equal(m.calls.filter(x=>x.includes('/functions/')).length,2);});
test('existing orders block all provider writes',async()=>{const m=mock({occupied:true});assert.equal(await run(m),false);assert.ok(!m.calls.some(x=>x.includes('/functions/')));});
test('wrong mode stops immediately, duplicate result fails without further requests',async()=>{for(const opts of [{wrongMode:true},{duplicate:true}]){const m=mock(opts);assert.equal(await run(m),false);assert.equal(m.calls.filter(x=>x.includes('/functions/')).length,opts.wrongMode?1:2);}});
