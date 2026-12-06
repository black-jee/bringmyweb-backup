const TESTING='https://vctyqqzedytovfsayqae.supabase.co';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const pending=()=>Error('R2 image cleanup is pending; account deletion can be retried.');
// This check is mandatory on Testing001 even when the Worker is disabled.
// No R2 rows means no network call or Worker credentials are necessary.
export function createR2DeletionGate({supabaseUrl,endpoint,token,fetcher=fetch}) {
  if(supabaseUrl!==TESTING)return undefined;
  return async (admin,userId)=>{
    if(!UUID.test(userId))throw pending();
    async function manifest(){
      const result=await admin.rpc('list_site_r2_account_cleanup',{p_owner_user_id:userId});
      if(result.error||!Array.isArray(result.data)||result.data.length>8)throw pending();
      return result.data;
    }
    try {
      if((await manifest()).length===0)return;
      const url=new URL(endpoint);
      if(url.protocol!=='https:'||url.port||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!/^bringmyweb-assets-preview\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname)||typeof token!=='string'||! /^[0-9a-f]{64}$/.test(token))throw pending();
      const response=await fetcher(url.origin+'/internal/v1/account-cleanup/'+userId,{method:'POST',headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000)});
      // Never trust a Worker success response alone. Recheck durable state.
      if(response.status!==200)throw pending();
      const body=await response.json();
      if(body?.code!=='cleanup_confirmed'||(await manifest()).length!==0)throw pending();
    }catch{throw pending();}
  };
}
