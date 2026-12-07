import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.ts';
const owner='11111111-1111-4111-8111-111111111111',project='22222222-2222-4222-8222-222222222222',claim='33333333-3333-4333-8333-333333333333',session='44444444-4444-4444-8444-444444444444';
const asset='ast_r2_fixture123',key=project+'/'+asset,base='https://worker.invalid',origin='https://preview.example.com';
const image=new Uint8Array([255,216,255,0]);
const jwt='aaa.'+Buffer.from(JSON.stringify({sub:owner,session_id:session})).toString('base64url')+'.ccc';
const secret='a'.repeat(64);
function fixture(t,{rpc={},object=null,flags={}}={}){
  const calls=[];
  const f={object};
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async (url,init)=>{
    assert.equal(new URL(url).origin,'https://vctyqqzedytovfsayqae.supabase.co');
    const headers=new Headers(init.headers);
    if(url.endsWith('/auth/v1/user')){assert.equal(headers.get('authorization'),'Bearer '+jwt);assert.equal(headers.get('apikey'),'sb_publishable_fixture');calls.push('auth');return Response.json({id:owner});}
    const name=url.split('/').at(-1),args=JSON.parse(init.body);
    assert.equal(headers.get('authorization'),null);assert.equal(headers.get('apikey'),'sb_secret_fixture');
    calls.push(name);
    if(!Object.hasOwn(rpc,name))throw Error('Unexpected RPC '+name);
    const value=typeof rpc[name]==='function'?await rpc[name](args):rpc[name];
    return Response.json(value);
  };
  const ASSETS={
    async put(k,bytes,options){assert.equal(k,key);calls.push('put');if(options.onlyIf?.etagDoesNotMatch==='*'&&f.object)return null;f.object={bytes:bytes.slice(),size:bytes.length,httpMetadata:options.httpMetadata,customMetadata:options.customMetadata};return f.object;},
    async get(k){assert.equal(k,key);calls.push('get');return f.object?{...f.object,body:new Response(f.object.bytes).body}:null;},
    async head(k){assert.equal(k,key);calls.push('head');return f.object;},
    async delete(k){assert.equal(k,key);calls.push('delete');f.object=null;}
  };
  const env={SUPABASE_PUBLIC_KEY:'sb_publishable_fixture',SUPABASE_SERVICE_KEY:'sb_secret_fixture',ASSETS,R2_UPLOAD_ENABLED:'true',R2_OWNER_READ_ENABLED:'true',R2_PUBLIC_READ_ENABLED:'true',R2_CLEANUP_ENABLED:'true',R2_CLEANUP_TOKEN:secret,R2_ALLOWED_ORIGINS:origin,...flags};
  return {calls,env,f};
}
const upload=()=>new Request(base+'/v1/assets/'+key,{method:'PUT',headers:{Authorization:'Bearer '+jwt,'Content-Type':'image/jpeg','Content-Length':'4',Origin:origin},body:image});
const read=(publicRead=false)=>new Request(base+'/v1/'+(publicRead?'public-assets':'assets')+'/'+key,{headers:publicRead?{}:{Authorization:'Bearer '+jwt,Origin:origin}});
const clean=(headers={Authorization:'Bearer '+secret})=>new Request(base+'/internal/v1/account-cleanup/'+owner,{method:'POST',headers});
const stored={bytes:image,size:image.length,httpMetadata:{contentType:'image/jpeg'}};
const row=state=>({owner_user_id:owner,project_id:project,asset_id:asset,state});
const readRPC={get_site_r2_asset_metadata:[{state:'stored',bytes:4}],reserve_site_public_asset_request_budget:true,reserve_site_public_asset_bytes:true,reserve_site_r2_operation:true};
test('actual Worker denies disabled lanes without backend access',async t=>{const x=fixture(t,{flags:{R2_UPLOAD_ENABLED:'false',R2_OWNER_READ_ENABLED:'false',R2_PUBLIC_READ_ENABLED:'false',R2_CLEANUP_ENABLED:'false'}});for(const req of [upload(),read(),read(true),clean()])assert.equal((await worker.fetch(req,x.env)).status,503);assert.deepEqual(x.calls,[]);});
test('actual Worker reserves live session then conditionally writes then records receipt',async t=>{const x=fixture(t,{rpc:{reserve_site_r2_session_upload:args=>{assert.deepEqual(args,{p_owner_user_id:owner,p_session_id:session,p_project_id:project,p_asset_id:asset,p_bytes:4});return true;},record_site_r2_put_receipt:'stored'}});const r=await worker.fetch(upload(),x.env);assert.equal(r.status,201);assert.equal((await r.json()).code,'stored');assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.deepEqual(x.calls,['auth','reserve_site_r2_session_upload','put','record_site_r2_put_receipt']);});
test('denied reservation does not contact R2',async t=>{const x=fixture(t,{rpc:{reserve_site_r2_session_upload:false}});assert.equal((await worker.fetch(upload(),x.env)).status,409);assert.deepEqual(x.calls,['auth','reserve_site_r2_session_upload']);});
test('conditional conflict never overwrites existing object or records receipt',async t=>{const x=fixture(t,{rpc:{reserve_site_r2_session_upload:true},object:stored});assert.equal((await worker.fetch(upload(),x.env)).status,503);assert.deepEqual(x.calls,['auth','reserve_site_r2_session_upload','put']);assert.equal(x.f.object,stored);});
test('owner delivery checks authorization twice and charges before GET',async t=>{const x=fixture(t,{rpc:{...readRPC,authorize_site_r2_owner_read:true},object:stored});const r=await worker.fetch(read(),x.env);assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),image);assert.deepEqual(x.calls,['auth','authorize_site_r2_owner_read','get_site_r2_asset_metadata','reserve_site_public_asset_request_budget','reserve_site_public_asset_bytes','reserve_site_r2_operation','get','auth','authorize_site_r2_owner_read']);});
test('public document without exact reference does not access storage',async t=>{const x=fixture(t,{rpc:{get_site_r2_public_read_document:{imageAssetId:'ast_r2_other123'}},object:stored});assert.equal((await worker.fetch(read(true),x.env)).status,404);assert.deepEqual(x.calls,['get_site_r2_public_read_document']);});
test('public read denied if entitlement is revoked after GET',async t=>{let n=0;const x=fixture(t,{rpc:{...readRPC,get_site_r2_public_read_document:()=>n++===0?{imageAssetId:asset}:null},object:stored});assert.equal((await worker.fetch(read(true),x.env)).status,404);assert.equal(n,2);assert.ok(x.calls.includes('get'));});
test('cleanup rejects wrong secret and browser Origin without backend work',async t=>{const x=fixture(t);assert.equal((await worker.fetch(clean({Authorization:'Bearer '+'b'.repeat(64)}),x.env)).status,401);assert.equal((await worker.fetch(clean({Authorization:'Bearer '+secret,Origin:origin}),x.env)).status,404);assert.deepEqual(x.calls,[]);});
test('stored cleanup requires claim, delete, budgeted HEAD and durable recheck',async t=>{let n=0;const x=fixture(t,{object:stored,rpc:{list_site_r2_account_cleanup:()=>n++===0?[row('stored')]:[],claim_site_r2_account_cleanup:claim,reserve_site_r2_operation:true,finalize_site_r2_cleanup:true}});const r=await worker.fetch(clean(),x.env);assert.equal(r.status,200);assert.equal(x.f.object,null);assert.deepEqual(x.calls,['list_site_r2_account_cleanup','claim_site_r2_account_cleanup','delete','reserve_site_r2_operation','head','finalize_site_r2_cleanup','list_site_r2_account_cleanup']);});
test('uncertain PUT with fencing disabled never accesses R2',async t=>{const x=fixture(t,{object:stored,rpc:{list_site_r2_account_cleanup:[row('reserved')]}});assert.equal((await worker.fetch(clean(),x.env)).status,409);assert.deepEqual(x.calls,['list_site_r2_account_cleanup','list_site_r2_account_cleanup']);assert.equal(x.f.object,stored);});
test('enabled fence requires durable claim and two budgets, never ordinary DELETE',async t=>{let n=0;const x=fixture(t,{object:stored,flags:{R2_UNCERTAIN_FENCE_ENABLED:'true'},rpc:{list_site_r2_account_cleanup:()=>n++===0?[row('reserved')]:[],claim_site_r2_uncertain_put_fence:claim,reserve_site_r2_operation:true,finalize_site_r2_uncertain_put_fence:true}});const r=await worker.fetch(clean(),x.env);assert.equal(r.status,200);assert.equal(x.f.object.size,0);assert.equal(x.f.object.customMetadata.r2FenceClaim,claim);assert.deepEqual(x.calls,['list_site_r2_account_cleanup','claim_site_r2_uncertain_put_fence','reserve_site_r2_operation','put','reserve_site_r2_operation','head','finalize_site_r2_uncertain_put_fence','list_site_r2_account_cleanup']);});

