import { completeAccountDeletion, resumeAccountDeletion } from "./account-deletion.ts";
import { createR2DeletionGate } from "./r2-deletion-gate.mjs";
const project="https://gttcbcmwibafbvkebhhh.supabase.co";
const user="11111111-1111-4111-8111-111111111111";
function fixture({fail=false,missing=false}={}){
 const calls:string[]=[];
 const admin={
  rpc:async(name:string,args:{p_user_id:string})=>{
   if(args.p_user_id!==user)throw Error("wrong identity");
   calls.push(name);
   if(name==="prepare_account_deletion")return missing?{error:{code:"P0002",message:"target account does not exist"}}:{data:[],error:null};
   if(name==="prepare_site_asset_deletion")return {data:["private:fixture/hero.webp"],error:null};
   if(name==="resume_account_deletion_storage")return {data:{payment_evidence_paths:[],site_asset_paths:["private:fixture/hero.webp"]},error:null};
   if(["mark_account_deletion_storage_cleanup_complete","complete_account_deletion_storage"].includes(name))return {data:true,error:null};
   throw Error("unexpected RPC");
  },
  storage:{from:(bucket:string)=>{if(bucket!=="site-studio-assets-private")throw Error("unexpected legacy bucket");return {remove:async(paths:string[])=>{if(paths.join()!=="fixture/hero.webp")throw Error("wrong path");calls.push("private-remove");return {error:fail?{message:"provider unavailable"}:null};}}}},
  auth:{admin:{deleteUser:async(id:string)=>{if(id!==user)throw Error("wrong identity");calls.push("auth-delete");return {error:null};}}}
 };
 return {admin,calls};
}
const gate=createR2DeletionGate({supabaseUrl:project,endpoint:"",token:"",fetcher:()=>{throw Error("cross-environment request");}});
function equal(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("unexpected execution sequence");}
Deno.test("Production private-only deletion does not touch legacy buckets or Testing001 R2",async()=>{equal(gate,undefined);const f=fixture();await completeAccountDeletion(f.admin,user,gate);equal(f.calls,["prepare_account_deletion","prepare_site_asset_deletion","private-remove","auth-delete","mark_account_deletion_storage_cleanup_complete","complete_account_deletion_storage"]);});
Deno.test("Production private-storage failure never deletes Auth or clears the barrier",async()=>{const f=fixture({fail:true});let rejected=false;try{await completeAccountDeletion(f.admin,user,gate);}catch{rejected=true;}equal(rejected,true);equal(f.calls,["prepare_account_deletion","prepare_site_asset_deletion","private-remove"]);});
Deno.test("Production post-Auth recovery touches only durable private manifest",async()=>{const f=fixture({missing:true});await resumeAccountDeletion(f.admin,user,gate);equal(f.calls,["resume_account_deletion_storage","private-remove","mark_account_deletion_storage_cleanup_complete","complete_account_deletion_storage"]);});
