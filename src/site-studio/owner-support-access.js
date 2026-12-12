// UI access only: every support RPC remains independently authorized by the database.
// Never persist, log or expose session tokens.
export async function readOwnerSupportAccess(client,ownerId,{timeoutMs=10000}={}){
 if(!ownerId)return "unavailable";
 let timer;
 const check=async()=>{
  const first=await client.auth.getSession();
  const session=first.data?.session;
  if(first.error||session?.user?.id!==ownerId||typeof session.access_token!=="string"||!session.access_token)return "unavailable";
  const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assurance.error)return "unavailable";
  const last=await client.auth.getSession();
  if(last.error||last.data?.session?.user?.id!==ownerId||last.data.session.access_token!==session.access_token)return "unavailable";
  return assurance.data?.currentLevel==="aal2"?"verified":assurance.data?.currentLevel==="aal1"?"required":"unavailable";
 };
 try{return await Promise.race([check(),new Promise(resolve=>{timer=setTimeout(()=>resolve("unavailable"),timeoutMs);})]);}
 catch{return "unavailable";}
 finally{clearTimeout(timer);}
}
export function supportAccessQueues(queues,access){return access==="verified"?queues:queues.filter(queue=>queue!=="support");}