const schedule={cron:'*/15 * * * *',scheduledTime:Math.floor(Date.now()/900000)*900000};
function scheduledNow(t){const now=Date.now;Date.now=()=>schedule.scheduledTime+1;t.after(()=>{Date.now=now;});}
test('scheduled handler defaults closed with zero backend calls',async t=>{scheduledNow(t);const x=fixture(t,{flags:{R2_ACTIVE_RECOVERY_ENABLED:'true',R2_UNCERTAIN_FENCE_ENABLED:'true'}});await worker.scheduled(schedule,x.env);assert.deepEqual(x.calls,[]);});
test('scheduled handler checks all flags before backend',async t=>{scheduledNow(t);const x=fixture(t,{flags:{R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'true',R2_ACTIVE_RECOVERY_ENABLED:'false',R2_UNCERTAIN_FENCE_ENABLED:'true'}});await worker.scheduled(schedule,x.env);assert.deepEqual(x.calls,[]);});
test('scheduled handler performs one authorized empty discovery on Testing001',async t=>{scheduledNow(t);const x=fixture(t,{flags:{R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'true',R2_ACTIVE_RECOVERY_ENABLED:'true',R2_UNCERTAIN_FENCE_ENABLED:'true'},rpc:{list_site_r2_abandoned_reservations:[]}});await worker.scheduled(schedule,x.env);assert.deepEqual(x.calls,['list_site_r2_abandoned_reservations']);});

const orphanSchedule={cron:'5,20,35,50 * * * *',scheduledTime:Math.floor((Date.now()-300000)/900000)*900000+300000};
function orphanNow(t){const now=Date.now;Date.now=()=>orphanSchedule.scheduledTime+1;t.after(()=>{Date.now=now;});}
test('actual orphan scheduler remains closed without independent flag',async t=>{orphanNow(t);const x=fixture(t);await worker.scheduled(orphanSchedule,x.env);assert.deepEqual(x.calls,[]);});
test('actual orphan scheduler checks claim and operation budgets before provider deletion',async t=>{orphanNow(t);const x=fixture(t,{object:stored,flags:{R2_STORED_ORPHAN_RECOVERY_ENABLED:'true'},rpc:{list_site_r2_stored_orphans:[{project_id:project,asset_id:asset}],claim_site_r2_stored_orphan:claim,reserve_site_r2_operation:true,finalize_site_r2_stored_orphan:true}});await worker.scheduled(orphanSchedule,x.env);assert.equal(x.f.object,null);assert.deepEqual(x.calls,['list_site_r2_stored_orphans','claim_site_r2_stored_orphan','reserve_site_r2_operation','delete','reserve_site_r2_operation','head','finalize_site_r2_stored_orphan']);});
