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
