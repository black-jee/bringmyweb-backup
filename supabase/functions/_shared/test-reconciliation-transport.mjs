// Shared Test Mode reconciliation transport. No create/capture/refund requests.
export const TESTING001_URL="https://vctyqqzedytovfsayqae.supabase.co";
export const MAX_PROVIDER_RESPONSE_BYTES=250000;
export function isTesting001(url){return url===TESTING001_URL;}
function allowedProviderURL(input){
 let u;try{u=new URL(input);}catch{return false;}
 if(u.origin!=="https://api.razorpay.com"||u.username||u.password||u.hash)return false;
 if(/^\/v1\/orders\/order_[A-Za-z0-9_-]{1,120}(?:\/payments)?$/.test(u.pathname))return !u.search;
 if(u.pathname!=="/v1/orders")return false;
 const entries=[...u.searchParams.entries()];
 return entries.length===2&&u.searchParams.getAll("count").length===1&&u.searchParams.get("count")==="100"&&u.searchParams.getAll("receipt").length===1&&/^[A-Za-z0-9_:-]{1,40}$/.test(u.searchParams.get("receipt")??"");
}
export async function readBoundedProviderJSON(response,max=MAX_PROVIDER_RESPONSE_BYTES){
 if(!response.ok)throw Error("provider_lookup_unavailable");
 const length=response.headers.get("Content-Length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max)){await response.body?.cancel().catch(()=>{});throw Error("provider_lookup_response_too_large");}
 if(!response.body)throw Error("provider_lookup_response_invalid");
 const reader=response.body.getReader(),bytes=new Uint8Array(max);
 let used=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   if(!(value instanceof Uint8Array)||used+value.length>max){await reader.cancel().catch(()=>{});throw Error("provider_lookup_response_too_large");}
   bytes.set(value,used);used+=value.length;
  }
 }finally{reader.releaseLock();}
 let data;
 try{data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes.subarray(0,used)));}catch{throw Error("provider_lookup_response_invalid");}
 if(!data||typeof data!=="object"||Array.isArray(data))throw Error("provider_lookup_response_invalid");
 return data;
}
/** @param {{url:string,keyId:string,keySecret:string,fetcher?:typeof fetch}} input */
export async function getTestReconciliationJSON({url,keyId,keySecret,fetcher=fetch}){
 if(!allowedProviderURL(url)||!/^rzp_test_[A-Za-z0-9]+$/.test(keyId)||typeof keySecret!=="string"||!keySecret)throw Error("provider_lookup_not_allowed");
 const response=await fetcher(url,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000),headers:{Authorization:"Basic "+btoa(keyId+":"+keySecret),Accept:"application/json"}});
 return readBoundedProviderJSON(response);
}
