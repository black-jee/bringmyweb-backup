import {completeAccountDeletion,resumeAccountDeletion} from '../../functions/_shared/account-deletion.ts';
import {createProductionR2DeletionGate} from './r2-deletion-gate.mjs';
const user='11111111-1111-4111-8111-111111111111',project='22222222-2222-4222-8222-222222222222',endpoint='https://bringmyweb-assets-production.blackjee-learn.workers.dev';
const config={supabaseUrl:'https://gttcbcmwibafbvkebhhh.supabase.co',endpoint,token:'a'.repeat(64)};
const row={owner_user_id:user,project_id:project,asset_id:'ast_r2_deletefixture',state:'reserved'};
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error('unexpected execution sequence: '+JSON.stringify(a));}
async function rejects(f:()=>Promise<unknown>){let failed=false;try{await f();}catch{failed=true;}eq(failed,true);}
function fixture(manifests:unknown[],reply=()=>Response.json({code:'cleanup_confirmed'})){
 const calls:string[]=[];
 const admin={rpc:async(name:string,args:Record<string,string>)=>{
  calls.push(name);
  eq(args,name==='list_site_r2_account_cleanup'?{p_owner_user_id:user}:{p_user_id:user});
  if(name==='prepare_account_deletion')return {data:[],error:null};
  if(name==='prepare_site_asset_deletion')return {data:['private:fixture/image.webp'],error:null};
  if(name==='resume_account_deletion_storage')return {data:{payment_evidence_paths:[],site_asset_paths:['private:fixture/image.webp']},error:null};
  if(name==='list_site_r2_account_cleanup'){const data=manifests.shift();return data instanceof Error?{error:{message:'unavailable'}}:{data,error:null};}
  if(['mark_account_deletion_storage_cleanup_complete','complete_account_deletion_storage'].includes(name))return {data:true,error:null};
  throw Error('unexpected RPC');
 },storage:{from:(bucket:string)=>{eq(bucket,'site-studio-assets-private');return {remove:async(paths:string[])=>{eq(paths,['fixture/image.webp']);calls.push('storage');return {error:null}}}}},auth:{admin:{deleteUser:async(id:string)=>{eq(id,user);calls.push('auth');return {error:null}}}}};
 const gate=createProductionR2DeletionGate({...config,fetcher:async(url,init)=>{calls.push('worker');eq(url,endpoint+'/internal/v1/account-cleanup/'+user);eq(init?.method,'POST');eq(new Headers(init?.headers).get('authorization'),'Bearer '+config.token);eq(init?.redirect,'error');eq(init?.body,undefined);return reply()}});
 return {admin,calls,gate};
}
const start=['prepare_account_deletion','prepare_site_asset_deletion','list_site_r2_account_cleanup'],finish=['storage','auth','mark_account_deletion_storage_cleanup_complete','complete_account_deletion_storage'];
Deno.test('empty manifest permits normal deletion without credentials',async()=>{const f=fixture([[]]);await completeAccountDeletion(f.admin,user,createProductionR2DeletionGate({supabaseUrl:config.supabaseUrl,fetcher:()=>{throw Error('network')}}));eq(f.calls,[...start,...finish]);});
Deno.test('successful provider cleanup requires empty durable recheck before Auth',async()=>{const f=fixture([[row],[]]);await completeAccountDeletion(f.admin,user,f.gate);eq(f.calls,[...start,'worker','list_site_r2_account_cleanup',...finish]);});
Deno.test('bounded batch pending, failed provider, false confirmation or unavailable RPC never delete Auth',async()=>{for(const [manifest,reply] of [[[row],()=>new Response('',{status:409})],[[row],()=>new Response('',{status:503})],[[row],()=>Response.json({code:'wrong'})],[[row],()=>{throw Error('network')}],[new Error('RPC'),()=>Response.json({code:'cleanup_confirmed'})]] as [unknown,()=>Response][]){const f=fixture([manifest],reply);await rejects(()=>completeAccountDeletion(f.admin,user,f.gate));eq(f.calls.includes('auth')||f.calls.includes('storage')||f.calls.includes('complete_account_deletion_storage'),false);}});
Deno.test('worker success with remaining rows or failed recheck never removes Auth',async()=>{for(const second of [[row],new Error('RPC'),null]){const f=fixture([[row],second]);await rejects(()=>completeAccountDeletion(f.admin,user,f.gate));eq(f.calls,[...start,'worker','list_site_r2_account_cleanup']);}});
Deno.test('invalid or cross-owner manifest fails before network',async()=>{for(const invalid of [null,{},Array(9).fill(row),[row,row],[{...row,owner_user_id:project}],[{...row,asset_id:'ast_wrong'}],[{...row,state:'unknown'}]]){const f=fixture([invalid]);await rejects(()=>completeAccountDeletion(f.admin,user,f.gate));eq(f.calls,start);}});
Deno.test('reject Preview and foreign endpoint, unsafe URL and missing token',async()=>{for(const patch of [{endpoint:'https://bringmyweb-assets-preview.blackjee-learn.workers.dev'},{endpoint:'https://bringmyweb-assets-production.foreign.workers.dev'},{endpoint:endpoint+'/path'},{endpoint:endpoint+'?query=1'},{endpoint:'http://'+new URL(endpoint).hostname},{token:'bad'}]){const f=fixture([[row]]);await rejects(()=>completeAccountDeletion(f.admin,user,createProductionR2DeletionGate({...config,...patch,fetcher:()=>{throw Error('network')}})));eq(f.calls,start);}let fail=false;try{createProductionR2DeletionGate({...config,supabaseUrl:'https://vctyqqzedytovfsayqae.supabase.co'});}catch{fail=true;}eq(fail,true);});
Deno.test('post-Auth recovery uses same mandatory manifest and never deletes Auth again',async()=>{const f=fixture([[row],[]]);await resumeAccountDeletion(f.admin,user,f.gate);eq(f.calls,['resume_account_deletion_storage','list_site_r2_account_cleanup','worker','list_site_r2_account_cleanup','storage','mark_account_deletion_storage_cleanup_complete','complete_account_deletion_storage']);});
