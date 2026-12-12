// Store only an account-scoped digest and random request key, not support text.
const validUuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function supportRequestKey(accountId,payload,cryptoApi,storage){
 if(!validUuid(accountId))throw Error("Sign in again before submitting support.");
 const bytes=new TextEncoder().encode(JSON.stringify([payload.p_project_id,payload.p_category,payload.p_subject,payload.p_message]));
 const digest=Array.from(new Uint8Array(await cryptoApi.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
 const slot="bmw:support-request:v1:"+accountId+":"+digest;
 let key=storage.getItem(slot);
 if(!validUuid(key)){key=cryptoApi.randomUUID();storage.setItem(slot,key);}
 return {key,slot};
}
export function clearSupportRequestKey(storage,request){
 if(request&&storage.getItem(request.slot)===request.key)storage.removeItem(request.slot);
}
