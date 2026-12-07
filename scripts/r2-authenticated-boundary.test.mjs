import test from 'node:test';
import assert from 'node:assert/strict';
import {checkAuthenticatedR2Boundary} from './r2-authenticated-boundary.mjs';
import {API} from './preview-authenticated-policy.mjs';
const id='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222';
const token=(p={})=>'aaa.'+Buffer.from(JSON.stringify({role:'authenticated',sub:id,session_id:session,iss:API+'/auth/v1',...p})).toString('base64url')+'.ccc';
function fixture({role='member',projects=[],rpcStatus=403,rpcCode='42501'}={}){
 const calls=[];
 const request=async(url,init)=>{calls.push({url,init});assert.equal(new URL(url).origin,API);assert.equal(init.redirect,'error');
 if(url.endsWith('/auth/v1/user'))return Response.json({id});
 if(url.includes('/profiles?'))return Response.json([{platform_role:role}]);
 if(url.includes('/site_projects?'))return Response.json(projects);
 return Response.json({code:rpcCode},{status:rpcStatus});
 };return {calls,request};
}
test('real session boundary requires auth, non-owner profile and four explicit service denials',async()=>{
 const f=fixture();const result=await checkAuthenticatedR2Boundary({accessToken:token(),publicKey:'sb_publishable_fixture',request:f.request});
 assert.deepEqual(result,{verifiedAuth:true,nonOwner:true,projectInventory:'empty',denied:4});
 assert.equal(f.calls.length,7);assert.ok(f.calls.every(c=>c.init.headers.apikey==='sb_publishable_fixture'));
 assert.deepEqual(f.calls.slice(3).map(c=>new URL(c.url).pathname.split('/').at(-1)),['authorize_site_r2_owner_read','get_site_r2_asset_metadata','get_site_r2_public_read_document','list_site_r2_account_cleanup']);
});
test('wrong project, anonymous, service credential or missing session fails before transport',async()=>{
 for(const p of [{iss:'https://gttcbcmwibafbvkebhhh.supabase.co/auth/v1'},{role:'service_role'},{session_id:null},{is_anonymous:true}])await assert.rejects(checkAuthenticatedR2Boundary({accessToken:token(p),publicKey:'sb_publishable_fixture',request:()=>assert.fail('network')}));
 await assert.rejects(checkAuthenticatedR2Boundary({accessToken:token(),publicKey:'sb_secret_fixture',request:()=>assert.fail('network')}));
});
test('owner profile cannot enter the QA inventory check',async()=>{const f=fixture({role:'owner'});await assert.rejects(checkAuthenticatedR2Boundary({accessToken:token(),publicKey:'sb_publishable_fixture',request:f.request}));assert.equal(f.calls.length,2)});
test('200 or generic 401 without explicit database permission denial does not pass',async()=>{for(const [rpcStatus,rpcCode] of [[200,'42501'],[401,'other']]){const f=fixture({rpcStatus,rpcCode});await assert.rejects(checkAuthenticatedR2Boundary({accessToken:token(),publicKey:'sb_publishable_fixture',request:f.request}));}});
test('existing projects are reported as a category only',async()=>{const f=fixture({projects:[{id}]});const r=await checkAuthenticatedR2Boundary({accessToken:token(),publicKey:'sb_publishable_fixture',request:f.request});assert.equal(r.projectInventory,'one');assert.ok(!JSON.stringify(r).includes(id));});
