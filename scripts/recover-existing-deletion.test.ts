import {recoverExistingDeletion} from "./recover-existing-deletion.ts";
const url="https://vctyqqzedytovfsayqae.supabase.co",userId="11111111-1111-4111-8111-111111111111",confirmation="RESUME:"+userId;
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("unexpected sequence");}
async function rejected(f:()=>Promise<unknown>){let ok=false;try{await f();}catch{ok=true;}eq(ok,true);}
function fixture({resumeError=false,r2Rows=[],storageError=false,markError=false}: {resumeError?:boolean;r2Rows?:unknown[];storageError?:boolean;markError?:boolean}={}){
 const calls:string[]=[];
 const admin={
  rpc:async(name:string,args:{p_user_id?:string;p_owner_user_id?:string})=>{
   if((args.p_user_id??args.p_owner_user_id)!==userId)throw Error("wrong target");
   calls.push(name);
   if(name==="resume_account_deletion_storage")return resumeError?{error:{code:"55000"}}:{data:{payment_evidence_paths:[],site_asset_paths:["private:fixture/hero.webp"]}};
   if(name==="list_site_r2_account_cleanup")return {data:r2Rows};
   if(name==="mark_account_deletion_storage_cleanup_complete")return {data:!markError};
   if(name==="complete_account_deletion_storage")return {data:true};
   throw Error("unexpected RPC");
  },
  storage:{from:(bucket:string)=>({remove:async(paths:string[])=>{eq(bucket,"site-studio-assets-private");eq(paths,["fixture/hero.webp"]);calls.push("storage");return {error:storageError?{}:null};}})},
  get auth(){throw Error("Auth administration is prohibited");}
 };
 return {calls,config:{url,userId,confirmation,createAdmin:()=>admin}};
}
Deno.test("one existing Testing001 job resumes without auth administration",async()=>{const f=fixture();eq(await recoverExistingDeletion(f.config),{code:"existing_deletion_recovered"});eq(f.calls,["resume_account_deletion_storage","list_site_r2_account_cleanup","storage","mark_account_deletion_storage_cleanup_complete","complete_account_deletion_storage"]);});
Deno.test("Production, foreign origin, malformed ID and wrong confirmation stop before admin construction",async()=>{for(const change of [{url:"https://gttcbcmwibafbvkebhhh.supabase.co"},{url:url+".evil.invalid"},{userId:"bad"},{confirmation:"RESUME"}])await rejected(()=>recoverExistingDeletion({url,userId,confirmation,...change,createAdmin:()=>{throw Error("admin must not be constructed")}}));});
Deno.test("existing Auth or missing job fails before any storage operation",async()=>{const f=fixture({resumeError:true});await rejected(()=>recoverExistingDeletion(f.config));eq(f.calls,["resume_account_deletion_storage"]);});
Deno.test("unresolved R2 manifest without credentials retains job and Supabase storage",async()=>{const f=fixture({r2Rows:[{state:"reserved"}]});await rejected(()=>recoverExistingDeletion(f.config));eq(f.calls,["resume_account_deletion_storage","list_site_r2_account_cleanup"]);});
Deno.test("storage failure cannot record completion",async()=>{const f=fixture({storageError:true});await rejected(()=>recoverExistingDeletion(f.config));eq(f.calls,["resume_account_deletion_storage","list_site_r2_account_cleanup","storage"]);});
Deno.test("receipt failure cannot clear job",async()=>{const f=fixture({markError:true});await rejected(()=>recoverExistingDeletion(f.config));eq(f.calls,["resume_account_deletion_storage","list_site_r2_account_cleanup","storage","mark_account_deletion_storage_cleanup_complete"]);});
