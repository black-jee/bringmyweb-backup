import test from 'node:test';
import assert from 'node:assert/strict';
import {finishReservedPut} from './put-receipt.mjs';
const projectId='22222222-2222-4222-8222-222222222222',assetId='ast_r2_fixture123',key=projectId+'/'+assetId,bytes=new Uint8Array([255,216,255]),mime='image/jpeg';
function fixture(receipt='stored'){const calls=[];const deps={key,projectId,assetId,bytes,mime,putOnce:async(...args)=>{calls.push(['put',...args]);return true;},recordReceipt:async(...args)=>{calls.push(['receipt',...args]);return receipt;}};return {deps,calls};}
test('confirmed PUT and active receipt produce exact 201',async()=>{const f=fixture();assert.deepEqual(await finishReservedPut(f.deps),{status:201,code:'stored'});assert.deepEqual(f.calls,[['put',key,bytes,mime],['receipt',projectId,assetId]]);});
test('confirmed PUT during account deletion returns cleanup pending, never success',async()=>{const f=fixture('cleanup_pending');assert.deepEqual(await finishReservedPut(f.deps),{status:409,code:'upload_cleanup_pending'});assert.equal(f.calls.length,2);});
test('conditional conflict or ambiguous result never creates receipt',async()=>{for(const result of [false,null,undefined,'true']){const f=fixture();let n=0;const response=await finishReservedPut({...f.deps,putOnce:async()=>{n++;return result;},recordReceipt:()=>assert.fail('receipt')});assert.equal(response.status,503);assert.equal(n,1);}});
test('PUT timeout never triggers receipt or retry',async()=>{const f=fixture();let n=0;assert.equal((await finishReservedPut({...f.deps,putOnce:async()=>{n++;throw Error('timeout');},recordReceipt:()=>assert.fail('receipt')})).status,503);assert.equal(n,1);});
test('missing or malformed receipt never reports upload success',async()=>{for(const value of [null,false,true,'unknown']){const f=fixture(value);assert.equal((await finishReservedPut(f.deps)).status,503);assert.equal(f.calls.length,2);}});
test('database response loss does not repeat PUT or receipt',async()=>{const f=fixture();let n=0;assert.equal((await finishReservedPut({...f.deps,recordReceipt:async()=>{n++;throw Error('timeout');}})).status,503);assert.equal(n,1);assert.equal(f.calls.length,1);});
