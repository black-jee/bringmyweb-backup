// Cleanup orchestration. Not an HTTP endpoint or a deployed job.
// A durable claim MUST exclude all current and future PUTs for this key.
// An expired lease alone is not proof that an external PUT has finished.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET=/^ast_[A-Za-z0-9_-]{4,64}$/;
export interface CleanupDependencies {
 enabled:boolean;
 claim(projectId:string,assetId:string):Promise<string|null>;
 deleteOnce(key:string):Promise<void>;
 reserveRead():Promise<boolean>;
 headOnce(key:string):Promise<{size:number}|null>;
 // Transactional compare-and-set against the exact durable cleanup claim.
 finalize(projectId:string,assetId:string,claim:string):Promise<boolean>;
}
export async function cleanupSiteImage(projectId:string,assetId:string,deps:CleanupDependencies):Promise<{status:number;code:string}>{
 if(!deps.enabled)return {status:503,code:"r2_cleanup_not_released"};
 if(!UUID.test(projectId)||!ASSET.test(assetId))return {status:400,code:"invalid_asset_reference"};
 try{
  const claim=await deps.claim(projectId,assetId);
  if(!claim)return {status:409,code:"cleanup_not_claimed"};
  const key=projectId+"/"+assetId;
  await deps.deleteOnce(key);
  if(!await deps.reserveRead())return {status:429,code:"cleanup_verification_budget_exhausted"};
  if(await deps.headOnce(key)!==null)return {status:503,code:"cleanup_reconciliation_required"};
  if(!await deps.finalize(projectId,assetId,claim))return {status:503,code:"cleanup_reconciliation_required"};
  return {status:200,code:"cleanup_confirmed"};
 }catch{return {status:503,code:"cleanup_reconciliation_required"};}
}
