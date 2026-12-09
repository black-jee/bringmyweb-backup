export const REASONS=Object.freeze({copyright:"Copyright",phishing:"Phishing",fraud:"Fraud",malware:"Malware",legal_order:"Legal order",other_unlawful_content:"Other unlawful content"});
export const ACTIONS=Object.freeze({received:["start_review"],reviewing:["dismiss","restrict"],restricted:["record_appeal","release"],appeal_pending:["uphold","release"],closed:[]});
export const ACTION_LABELS=Object.freeze({start_review:"Start review",dismiss:"Dismiss complaint",restrict:"Restrict website",record_appeal:"Record appeal",uphold:"Uphold restriction",release:"Release restriction"});
export function isLegalOperatorPreviewRoute(path,env,url){return path==="/studio/legal-operator"&&env==="preview"&&url==="https://vctyqqzedytovfsayqae.supabase.co";}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const refOK=s=>typeof s==="string"&&s.trim().length>=3&&s.trim().length<=120&&!/[\u0000-\u001f\u007f]/.test(s);
const checkedTime=s=>{const t=Date.parse(s);if(typeof s!=="string"||!Number.isFinite(t)||!/(?:Z|[+-]\d\d:\d\d)$/.test(s))throw Error("Enter a date with its timezone.");return new Date(t).toISOString();};
export function registrationArgs(target,reason,receipt,received,deadline){
 if(!uuid.test(target?.project_id||"")||!Object.hasOwn(REASONS,reason)||!refOK(receipt))throw Error("Confirm the website, reason and receipt reference.");
 const at=checkedTime(received),due=deadline?checkedTime(deadline):null;
 if(Date.parse(at)>Date.now()||(due&&Date.parse(due)<Date.parse(at)))throw Error("Check receipt time and deadline.");
 return {p_project:target.project_id,p_reason:reason,p_receipt_reference:receipt.trim(),p_received_at:at,p_deadline:due};
}
export function decisionArgs(row,action,reference,confirmed){
 if(!uuid.test(row?.case_id||"")||!Number.isSafeInteger(row.review_revision)||row.review_revision<0||!ACTIONS[row.review_status]?.includes(action)||!refOK(reference)||confirmed!==true)throw Error("Confirm the case, action and decision reference.");
 return {p_case_id:row.case_id,p_expected_revision:row.review_revision,p_action:action,p_reference:reference.trim()};
}
export async function operatorRpc(client,name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
export async function operatorStatus(client){const data=await operatorRpc(client,"get_site_legal_operator_status");if(typeof data?.enabled!=="boolean")throw Error("Invalid release status.");return data.enabled?"enabled":"disabled";}
export async function casePage(client,cursor=null){const data=await operatorRpc(client,"get_site_legal_operator_cases",{p_limit:30,p_before_received_at:cursor?.received_at??null,p_before_case_id:cursor?.case_id??null});if(!Array.isArray(data))throw Error("Case list unavailable.");return data;}
