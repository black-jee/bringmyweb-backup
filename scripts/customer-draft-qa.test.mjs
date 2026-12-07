import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runDraftAcceptance} from './customer-draft-qa.mjs';
const ID='11111111-1111-4111-8111-111111111111',P='22222222-2222-4222-8222-222222222222',D='33333333-3333-4333-8333-333333333333',API='https://vctyqqzedytovfsayqae.supabase.co';
const expectedHash=createHash('sha256').update(ID).digest('hex');
const token='e30.'+Buffer.from(JSON.stringify({sub:ID,session_id:P,role:'authenticated',iss:API+'/auth/v1'})).toString('base64url')+'.fixture';
function mock({foreign=false,occupied=false,profile=false,saveFailure=false}={}){
 const calls=[];let document,revision=1,created=false;
 return {calls,request:async(url,init)=>{
  assert.equal(new URL(url).origin,API);assert.equal(init.redirect,'error');const route=new URL(url).pathname;calls.push(route);
  const body=init.body?JSON.parse(init.body):null;
  let data,status=200;
  switch(route){
   case '/auth/v1/token':data={access_token:token};break;
   case '/auth/v1/user':data={id:foreign?P:ID,email_confirmed_at:'fixture'};break;
   case '/rest/v1/profiles':data=profile?[{platform_role:'owner'}]:[];break;
   case '/rest/v1/site_projects':data=created||occupied?[{id:P}]:[];break;
   case '/rest/v1/rpc/create_site_draft':assert.equal(created,false);created=true;document=body.p_document;data=[{project_id:P,site_draft_id:D,revision}];break;
   case '/rest/v1/rpc/load_site_draft':assert.equal(body.p_site_draft_id,D);data=[{site_draft_id:D,revision,package_id:'tpl_biostudio_v1',package_version:'1.0.0',schema_version:1,document}];break;
   case '/rest/v1/rpc/save_site_draft':assert.equal(body.p_site_draft_id,D);assert.equal(body.p_expected_revision,revision);if(saveFailure){status=409;data={};break;}document=body.p_document;data=++revision;break;
   default:throw Error('unexpected request');
  }
  return new Response(JSON.stringify(data),{status});
 }};
}
const run=(m,options={})=>runDraftAcceptance({email:'fixture@example.invalid',password:'fixture-only',expectedHash,request:m.request,log:()=>{},...options});
test('exact one creation, one save and two loads, no publish or payment',async()=>{const m=mock();assert.equal(await run(m),true);assert.equal(m.calls.filter(x=>x.endsWith('/create_site_draft')).length,1);assert.equal(m.calls.filter(x=>x.endsWith('/save_site_draft')).length,1);assert.equal(m.calls.filter(x=>x.endsWith('/load_site_draft')).length,2);});
test('missing credentials never contact provider',async()=>{const m=mock();assert.equal(await run(m,{password:''}),false);assert.deepEqual(m.calls,[]);});
test('wrong designated identity, mismatched Auth, owner profile and occupied fixture deny every draft mutation',async()=>{for(const [opts,override] of [[{}, {expectedHash:'wrong'}],[{foreign:true},{}],[{profile:true},{}],[{occupied:true},{}]]){const m=mock(opts);assert.equal(await run(m,override),false);assert.ok(!m.calls.some(x=>x.includes('/rpc/')));}});
test('failed save leaves single fixture, no retries or deletion',async()=>{const m=mock({saveFailure:true});assert.equal(await run(m),false);assert.equal(m.calls.filter(x=>x.endsWith('/save_site_draft')).length,1);assert.ok(!m.calls.some(x=>/delete|publish|payment/.test(x)));});
