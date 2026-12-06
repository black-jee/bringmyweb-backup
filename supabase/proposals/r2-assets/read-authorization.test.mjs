import test from 'node:test';
import assert from 'node:assert/strict';
import { createR2ReadAuthorization } from './read-authorization.mjs';
const owner='11111111-1111-4111-8111-111111111111', project='22222222-2222-4222-8222-222222222222', session='33333333-3333-4333-8333-333333333333', asset='ast_example123';
const token=(claims={sub:owner,session_id:session})=>'aaa.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.ccc';
function fixture(value, verified=owner) {
  const calls=[];
  const auth=createR2ReadAuthorization({verifiedOwner:async t=>{calls.push(['auth',t]);return verified;},rpc:async (name,args)=>{calls.push([name,args]);return value;},collectReferencedAssetIds:doc=>new Set(doc.ids||[])});
  return {auth,calls};
}
test('owner verifies the exact token before binding session and identity to RPC',async()=>{const {auth,calls}=fixture(true);assert.equal(await auth.owner(token(),project,asset),true);assert.deepEqual(calls,[['auth',token()],['authorize_site_r2_owner_read',{p_owner_user_id:owner,p_session_id:session,p_project_id:project,p_asset_id:asset}]]);});
test('invalid or mismatched session is denied before privileged RPC',async()=>{for(const claims of [{sub:project,session_id:session},{sub:owner},{sub:owner,session_id:'bad'}]){const {auth,calls}=fixture(true);assert.equal(await auth.owner(token(claims),project,asset),false);assert.equal(calls.length,1);}});
test('unverified token cannot reach privileged RPC',async()=>{const {auth,calls}=fixture(true,null);assert.equal(await auth.owner(token(),project,asset),false);assert.equal(calls.length,1);});
test('owner requires exact boolean true',async()=>{for(const value of [null,false,'true',1,[]])assert.equal(await fixture(value).auth.owner(token(),project,asset),false);});
test('invalid identifiers do not use auth or RPC',async()=>{const {auth,calls}=fixture(true);assert.equal(await auth.owner(token(),'bad',asset),false);assert.equal(await auth.public(project,'bad'),false);assert.equal(calls.length,0);});
test('public reference uses exact current document asset ID',async()=>{const {auth,calls}=fixture({ids:[asset]});assert.equal(await auth.public(project,asset),true);assert.deepEqual(calls,[['get_site_r2_public_read_document',{p_project_id:project,p_asset_id:asset}]]);assert.equal(await fixture({ids:[asset+'extra']}).auth.public(project,asset),false);});
test('public rejects absent or malformed authorization document',async()=>{for(const value of [null,false,'document',[],{}])assert.equal(await fixture(value).auth.public(project,asset),false);});
test('backend error propagates to fail-closed caller without retry',async()=>{let calls=0;const auth=createR2ReadAuthorization({verifiedOwner:async()=>owner,rpc:async()=>{calls++;throw Error('backend unavailable');},collectReferencedAssetIds:()=>new Set()});await assert.rejects(auth.public(project,asset));assert.equal(calls,1);});
