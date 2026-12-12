import {supportRequestKey,clearSupportRequestKey} from "../support-request-key.js";
const states=new Set(["new","in_progress","resolved","closed"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=/^[1-9][0-9]*$/;
export const SUPPORT_THREADS_ENABLED=import.meta.env?.VITE_SITE_SUPPORT_THREADS_ENABLED==="true"&&import.meta.env?.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env?.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co";
export const isClosed=status=>status==="resolved"||status==="closed";
export function validateThread(data,ticket){
 if(!data||data.ticket_id!==ticket||!uuid.test(ticket)||!states.has(data.status)||typeof data.subject!=="string"||typeof data.original!=="string"||typeof data.original_at!=="string"||!Array.isArray(data.messages)||data.messages.length>50||!(data.next_before===null||typeof data.next_before==="string"&&id.test(data.next_before)))throw Error("invalid_support_thread");
 if(data.resolution_at!==undefined&&data.resolution_at!==null&&(typeof data.resolution_at!=="string"||!Number.isFinite(Date.parse(data.resolution_at))))throw Error("invalid_support_thread");
 const seen=new Set();
 for(const m of data.messages){if(!m||typeof m.id!=="string"||!id.test(m.id)||seen.has(m.id)||!["customer","owner"].includes(m.sender)||typeof m.body!=="string"||typeof m.created_at!=="string")throw Error("invalid_support_thread");seen.add(m.id);}
 return data;
}
export function validateReply(data,ticket){
 if(!data||data.ticket_id!==ticket||typeof data.message_id!=="string"||!id.test(data.message_id)||!states.has(data.status))throw Error("unconfirmed_support_reply");
 return data;
}
export function replyIntent(status,owner,body){
 if(!states.has(status)||typeof body!=="string")return null;
 const text=body.trim();
 if(!text||text.length>4000||owner&&isClosed(status))return null;
 return {body:text,reopen:!owner&&isClosed(status)};
}
export function mergeThreadMessages(older,current){
 const rows=new Map([...older,...current].map(m=>[m.id,m]));
 return [...rows.values()].sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:BigInt(a.id)>BigInt(b.id)?1:0);
}
export function validateActivity(data){
 if(!Array.isArray(data)||data.length>30||data.some(x=>!x||!uuid.test(x.ticket_id)||typeof x.subject!=="string"||!states.has(x.status)||!["customer","owner"].includes(x.last_sender)||typeof x.last_message_at!=="string"))throw Error("invalid_support_activity");
 return data;
}

export async function prepareReplyRequest(accountId,ticketId,owner,intent,cryptoApi,storage){
 const request=await supportRequestKey(accountId,{p_project_id:ticketId,p_category:owner?"thread_owner":"thread_customer",p_subject:"reply",p_message:intent.body},cryptoApi,storage);
 const slot=request.slot+":intent";
 const raw=storage.getItem(slot);
 let prior=null;
 if(raw!==null){try{prior=JSON.parse(raw);}catch{throw Error("support_reply_retry_unavailable");}}
 if(prior?.key===request.key&&typeof prior.reopen!=="boolean")throw Error("support_reply_retry_unavailable");
 const reopen=prior?.key===request.key?prior.reopen:intent.reopen;
 storage.setItem(slot,JSON.stringify({key:request.key,reopen}));
 return {...request,reopen,intentSlot:slot};
}
export function clearReplyRequest(storage,request){
 clearSupportRequestKey(storage,request);
 const prior=JSON.parse(storage.getItem(request.intentSlot)||"null");
 if(prior?.key===request.key)storage.removeItem(request.intentSlot);
}
