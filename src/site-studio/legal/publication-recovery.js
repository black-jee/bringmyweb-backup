// Financial confirmation and public availability are separate facts.
export const POLICY_HOLD_MESSAGE="Payment verified. Your website needs policy review before it can be public. Open its private preview, review the policies and republish with your existing access. Do not pay again.";
export const PUBLICATION_CHECK_MESSAGE="Your saved publication is confirmed, but public access could not be verified. Check My Sites and Billing before making another payment.";
export async function readPublicationStatus(client,projectId,signal){
 if(typeof projectId!=="string"||!projectId)return "unknown";
 try{
  const request=(name)=>{const call=client.rpc(name,{p_project_id:projectId});return signal&&typeof call.abortSignal==="function"?call.abortSignal(signal):call;};
  const [hold,access]=await Promise.all([request("get_my_site_legal_publication_status"),request("site_project_has_public_entitlement")]);
  if(!hold?.error&&hold?.data?.policy_review_required===true)return "held";
  if(hold?.error||access?.error||hold?.data?.policy_review_required!==false||typeof access?.data!=="boolean")return "unknown";
  return access.data?"live":"private";
 }catch{return "unknown";}
}
export async function readPublicationStatuses(client,sites,signal){
 const result=[];
 for(let i=0;i<sites.length;i+=4){
  const batch=sites.slice(i,i+4);
  result.push(...await Promise.all(batch.map(async site=>({...site,legalPublicationStatus:site.status==="published"?await readPublicationStatus(client,site.id,signal):"private"}))));
 }
 return result;
}
export function publicationPresentation(site){
 if(site.legalPublicationStatus==="held")return {live:false,label:"Policy review",detail:"Review policies and republish with existing access"};
 if(site.status!=="published")return {live:false,label:"Draft",detail:"Private draft"};
 if(site.legalPublicationStatus==="unknown")return {live:false,label:"Checking access",detail:"Public access not verified"};
 if(site.legalPublicationStatus==="private")return {live:false,label:"Not public",detail:"Check publishing access"};
 return {live:true,label:"Live",detail:"Published website"};
}
