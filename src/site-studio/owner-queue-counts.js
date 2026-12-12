// Count-only owner notifications. Missing/invalid data is unknown, never zero.
export const OWNER_QUEUE_KEYS=Object.freeze(["support","reviews","reports","template_requests"]);
export function validateOwnerQueueCount(value,queue){
 if(!OWNER_QUEUE_KEYS.includes(queue)||!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==3||value.version!==1||value.queue!==queue||!Number.isSafeInteger(value.outstanding)||value.outstanding<0)throw Error("owner_queue_count_invalid");
 return value.outstanding;
}
export function summarizeOwnerQueueCounts(queues,counts){
 const values=queues.map(q=>counts?.[q]);
 const verified=values.filter(v=>Number.isSafeInteger(v)&&v>=0);
 const total=verified.reduce((a,b)=>a+b,0);
 return {total:Number.isSafeInteger(total)?total:0,unknown:verified.length!==values.length||!Number.isSafeInteger(total)};
}
export async function readOwnerQueueCounts(client,queues,signal){
 const rows=await Promise.all(queues.map(async queue=>{
  try{
   const r=await client.rpc("owner_workspace_queue_count",{p_queue:queue}).abortSignal(signal);
   if(r.error)throw r.error;
   return [queue,validateOwnerQueueCount(r.data,queue)];
  }catch{return [queue,null];}
 }));
 return Object.fromEntries(rows);
}

// Compatibility path for deployments without the new aggregate RPC.
// A capped list cannot establish an exact outstanding count when the cap is reached.
export async function readLegacyOwnerQueueCounts(client,queues,signal){
 const rows=await Promise.all(queues.map(async queue=>{
  try{
   let request;
   if(queue==="support")request=client.rpc("list_site_customer_support_tickets",{p_status:null,p_limit:50,p_before:null});
   else if(queue==="reviews")request=client.rpc("list_site_customer_reviews",{p_status:"pending",p_limit:50});
   else if(queue==="template_requests"){
    const r=await client.from("consultation_requests").select("id",{count:"exact",head:true}).eq("request_kind","template-on-demand").eq("status","new").abortSignal(signal);
    return [queue,!r.error&&Number.isSafeInteger(r.count)&&r.count>=0?r.count:null];
   }else return [queue,null];
   const r=await request.abortSignal(signal);
   if(r.error||!Array.isArray(r.data)||r.data.length>=50||r.data.some(x=>!x||typeof x.status!=="string"))return [queue,null];
   return [queue,r.data.filter(x=>queue==="support"?["new","in_progress"].includes(x.status):x.status==="pending").length];
  }catch{return [queue,null];}
 }));
 return Object.fromEntries(rows);
}
