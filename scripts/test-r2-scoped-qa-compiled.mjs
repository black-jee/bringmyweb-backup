import assert from 'node:assert/strict';
import {test} from 'node:test';
import worker from '../dist-r2-scoped-qa/supabase/proposals/r2-assets/qa-entry.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const P='22222222-2222-4222-8222-222222222222',O='11111111-1111-4111-8111-111111111111',A='ast_r2_qa_abcdefghijklmnop',HOST='https://bringmyweb-assets-preview.blackjee-learn.workers.dev',ORIGIN='https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app';
test('compiled candidate is exact, closed without QA scope and has no scheduler',async()=>{
 const m=JSON.parse(readFileSync('dist-r2-scoped-qa/bundle.json','utf8'));assert.equal(m.files.length,22);
 for(const f of m.files)assert.equal(createHash('sha256').update(readFileSync('dist-r2-scoped-qa/'+f.path)).digest('hex'),f.sha256);
 assert.equal(worker.scheduled,undefined);
 assert.equal((await worker.fetch(new Request(HOST+'/v1/assets/'+P+'/'+A),{})).status,503);
});
test('actual compiled application only receives preflight, no credentials or storage required',async()=>{
 const now=Date.now(),env={QA_R2_ENABLED:'true',QA_R2_OWNER_ID:O,QA_R2_PROJECT_ID:P,QA_R2_ASSET_A:A,QA_R2_ASSET_B:'ast_r2_qa_qrstuvwxyzabcdef',QA_R2_START_MS:String(now-1000),QA_R2_END_MS:String(now+600000),R2_UPLOAD_ENABLED:'false',R2_OWNER_READ_ENABLED:'false',R2_PUBLIC_READ_ENABLED:'false',R2_CLEANUP_ENABLED:'false',R2_UNCERTAIN_FENCE_ENABLED:'false',R2_ACTIVE_RECOVERY_ENABLED:'false',R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'false',R2_STORED_ORPHAN_RECOVERY_ENABLED:'false',R2_ALLOWED_ORIGINS:''};
 const r=await worker.fetch(new Request(HOST+'/v1/assets/'+P+'/'+A,{method:'OPTIONS',headers:{Origin:ORIGIN,'Access-Control-Request-Method':'PUT','Access-Control-Request-Headers':'authorization,content-type'}}),env);
 assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),ORIGIN);assert.equal(r.headers.get('Access-Control-Allow-Methods'),'PUT');
 const stale=await worker.fetch(new Request(HOST+'/v1/assets/'+P+'/'+A,{method:'OPTIONS',headers:{Origin:'https://bringmyweb-backup-2doqiccl8-black-jee.vercel.app','Access-Control-Request-Method':'PUT'}}),env);
 assert.equal(stale.status,403);
 assert.equal((await worker.fetch(new Request(HOST+'/v1/public-assets/'+P+'/'+A),env)).status,404);
});
