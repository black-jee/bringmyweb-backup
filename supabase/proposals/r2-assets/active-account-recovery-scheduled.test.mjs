import test from 'node:test';
import assert from 'node:assert/strict';
import {RECOVERY_CRON,runScheduledActiveRecovery} from './active-account-recovery-scheduled.mjs';
const time=Date.UTC(2026,11,7,8,0);
const event={cron:RECOVERY_CRON,scheduledTime:time};
const env={R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'true',R2_ACTIVE_RECOVERY_ENABLED:'true',R2_UNCERTAIN_FENCE_ENABLED:'true'};
const forbidden=()=>assert.fail('recovery called before gates passed');
for(const flag of Object.keys(env)) test(flag+' fails closed',async()=>{
  for(const value of [undefined,'false',true,'TRUE']) assert.deepEqual(await runScheduledActiveRecovery(event,{...env,[flag]:value},forbidden,time),{code:'schedule_not_released',processed:0,retry:false});
});
for(const [name,e,now] of [['wrong cron',{...event,cron:'* * * * *'},time],['future',event,time-1],['stale',event,time+300001],['off grid',{...event,scheduledTime:time+1},time+1],['missing',{},time]]) test(name+' rejected',async()=>assert.equal((await runScheduledActiveRecovery(e,env,forbidden,now)).code,'invalid_schedule'));
test('empty and partial successful batches',async()=>{
  for(const processed of [0,7]) assert.deepEqual(await runScheduledActiveRecovery(event,env,async()=>({complete:true,code:'batch_recovered',processed}),time+300000),{code:'batch_recovered',processed,retry:false});
});
test('full batch invokes recovery once and defers next batch',async()=>{
  let calls=0;const result=await runScheduledActiveRecovery(event,env,async()=>{calls++;return {complete:false,code:'more_batches_possible',processed:8};},time);
  assert.equal(calls,1);assert.deepEqual(result,{code:'more_batches_possible',processed:8,retry:true});
});
test('partial failure preserves bounded processed count',async()=>assert.deepEqual(await runScheduledActiveRecovery(event,env,async()=>({complete:false,code:'recovery_pending',processed:2}),time),{code:'recovery_pending',processed:2,retry:true}));
test('invalid results and exceptions fail closed without details',async()=>{
  for(const recover of [undefined,async()=>null,async()=>({complete:true,code:'batch_recovered',processed:9}),async()=>{throw Error('private credential');}]) assert.deepEqual(await runScheduledActiveRecovery(event,env,recover,time),{code:'recovery_pending',processed:0,retry:true});
});
