import {recoverAbandonedReservations} from './active-account-recovery.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const p='11111111-1111-4111-8111-111111111111',a='ast_r2_abcdefgh',claim='22222222-2222-4222-8222-222222222222';
const row={project_id:p,asset_id:a};
function fixture(rows=[row]){
 const calls=[];let marker;
 const backend={listAbandonedReservations:async()=>rows,claimAbandonedReservation:async()=>{calls.push('claim');return claim;},finalizeAbandonedReservation:async()=>{calls.push('finalize');return true;},reserveWrite:async()=>true,reserveRead:async()=>true};
 const bucket={put:async(k,b,o)=>{calls.push('put');marker={size:b.length,...o};return marker;},head:async()=>marker};
 return {calls,backend,bucket};
}
test('disabled does not touch provider',async()=>{const f=fixture();f.backend.listAbandonedReservations=()=>{throw Error('unexpected')};assert.equal((await recoverAbandonedReservations({...f,enabled:false})).code,'recovery_not_released');assert.deepEqual(f.calls,[]);});
test('valid reservation is fenced before finalization',async()=>{const f=fixture();assert.deepEqual(await recoverAbandonedReservations({...f,enabled:true}),{complete:true,processed:1,code:'batch_recovered'});assert.deepEqual(f.calls,['claim','put','finalize']);});
test('duplicate batch rejected before mutation',async()=>{const f=fixture([row,row]);assert.equal((await recoverAbandonedReservations({...f,enabled:true})).code,'invalid_recovery_batch');assert.deepEqual(f.calls,[]);});
test('invalid later row rejects entire batch',async()=>{const f=fixture([row,{...row,asset_id:'bad'}]);assert.equal((await recoverAbandonedReservations({...f,enabled:true})).code,'invalid_recovery_batch');assert.deepEqual(f.calls,[]);});
test('oversized batch rejected',async()=>{const f=fixture(Array(9).fill(row));assert.equal((await recoverAbandonedReservations({...f,enabled:true})).code,'invalid_recovery_batch');assert.deepEqual(f.calls,[]);});
test('claim refusal prevents provider mutation',async()=>{const f=fixture();f.backend.claimAbandonedReservation=async()=>null;assert.equal((await recoverAbandonedReservations({...f,enabled:true})).processed,0);assert.deepEqual(f.calls,[]);});
test('write budget denial prevents PUT',async()=>{const f=fixture();f.backend.reserveWrite=async()=>false;assert.equal((await recoverAbandonedReservations({...f,enabled:true})).code,'recovery_pending');assert.deepEqual(f.calls,['claim']);});
test('read budget denial prevents finalization',async()=>{const f=fixture();f.backend.reserveRead=async()=>false;assert.equal((await recoverAbandonedReservations({...f,enabled:true})).processed,0);assert.deepEqual(f.calls,['claim','put']);});
test('marker mismatch prevents finalization',async()=>{const f=fixture();f.bucket.head=async()=>({size:1});assert.equal((await recoverAbandonedReservations({...f,enabled:true})).code,'recovery_pending');assert.deepEqual(f.calls,['claim','put']);});
test('finalizer refusal is retryable',async()=>{const f=fixture();f.backend.finalizeAbandonedReservation=async()=>false;assert.equal((await recoverAbandonedReservations({...f,enabled:true})).code,'recovery_pending');});
test('full batch does not assert global completion',async()=>{const f=fixture(Array.from({length:8},(_,i)=>({...row,asset_id:'ast_r2_abcdefgh'+i})));assert.deepEqual(await recoverAbandonedReservations({...f,enabled:true}),{complete:false,processed:8,code:'more_batches_possible'});});

test('failed first claim does not starve other rows in bounded batch',async()=>{const second={...row,asset_id:'ast_r2_second123'};const f=fixture([row,second]);f.backend.claimAbandonedReservation=async(p,a)=>{f.calls.push(a);return a===row.asset_id?null:claim;};assert.deepEqual(await recoverAbandonedReservations({...f,enabled:true}),{complete:false,processed:1,code:'recovery_pending'});assert.deepEqual(f.calls,[row.asset_id,second.asset_id,'put','finalize']);});
