import test from 'node:test';
import assert from 'node:assert/strict';
import {createR2UploadAuthorization} from './upload-authorization.mjs';
const ownerId='11111111-1111-4111-8111-111111111111',sessionId='33333333-3333-4333-8333-333333333333',projectId='22222222-2222-4222-8222-222222222222';
const input={ownerId,projectId,assetId:'ast_r2_example123',bytes:100};
const token=(claims={sub:ownerId,session_id:sessionId})=>'aaa.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.ccc';
function fixture(value=true){const calls=[];const auth=createR2UploadAuthorization({verifiedOwner:async t=>{calls.push(['auth',t]);return ownerId;},rpc:async(name,args)=>{calls.push([name,args]);return value;}});return {auth,calls};}
test('verified token binds exact owner and session to atomic reservation',async()=>{const {auth,calls}=fixture();const t=token(),session=await auth.verify(t);assert.equal(await auth.reserve(session,input),true);assert.deepEqual(calls,[['auth',t],['reserve_site_r2_session_upload',{p_owner_user_id:ownerId,p_session_id:sessionId,p_project_id:projectId,p_asset_id:input.assetId,p_bytes:100}]]);});
test('malformed token never reaches Auth',async()=>{const {auth,calls}=fixture();assert.equal(await auth.verify('bad'),null);assert.equal(calls.length,0);});
test('invalid or mismatched claims cannot reserve',async()=>{for(const claims of [{sub:projectId,session_id:sessionId},{sub:ownerId},{sub:ownerId,session_id:'bad'}]){const {auth,calls}=fixture();assert.equal(await auth.verify(token(claims)),null);assert.equal(calls.length,1);}});
test('caller fabricated session cannot access reservation RPC',async()=>{const {auth,calls}=fixture();assert.equal(await auth.reserve({ownerId,sessionId},input),false);assert.equal(calls.length,0);});
test('session from another request adapter is not trusted',async()=>{const a=fixture(),b=fixture();assert.equal(await b.auth.reserve(await a.auth.verify(token()),input),false);assert.equal(b.calls.length,0);});
test('legacy namespace, mismatched owner, oversized file and invalid project fail before RPC',async()=>{const {auth,calls}=fixture(),session=await auth.verify(token());for(const patch of [{assetId:'ast_legacy123'},{ownerId:projectId},{bytes:3145729},{projectId:'bad'}])assert.equal(await auth.reserve(session,{...input,...patch}),false);assert.equal(calls.length,1);});
test('revoked session or ambiguous RPC result cannot authorize PUT',async()=>{for(const result of [false,null,'true']){const {auth}=fixture(result);assert.equal(await auth.reserve(await auth.verify(token()),input),false);}});
test('Auth rejection prevents claim use',async()=>{const auth=createR2UploadAuthorization({verifiedOwner:async()=>null,rpc:()=>assert.fail('rpc')});assert.equal(await auth.verify(token()),null);});
