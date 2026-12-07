import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runTrial} from './customer-trial-qa.mjs';
const API='https://vctyqqzedytovfsayqae.supabase.co',O='11111111-1111-4111-8111-111111111111',P='22222222-2222-4222-8222-222222222222',D='33333333-3333-4333-8333-333333333333',V='44444444-4444-4444-8444-444444444444';
const hash=x=>createHash('sha256').update(x).digest('hex');
const expected={owner:hash(O),project:hash(P),draft:hash(D)};
const token='e30.'+Buffer.from(JSON.stringify({sub:O,session_id:P,role:'authenticated',iss:API+'/auth/v1'})).toString('base64url')+'.fixture';
function mock({wrong=false,already=false,extend=false}={}){
 let n=0;const calls=[];
 return {calls,request:async(url,init)=>{
  assert.equal(new URL(url).origin,API);assert.equal(init.redirect,'error');const route=new URL(url).pathname;calls.push(route);
  let data;
  switch(route){
   case '/auth/v1/token':data={access_token:token};break;
   case '/auth/v1/user':data={id:O,email_confirmed_at:'yes'};break;
   case '/rest/v1/profiles':data=[];break;
   case '/rest/v1/site_projects':data=[{id:wrong?D:P,name:'BMW disposable customer QA',slug:'qa-site',status:'draft'}];break;
   case '/rest/v1/site_drafts':data=[{id:D,revision:2,package_id:'tpl_biostudio_v1',package_version:'1.0.0',schema_version:1}];break;
   case '/rest/v1/rpc/load_site_draft':data=[{document:{site:{title:'BMW disposable QA edited'}}}];break;
   case '/rest/v1/rpc/get_my_site_publishing_entitlement':data=[{entitlement_status:n||already?'active':'eligible',entitlement_type:'trial',starts_at:'2026-12-07T00:00:00Z',expires_at:n>1&&extend?'2026-12-09T00:00:00Z':'2026-12-08T00:00:00Z'}];break;
   case '/rest/v1/rpc/get_published_site':assert.ok(!('Authorization'in init.headers));data=n?[{project_id:P,document:{site:{title:'BMW disposable QA edited'}}}]:[];break;
   case '/rest/v1/rpc/publish_site_version':assert.deepEqual(JSON.parse(init.body),{p_site_draft_id:D,p_expected_revision:2});data=[{project_id:P,slug:'qa-site',version_id:V,version_number:++n}];break;
   default:throw Error('unexpected request');
  }
  return new Response(JSON.stringify(data),{status:200});
 }};
}
const run=m=>runTrial({email:'fixture@example.invalid',password:'fixture',expected,request:m.request,log:()=>{}});
test('two exact publications, public read anonymous, 24h unchanged',async()=>{const m=mock();assert.equal(await run(m),true);assert.equal(m.calls.filter(x=>x.endsWith('/publish_site_version')).length,2);});
test('wrong project and prior trial prevent publishing',async()=>{for(const opts of [{wrong:true},{already:true}]){const m=mock(opts);assert.equal(await run(m),false);assert.ok(!m.calls.some(x=>x.endsWith('/publish_site_version')));}});
test('unexpected expiry extension fails acceptance without more mutations',async()=>{const m=mock({extend:true});assert.equal(await run(m),false);assert.equal(m.calls.filter(x=>x.endsWith('/publish_site_version')).length,2);});
