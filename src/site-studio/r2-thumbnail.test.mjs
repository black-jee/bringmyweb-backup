import test from 'node:test';
import assert from 'node:assert/strict';
import {createR2ImageScope} from './r2-image-scope.mjs';
import {loadR2Thumbnail,assertR2BuildConfig} from './r2-thumbnail.mjs';
const endpoint='https://bringmyweb-assets-preview.blackjee-learn.workers.dev',owner='owner',projectId='22222222-2222-4222-8222-222222222222';
const ids=Array.from({length:6},(_,i)=>'ast_r2_example'+i);
function fixture(){let calls=[],revoked=[];const scope=createR2ImageScope({createUrl:()=>`blob:${calls.length}`,revokeUrl:url=>revoked.push(url)});const lease=scope.begin();return {calls,revoked,scope,args:{endpoint,owner,projectId,assetIds:['ast_legacy',...ids,ids[0]],lease,getSession:async()=>({user:{id:owner},access_token:'fixture'}),readImage:async input=>{calls.push(input.assetId);return new Blob(['img']);}}};}
test('card requests only four unique R2 images; close revokes each',async()=>{const f=fixture();const result=await loadR2Thumbnail(f.args);assert.deepEqual(f.calls,ids.slice(0,4));assert.equal(Object.keys(result).length,4);f.scope.close();assert.equal(f.revoked.length,4);});
test('disabled or legacy-only card never queries Auth',async()=>{const f=fixture();for(const patch of [{endpoint:null},{assetIds:['ast_legacy']}])assert.deepEqual(await loadR2Thumbnail({...f.args,...patch,getSession:()=>assert.fail('auth')}),{});});
test('session mismatch fails before image request',async()=>{const f=fixture();await assert.rejects(loadR2Thumbnail({...f.args,getSession:async()=>({user:{id:'other'},access_token:'fixture'})}));assert.equal(f.calls.length,0);});
test('unmount during session lookup prevents image read',async()=>{const f=fixture();await assert.rejects(loadR2Thumbnail({...f.args,getSession:async()=>{f.scope.close();return {user:{id:owner},access_token:'fixture'};}}));assert.equal(f.calls.length,0);});
test('late private response after close is never allocated',async()=>{const f=fixture();let finish;const pending=loadR2Thumbnail({...f.args,readImage:()=>new Promise(resolve=>{finish=resolve;})});await Promise.resolve();f.scope.close();finish(new Blob(['late']));await assert.rejects(pending);assert.deepEqual(f.revoked,[]);});
test('partial errors revoke previous private image URLs',async()=>{const f=fixture();let n=0;await assert.rejects(loadR2Thumbnail({...f.args,readImage:async()=>{if(++n===2)throw Error('denied');return new Blob(['img']);}}));assert.equal(f.revoked.length,1);});
const config={environment:'preview',supabaseUrl:'https://vctyqqzedytovfsayqae.supabase.co',privateDelivery:true,readFlag:'true',uploadFlag:'true',endpoint};
test('valid Testing001 Preview and disabled configs accepted',()=>{assert.doesNotThrow(()=>assertR2BuildConfig(config));assert.doesNotThrow(()=>assertR2BuildConfig({environment:'production'}));});
test('Production, wrong database, public delivery and unsafe endpoint rejected',()=>{for(const patch of [{environment:'production'},{supabaseUrl:'https://wrong.supabase.co'},{privateDelivery:false},{endpoint:'https://evil.test'}])assert.throws(()=>assertR2BuildConfig({...config,...patch}));});
test('upload without reads and malformed flags rejected',()=>{for(const patch of [{readFlag:'false'},{readFlag:'TRUE'},{uploadFlag:'yes'}])assert.throws(()=>assertR2BuildConfig({...config,...patch}));});
test('hosted build rejects same-named Worker on another account',()=>{assert.throws(()=>assertR2BuildConfig({...config,endpoint:'https://bringmyweb-assets-preview.other-account.workers.dev'}));});
