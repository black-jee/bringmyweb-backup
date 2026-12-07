import {createStoredOrphanAdapter} from './stored-orphan-recovery.mjs';
import {createActiveAccountRecoveryAdapter} from './active-account-recovery-adapter.mjs';
import {createR2UploadAuthorization} from "./upload-authorization.mjs";
// Preview-only server adapter. Never import into a browser bundle.
import {createR2ReadAuthorization} from "./read-authorization.mjs";
import {collectReferencedAssetIds} from "../../functions/_shared/site-public-assets.ts";
const BASE="https://vctyqqzedytovfsayqae.supabase.co";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createTestingR2Backend(config:{publicKey:string;serviceKey:string;fetcher?:typeof fetch}){
 const legacy=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
 const modernSecret=/^sb_secret_[A-Za-z0-9_-]+$/.test(config.serviceKey);
 if(!(/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publicKey)||legacy.test(config.publicKey))||!(modernSecret||legacy.test(config.serviceKey))||config.publicKey===config.serviceKey)throw Error("Missing isolated backend credentials");
 // The hosted Data API accepts modern secret keys in apikey, not as a bearer JWT.
 // Preserve the legacy JWT header only for an explicitly JWT-shaped credential.
 const serviceHeaders:Record<string,string>={apikey:config.serviceKey};
 if(!modernSecret)serviceHeaders.Authorization="Bearer "+config.serviceKey;
 const request=config.fetcher??fetch;
 async function json(path:string,headers:Record<string,string>,body?:unknown):Promise<unknown>{
  const res=await request(BASE+path,{method:body===undefined?"GET":"POST",headers:{...headers,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error("Backend request failed: "+res.status);
  return await res.json();
 }
 async function rpc(name:string,args:Record<string,unknown>){
  return json("/rest/v1/rpc/"+name,serviceHeaders,args);
 }
 const backend = {
  async verifiedOwner(token:string):Promise<string|null>{
   if(!token||token.length>8192||!/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(token))return null;
   const user=await json("/auth/v1/user",{apikey:config.publicKey,Authorization:"Bearer "+token}) as {id?:unknown;is_anonymous?:boolean};
   return typeof user.id==="string"&&UUID.test(user.id)&&user.is_anonymous!==true?user.id:null;
  },
  async reserve(input:{ownerId:string;projectId:string;assetId:string;bytes:number}){
   return await rpc("reserve_site_r2_upload",{p_owner_user_id:input.ownerId,p_project_id:input.projectId,p_asset_id:input.assetId,p_bytes:input.bytes})===true;
  },
  async recordPutReceipt(projectId:string,assetId:string):Promise<string|null>{
   const result=await rpc("record_site_r2_put_receipt",{p_project_id:projectId,p_asset_id:assetId});
   return result==="stored"||result==="cleanup_pending"?result:null;
  },
  async markStored(projectId:string,assetId:string){
   return await rpc("mark_site_r2_asset_stored",{p_project_id:projectId,p_asset_id:assetId})===true;
  },
  // Reuse the shared project/global minute budgets; count both read lanes.
  // Reserve maximum image bytes before any R2 GET, then the monthly Class B op.
  async reserveDeliveryBudget(projectId:string){
   if(await rpc("reserve_site_public_asset_request_budget",{p_project_id:projectId,p_project_request_limit:120,p_global_request_limit:1200})!==true)return false;
   return await rpc("reserve_site_public_asset_bytes",{p_project_id:projectId,p_bytes:3145728,p_project_byte_limit:60*1024*1024,p_global_byte_limit:300*1024*1024})===true;
  },
  async reserveWrite(){
   return await rpc("reserve_site_r2_operation",{p_class:"A"})===true;
  },
  async claimFence(projectId:string,assetId:string){
   const result=await rpc("claim_site_r2_uncertain_put_fence",{p_project_id:projectId,p_asset_id:assetId});
   return typeof result==="string"&&UUID.test(result)?result:null;
  },
  async finalizeFence(projectId:string,assetId:string,claim:string){
   return await rpc("finalize_site_r2_uncertain_put_fence",{p_project_id:projectId,p_asset_id:assetId,p_claim:claim})===true;
  },
  async reserveRead(){
   return await rpc("reserve_site_r2_operation",{p_class:"B"})===true;
  },
  async lookup(projectId:string,assetId:string){
   const rows=await rpc("get_site_r2_asset_metadata",{p_project_id:projectId,p_asset_id:assetId});
   if(!Array.isArray(rows)||rows.length!==1)return null;
   const row=rows[0];
   if(row?.state!=="stored"||!Number.isSafeInteger(row.bytes)||row.bytes<1||row.bytes>3145728)return null;
   return {state:"stored" as const,bytes:row.bytes};
  },
  async listAccountCleanup(ownerId:string){
   return await rpc("list_site_r2_account_cleanup",{p_owner_user_id:ownerId});
  },
  async claim(projectId:string,assetId:string){
   const result=await rpc("claim_site_r2_account_cleanup",{p_project_id:projectId,p_asset_id:assetId});
   return typeof result==="string"&&UUID.test(result)?result:null;
  },
  async resume(projectId:string,assetId:string){
   const result=await rpc("resume_site_r2_account_cleanup",{p_project_id:projectId,p_asset_id:assetId});
   return typeof result==="string"&&UUID.test(result)?result:null;
  },
  async finalize(projectId:string,assetId:string,claim:string){
   return await rpc("finalize_site_r2_cleanup",{p_project_id:projectId,p_asset_id:assetId,p_claim:claim})===true;
  }
 };
 const authorization=createR2ReadAuthorization({rpc,verifiedOwner:backend.verifiedOwner,collectReferencedAssetIds});
 const uploadAuthorization=createR2UploadAuthorization({rpc,verifiedOwner:backend.verifiedOwner});
 return {...backend,...createActiveAccountRecoveryAdapter(rpc),...createStoredOrphanAdapter(rpc),verifyUploadSession:uploadAuthorization.verify,reserveSessionUpload:uploadAuthorization.reserve,authorizeOwnerRead:authorization.owner,authorizePublicRead:authorization.public};
}
