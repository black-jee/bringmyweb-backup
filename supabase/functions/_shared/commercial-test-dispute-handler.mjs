// Test-only transport. Never accepts a caller-supplied project, credential or RPC.
import {verifyCommercialTestDispute} from "./commercial-test-dispute-verifier.mjs";
const PROJECT="https://vctyqqzedytovfsayqae.supabase.co";
const LIMIT=262144;
const reply=(status,code)=>new Response(JSON.stringify({status:code}),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
async function boundedBody(request){
 const declared=request.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>LIMIT))throw Error("body_too_large");
 if(!request.body)throw Error("body_invalid");
 const reader=request.body.getReader();let total=0;const chunks=[];
 try{
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>LIMIT){await reader.cancel();throw Error("body_too_large");}chunks.push(value);}
 }finally{reader.releaseLock();}
 const raw=new Uint8Array(total);let offset=0;
 for(const c of chunks){raw.set(c,offset);offset+=c.byteLength;}
 return raw;
}
export function createCommercialTestDisputeHandler({config,projectUrl,serviceKey,fetchImpl=fetch,now=Date.now}){
 return async function handle(request){
  if(request.method!=="POST")return reply(405,"method_not_allowed");
  if(projectUrl!==PROJECT||config?.mode!=="test"||config?.enabled!==true||typeof serviceKey!=="string"||!serviceKey)return reply(503,"disabled");
  let evidence;
  try{
   evidence=await verifyCommercialTestDispute({raw:await boundedBody(request),signature:request.headers.get("x-razorpay-signature"),eventId:request.headers.get("x-razorpay-event-id"),config,fetchImpl,now:now()});
  }catch(e){
   const code=e instanceof Error?e.message:"";
   if(code==="body_too_large")return reply(413,"body_too_large");
   if(code==="dispute_signature_invalid")return reply(401,"invalid_signature");
   if(code==="dispute_ingestion_disabled")return reply(503,"disabled");
   if(code==="dispute_provider_identity_mismatch")return reply(409,"provider_identity_mismatch");
   if(code.startsWith("dispute_provider_"))return reply(503,"verification_unavailable");
   return reply(400,"invalid_request");
  }
  try{
   const result=await fetchImpl(PROJECT+"/rest/v1/rpc/commercial_test_ingest_verified_dispute",{
    method:"POST",headers:{"apikey":serviceKey,"Authorization":"Bearer "+serviceKey,"Content-Type":"application/json","Accept":"application/json"},
    body:JSON.stringify(evidence),redirect:"error",signal:AbortSignal.timeout(10000)
   });
   if(!result.ok)return reply(503,"recording_unavailable");
   const data=await result.json();
   if(data?.recorded!==true||typeof data.duplicate!=="boolean"||data.financial_hold_required!==true)return reply(503,"recording_unconfirmed");
   return reply(200,data.duplicate?"duplicate":"recorded");
  }catch{return reply(503,"recording_unavailable");}
 };
}
