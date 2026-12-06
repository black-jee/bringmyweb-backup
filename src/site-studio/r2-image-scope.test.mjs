import test from 'node:test';
import assert from 'node:assert/strict';
import {createR2ImageScope, resolveScopedR2Images} from './r2-image-scope.mjs';
const image = () => new Blob(['image'], {type:'image/png'});
function fixture() {
  const created=[],revoked=[];
  const scope=createR2ImageScope({createUrl:()=>{const url='blob:'+created.length;created.push(url);return url;},revokeUrl:url=>revoked.push(url)});
  return {scope,created,revoked};
}
test('closing a private preview revokes every URL once',()=>{const f=fixture();const lease=f.scope.begin();lease.add(image());lease.add(image());f.scope.close();f.scope.close();assert.deepEqual(f.revoked,f.created);assert.equal(lease.signal.aborted,true);});
test('opening another project invalidates and revokes the previous lease',()=>{const f=fixture();const first=f.scope.begin();first.add(image());const next=f.scope.begin();assert.equal(first.isCurrent(),false);assert.equal(next.isCurrent(),true);assert.throws(()=>first.add(image()));assert.deepEqual(f.revoked,['blob:0']);});
test('late completion cannot allocate a URL or close a newer preview',async()=>{const f=fixture();const first=f.scope.begin();let finish;const pending=resolveScopedR2Images({lease:first,assetIds:['a'],readImage:()=>new Promise(resolve=>{finish=resolve;})});const next=f.scope.begin();next.add(image());finish(image());await assert.rejects(pending);assert.equal(next.isCurrent(),true);assert.deepEqual(f.created,['blob:0']);assert.deepEqual(f.revoked,[]);});
test('duplicate assets fetch once and resolve sequentially',async()=>{const f=fixture(),lease=f.scope.begin(),calls=[];const urls=await resolveScopedR2Images({lease,assetIds:['a','b','a'],readImage:async(id,signal)=>{assert.equal(signal,lease.signal);calls.push(id);return image();}});assert.deepEqual(calls,['a','b']);assert.deepEqual(urls,{a:'blob:0',b:'blob:1'});});
test('partial failure revokes all prior URLs and fails closed',async()=>{const f=fixture(),lease=f.scope.begin();await assert.rejects(resolveScopedR2Images({lease,assetIds:['a','b'],readImage:async id=>{if(id==='b')throw Error('denied');return image();}}),/denied/);assert.deepEqual(f.revoked,['blob:0']);assert.equal(lease.isCurrent(),false);});
test('asset limit rejects before any download',async()=>{const f=fixture();await assert.rejects(resolveScopedR2Images({lease:f.scope.begin(),assetIds:Array.from({length:101},(_,i)=>String(i)),readImage:()=>assert.fail('download')}),/Too many/);});
test('close aborts an in-flight download and prevents stale result',async()=>{const f=fixture(),lease=f.scope.begin();const pending=resolveScopedR2Images({lease,assetIds:['a'],readImage:(_,signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))});f.scope.close();await assert.rejects(pending,/aborted/);assert.deepEqual(f.created,[]);});
test('non-Blob data cannot produce a private URL',()=>{const f=fixture();assert.throws(()=>f.scope.begin().add('image'));assert.deepEqual(f.created,[]);});
