// Draft transport only. Never import from a deployed endpoint until acceptance.
// Test sink receives synthetic event text, not customer addresses or free text.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const email=v=>typeof v==="string"&&v.length<=254&&/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(v);
const skipped=()=>({outcome:"skipped",messageId:null});
const uncertain=()=>({outcome:"uncertain",messageId:null});
export function refundEmailText(event){
 const amount=event?.amount_minor;
 const money=Number.isSafeInteger(amount)&&amount>0?(amount/100).toLocaleString("en-IN",{style:"currency",currency:"INR"}):null;
 switch(event?.event){
 case "requested":if(amount===null)return ["Refund request received","Your refund request is awaiting review. A refund is not guaranteed."];break;
 case "approved":if(money)return ["Refund approved",money+" approved. Processing and verification are still pending."];break;
 case "rejected":if(amount===0)return ["Refund request declined","Review the request in payment history or contact support."];break;
 case "processed":if(money)return ["Refund processed",money+" verified as processed. Your bank or payment provider may take additional time to credit the amount."];break;
 }
 return null;
}
export async function sendReservedRefundEmailDraft({reservation:r,config,fetchImpl=fetch}){
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.emailFlag!=="true"||typeof config.apiKey!=="string"||!config.apiKey||!email(config.sender)||!email(config.testSink)||r?.claimed!==true||!uuid.test(r.attempt_id||"")||!uuid.test(r.request_id||""))return skipped();
 const copy=refundEmailText(r);if(!copy)return skipped();
 try{
 const res=await fetchImpl("https://api.brevo.com/v3/smtp/email",{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000),headers:{"api-key":config.apiKey,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({sender:{email:config.sender,name:"BringMyWeb Test"},to:[{email:config.testSink}],subject:"[TEST] "+copy[0],textContent:"TEST MODE — no real financial transaction. "+copy[1]+" Sign in to review payment history.",headers:{IdempotencyKey:r.attempt_id},tags:["refund-test"]})});
 if(!res.ok||!res.body)return uncertain();
 // Bound the response independently; never log provider payloads.
 const reader=res.body.getReader();let bytes=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16384){await reader.cancel();return uncertain();}chunks.push(value);}}finally{reader.releaseLock();}
 const buffer=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){buffer.set(chunk,offset);offset+=chunk.byteLength;}
 const d=JSON.parse(new TextDecoder().decode(buffer));
 if(typeof d.messageId!=="string"||d.messageId.length<1||d.messageId.length>300||/[\x00-\x1f\x7f]/.test(d.messageId))return uncertain();
 return {outcome:"accepted",messageId:d.messageId};
 }catch{return uncertain();}
}
