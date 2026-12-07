import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker from '../dist-r2-production-closed/supabase/proposals/r2-assets/worker.mjs';
import {createProductionR2Backend} from '../dist-r2-production-closed/supabase/proposals/r2-assets/supabase-adapter.mjs';
import {createTestingR2Backend} from '../dist-r2-closed/supabase/proposals/r2-assets/supabase-adapter.mjs';
const P='https://gttcbcmwibafbvkebhhh.supabase.co', T='https://vctyqqzedytovfsayqae.supabase.co';
const owner='11111111-1111-4111-8111-111111111111';
const env={R2_ACTIVE_RECOVERY_ENABLED:'false',R2_UPLOAD_ENABLED:'false',R2_OWNER_READ_ENABLED:'false',R2_PUBLIC_READ_ENABLED:'false',R2_CLEANUP_ENABLED:'false',R2_UNCERTAIN_FENCE_ENABLED:'false',R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'false',R2_STORED_ORPHAN_RECOVERY_ENABLED:'false',R2_ALLOWED_ORIGINS:''};
test('compiled dependency inventory and hashes, no Preview target',()=>{
 const m=JSON.parse(readFileSync('dist-r2-production-closed/bundle.json','utf8'));
 assert.equal(m.target_project,'gttcbcmwibafbvkebhhh');assert.equal(m.bucket,'bringmyweb-assets-production');assert.equal(m.files.length,20);
 for(const f of m.files){const b=readFileSync('dist-r2-production-closed/'+f.path);assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);assert.ok(!b.toString().includes(T));}
});
test('Production and Preview factory network destinations remain distinct',async()=>{
 for(const [factory,base] of [[createProductionR2Backend,P],[createTestingR2Backend,T]]){
  const calls=[];
  const backend=factory({publicKey:'sb_publishable_fixture',serviceKey:'sb_secret_fixture',fetcher:async(url,init)=>{calls.push([url,init]);return Response.json(url.endsWith('/auth/v1/user')?{id:owner}:true)}});
  assert.equal(await backend.verifiedOwner('aaa.bbb.ccc'),owner);assert.equal(await backend.reserveRead(),true);
  assert.equal(calls[0][0],base+'/auth/v1/user');assert.equal(calls[1][0],base+'/rest/v1/rpc/reserve_site_r2_operation');
  assert.equal(new Headers(calls[0][1].headers).get('apikey'),'sb_publishable_fixture');assert.equal(new Headers(calls[0][1].headers).get('authorization'),'Bearer aaa.bbb.ccc');
  assert.equal(new Headers(calls[1][1].headers).get('apikey'),'sb_secret_fixture');assert.equal(new Headers(calls[1][1].headers).get('authorization'),null);
  assert.ok(calls.every(c=>c[1].redirect==='error'));
 }
});
test('Production rejects legacy or swapped credential types before transport',()=>{
 for(const [publicKey,serviceKey] of [['aaa.bbb.ccc','ddd.eee.fff'],['sb_publishable_fixture','ddd.eee.fff'],['sb_secret_fixture','sb_publishable_fixture'],['sb_publishable_fixture','']])assert.throws(()=>createProductionR2Backend({publicKey,serviceKey,fetcher:()=>assert.fail('network access')}));
});
test('all closed routes and schedulers avoid secrets, storage and network',async()=>{
 const protectedEnv=new Proxy(env,{get(t,k){if(['ASSETS','SUPABASE_PUBLIC_KEY','SUPABASE_SERVICE_KEY','R2_CLEANUP_TOKEN'].includes(k))assert.fail('closed resource access');return t[k]}});
 const prior=globalThis.fetch;globalThis.fetch=()=>assert.fail('closed network access');
 try{
  for(const [method,path,status] of [['PUT','/v1/assets/'+owner+'/ast_test',503],['GET','/v1/assets/'+owner+'/ast_test',503],['GET','/v1/public-assets/'+owner+'/ast_test',503],['POST','/internal/v1/account-cleanup/'+owner,503],['POST','/internal/v1/abandoned-upload-recovery',503],['GET','/',404]])assert.equal((await worker.fetch(new Request('https://bringmyweb-assets-production.blackjee-learn.workers.dev'+path,{method}),protectedEnv)).status,status);
  assert.equal((await worker.fetch(new Request('https://bringmyweb-assets-production.blackjee-learn.workers.dev/v1/assets/'+owner+'/ast_test',{headers:{Origin:'https://bringmyweb-assets-preview.blackjee-learn.workers.dev'}}),protectedEnv)).status,403);
  await worker.scheduled({cron:'*/15 * * * *',scheduledTime:Math.floor(Date.now()/900000)*900000},protectedEnv);
  await worker.scheduled({cron:'5,20,35,50 * * * *',scheduledTime:Math.floor((Date.now()-300000)/900000)*900000+300000},protectedEnv);
 }finally{globalThis.fetch=prior;}
});
