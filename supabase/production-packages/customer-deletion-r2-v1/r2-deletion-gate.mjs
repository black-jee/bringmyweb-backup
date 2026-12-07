// Production R2 candidate only. Do not install before the database and Worker release prerequisites.
const PRODUCTION='https://gttcbcmwibafbvkebhhh.supabase.co';
const HOST='bringmyweb-assets-production.blackjee-learn.workers.dev';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ASSET=/^ast_r2_[A-Za-z0-9_-]{8,58}$/;
const pending=()=>Error('R2 image cleanup is pending; account deletion can be retried.');
/** @param {{supabaseUrl:string,endpoint?:string,token?:string,fetcher?:typeof fetch}} options */
export function createProductionR2DeletionGate({supabaseUrl,endpoint,token,fetcher=fetch}){
 if(supabaseUrl!==PRODUCTION)throw Error('Production R2 deletion target mismatch');
 return async(admin,userId)=>{
  if(typeof userId!=='string'||!UUID.test(userId))throw pending();
  async function manifest(){
   const result=await admin.rpc('list_site_r2_account_cleanup',{p_owner_user_id:userId});
   if(result.error||!Array.isArray(result.data)||result.data.length>8)throw pending();
   const seen=new Set();
   for(const row of result.data){
    if(!row||row.owner_user_id!==userId||typeof row.project_id!=='string'||!UUID.test(row.project_id)||typeof row.asset_id!=='string'||!ASSET.test(row.asset_id)||!['stored','quarantined','reserved'].includes(row.state))throw pending();
    const key=row.project_id+'/'+row.asset_id;if(seen.has(key))throw pending();seen.add(key);
   }
   return result.data;
  }
  try{
   if((await manifest()).length===0)return;
   const url=new URL(endpoint);
   if(url.protocol!=='https:'||url.hostname!==HOST||url.port||url.username||url.password||url.pathname!=='/'||url.search||url.hash||typeof token!=='string'||! /^[0-9a-f]{64}$/.test(token))throw pending();
   const response=await fetcher(url.origin+'/internal/v1/account-cleanup/'+userId,{method:'POST',headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000)});
   // Worker handles one bounded batch; 409 remains retryable. No optimistic finalization.
   if(response.status!==200||(await response.json())?.code!=='cleanup_confirmed'||(await manifest()).length!==0)throw pending();
  }catch{throw pending();}
 };
}
