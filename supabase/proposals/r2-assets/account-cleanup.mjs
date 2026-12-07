const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET=/^ast_[A-Za-z0-9_-]{4,64}$/;
const LIMIT=8;
// Called only from trusted server orchestration, never from browser requests.
/**
 * @param {{ownerId: string, list: (ownerId: string) => Promise<unknown>, cleanup: (projectId: string, assetId: string, state: string) => Promise<{status: number, code: string}>, fence?: ((projectId: string, assetId: string) => Promise<boolean>) | null}} options
 */
export async function cleanupAccountR2({ownerId,list,cleanup,fence=null}) {
  if(!UUID.test(ownerId))return {complete:false,code:'invalid_owner'};
  try {
    const batch=await list(ownerId);
    if(!Array.isArray(batch)||batch.length>LIMIT)return {complete:false,code:'cleanup_manifest_unavailable'};
    const seen=new Set();
    for(const row of batch){
      if(!row||row.owner_user_id!==ownerId||!UUID.test(row.project_id)||!ASSET.test(row.asset_id)||!['stored','quarantined','reserved'].includes(row.state))return {complete:false,code:'invalid_cleanup_manifest'};
      const key=row.project_id+'/'+row.asset_id;
      if(seen.has(key))return {complete:false,code:'invalid_cleanup_manifest'};
      seen.add(key);
    }
    if(batch.length===0)return {complete:true,code:'cleanup_confirmed'};
    for(const row of batch){
      // Reserved keys must never enter the normal DELETE path.
      // Only separately released, permanent fencing may recover them.
      if(row.state==='reserved'){
        if(fence && await fence(row.project_id,row.asset_id)!==true)return {complete:false,code:'cleanup_pending'};
        continue;
      }
      const result=await cleanup(row.project_id,row.asset_id,row.state);
      if(result?.status!==200||result?.code!=='cleanup_confirmed')return {complete:false,code:'cleanup_pending'};
    }
    const remaining=await list(ownerId);
    if(!Array.isArray(remaining)||remaining.length!==0)return {complete:false,code:'cleanup_pending'};
    return {complete:true,code:'cleanup_confirmed'};
  }catch{return {complete:false,code:'cleanup_pending'};}
}
