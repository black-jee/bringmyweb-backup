import test from 'node:test';
import assert from 'node:assert/strict';
import {createScopedQaWorker,parseScope} from './r2-scoped-qa-worker.mjs';
const NOW=1796649000000;
const OWNER='11111111-1111-4111-8111-111111111111',PROJECT='22222222-2222-4222-8222-222222222222';
const OTHER='33333333-3333-4333-8333-333333333333',A='ast_r2_qa_abcdefghijklmnop',B='ast_r2_qa_qrstuvwxyzabcdef';
const HOST='https://bringmyweb-assets-preview.blackjee-learn.workers.dev',ORIGIN='https://bringmyweb-backup-msk1t3kkv-black-jee.vercel.app';
const env={QA_R2_ENABLED:'true',QA_R2_OWNER_ID:OWNER,QA_R2_PROJECT_ID:PROJECT,QA_R2_ASSET_A:A,QA_R2_ASSET_B:B,QA_R2_START_MS:String(NOW-1000),QA_R2_END_MS:String(NOW+600000),R2_UPLOAD_ENABLED:'false',R2_OWNER_READ_ENABLED:'false',R2_PUBLIC_READ_ENABLED:'false',R2_CLEANUP_ENABLED:'false',R2_UNCERTAIN_FENCE_ENABLED:'false',R2_ACTIVE_RECOVERY_ENABLED:'false',R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'false',R2_STORED_ORPHAN_RECOVERY_ENABLED:'false',R2_ALLOWED_ORIGINS:'',SUPABASE_PUBLIC_KEY:'fixture-public',SUPABASE_SERVICE_KEY:'fixture-secret',R2_CLEANUP_TOKEN:'never-forward',ASSETS:{}};
const url=HOST+'/v1/assets/'+PROJECT+'/'+A;
const req=(u=url,method='GET',headers={Authorization:'Bearer aaa.bbb.ccc'})=>new Request(u,{method,headers});
function fixture({owner=OWNER,clock=()=>NOW,authFailure=false}={}){
 const calls=[];
 const worker=createScopedQaWorker({clock,createBackend:config=>{calls.push(['backend',Object.keys(config).sort()]);return {verifyUploadSession:async token=>{calls.push(['auth',token]);if(authFailure)throw Error('unavailable');return owner?{ownerId:owner,sessionId:OTHER}:null;}}},application:{fetch:async(r,e)=>{calls.push(['application',e]);assert.equal(e.R2_UPLOAD_ENABLED,'true');assert.equal(e.R2_OWNER_READ_ENABLED,'true');assert.equal(e.R2_PUBLIC_READ_ENABLED,'false');assert.equal(e.R2_ALLOWED_ORIGINS,ORIGIN);assert.ok(!('R2_CLEANUP_TOKEN'in e));return new Response(null,{status:204});}}});
 return {calls,worker};
}
test('closed, absent, future, expired, excessively long or invalid scope is inert',async()=>{
 for(const patch of [{QA_R2_ENABLED:'false'},{QA_R2_START_MS:String(NOW+1)},{QA_R2_END_MS:String(NOW)},{QA_R2_END_MS:String(NOW+1800001)},{QA_R2_OWNER_ID:'bad'},{QA_R2_PROJECT_ID:''},{QA_R2_ASSET_B:A},{QA_R2_ASSET_A:'ast_r2_notqa12345'},{R2_PUBLIC_READ_ENABLED:'true'},{R2_CLEANUP_ENABLED:'true'},{R2_ALLOWED_ORIGINS:'*'}]){
  const f=fixture(),e={...env,...patch};assert.equal(parseScope(e,NOW),null);assert.equal((await f.worker.fetch(req(),e)).status,503);assert.deepEqual(f.calls,[]);
 }
});
test('unrelated targets, asset IDs, queries and every cleanup/public path denied before secrets',async()=>{
 const f=fixture();for(const path of ['/v1/assets/'+OTHER+'/'+A,'/v1/assets/'+PROJECT+'/ast_r2_qa_1234567890123456','/v1/public-assets/'+PROJECT+'/'+A,'/internal/v1/account-cleanup/'+OWNER,'/internal/v1/abandoned-upload-recovery','/']){
  assert.equal((await f.worker.fetch(req(HOST+path),env)).status,404);
 }
 for(const u of [url+'?x=1',url.replace(HOST,'https://bringmyweb-assets-production.blackjee-learn.workers.dev')])assert.equal((await f.worker.fetch(req(u),env)).status,404);
 assert.equal((await f.worker.fetch(req(url,'DELETE'),env)).status,404);
 assert.equal((await f.worker.fetch(req(url,'GET',{Origin:'https://foreign.invalid'}),env)).status,403);
 assert.equal((await f.worker.fetch(req(url,'GET',{Origin:'https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app'}),env)).status,403);
 assert.deepEqual(f.calls,[]);assert.equal(f.worker.scheduled,undefined);
});
test('wrong owner, invalid session, missing token and Auth failure cannot delegate',async()=>{
 for(const options of [{owner:OTHER},{owner:null},{authFailure:true}]){
  const f=fixture(options);const r=await f.worker.fetch(req(),env);assert.ok([403,503].includes(r.status));assert.equal(f.calls.some(c=>c[0]==='application'),false);
 }
 const f=fixture();for(const headers of [{},{Authorization:'Bearer invalid'}])assert.equal((await f.worker.fetch(req(url,'GET',headers),env)).status,401);
 assert.deepEqual(f.calls,[]);
});
test('only verified fixture owner and two exact asset paths delegate with closed recovery flags',async()=>{
 const f=fixture();for(const asset of [A,B])for(const method of ['GET','PUT'])assert.equal((await f.worker.fetch(req(HOST+'/v1/assets/'+PROJECT+'/'+asset,method),env)).status,204);
 assert.equal(f.calls.filter(c=>c[0]==='application').length,4);
});
test('expiry during Auth verification blocks all delegation',async()=>{
 let i=0;const f=fixture({clock:()=>i++===0?NOW:Number(env.QA_R2_END_MS)});
 assert.equal((await f.worker.fetch(req(),env)).status,503);assert.equal(f.calls.some(c=>c[0]==='application'),false);
});
test('preflight may delegate without touching credentials or storage; invalid preflight denied',async()=>{
 const f=fixture();const guarded=new Proxy(env,{get(t,k){if(['ASSETS','SUPABASE_SERVICE_KEY','SUPABASE_PUBLIC_KEY','R2_CLEANUP_TOKEN'].includes(k))assert.fail('accessed secret');return t[k];}});
 assert.equal((await f.worker.fetch(req(url,'OPTIONS',{Origin:ORIGIN,'Access-Control-Request-Method':'PUT'}),guarded)).status,204);
 assert.equal(f.calls.length,1);assert.equal(f.calls[0][0],'application');
 assert.equal((await f.worker.fetch(req(url,'OPTIONS',{Origin:ORIGIN,'Access-Control-Request-Method':'DELETE'}),guarded)).status,403);
});
