import test from 'node:test';
import assert from 'node:assert/strict';
import {handleActiveRecovery} from './active-account-recovery-route.mjs';
const url='https://example.invalid/internal/v1/abandoned-upload-recovery';
const token='a'.repeat(64);
const env={R2_ACTIVE_RECOVERY_ENABLED:'true',R2_UNCERTAIN_FENCE_ENABLED:'true',R2_CLEANUP_TOKEN:token};
const request=(opts={})=>new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token},...opts});
const forbidden=()=>{throw Error('unexpected backend access');};
test('unrelated route falls through',async()=>assert.equal(await handleActiveRecovery(new Request('https://example.invalid/'),env,forbidden),null));
for(const flag of ['R2_ACTIVE_RECOVERY_ENABLED','R2_UNCERTAIN_FENCE_ENABLED']){
 test(flag+' independently gates recovery',async()=>assert.equal((await handleActiveRecovery(request(),{...env,[flag]:'false'},forbidden)).status,503));
}
test('browser origin rejected',async()=>assert.equal((await handleActiveRecovery(request({headers:{Origin:'https://example.invalid',Authorization:'Bearer '+token}}),env,forbidden)).status,404));
test('GET rejected',async()=>assert.equal((await handleActiveRecovery(request({method:'GET'}),env,forbidden)).status,404));
test('body rejected',async()=>assert.equal((await handleActiveRecovery(request({body:'{}'}),env,forbidden)).status,404));
test('missing secret rejected',async()=>assert.equal((await handleActiveRecovery(request(),{...env,R2_CLEANUP_TOKEN:undefined},forbidden)).status,401));
test('missing authorization rejected',async()=>assert.equal((await handleActiveRecovery(request({headers:{}}),env,forbidden)).status,401));
test('incorrect token rejected',async()=>assert.equal((await handleActiveRecovery(request({headers:{Authorization:'Bearer '+'b'.repeat(64)}}),env,forbidden)).status,401));
test('authorized empty recovery batch succeeds',async()=>{const res=await handleActiveRecovery(request(),env,()=>({listAbandonedReservations:async()=>[]}));assert.equal(res.status,200);assert.deepEqual(await res.json(),{code:'batch_recovered',processed:0});assert.equal(res.headers.get('Cache-Control'),'no-store');});
test('backend factory failure is concealed',async()=>{const res=await handleActiveRecovery(request(),env,forbidden);assert.equal(res.status,503);assert.deepEqual(await res.json(),{code:'recovery_pending',processed:0});});
test('malformed backend batch fails closed',async()=>{const res=await handleActiveRecovery(request(),env,()=>({listAbandonedReservations:async()=>null}));assert.equal(res.status,409);assert.deepEqual(await res.json(),{code:'invalid_recovery_batch',processed:0});});
