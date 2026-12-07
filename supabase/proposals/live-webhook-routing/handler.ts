// Review-only signed handler; injection keeps tests entirely offline.
import {readBodyLimited} from "../../functions/_shared/request-body.ts";
import {parseRazorpayOrderPaidEnvelope,sha256Hex,verifyRazorpayWebhookSignature} from "../../functions/_shared/razorpay-webhook-core.js";
import {processPaidOrder} from "./routing.mjs";
type Rpc = (name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown,error:unknown}>;
type ReadEnv = (name:string)=>string|undefined;
type MakeRpc = (url:string,key:string)=>Rpc;
function json(status:number,body:Record<string,unknown>){
 return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
}
export function makeHandler(readEnv:ReadEnv,makeRpc:MakeRpc){
 return async(req:Request):Promise<Response>=>{
  if(req.method!=="POST")return json(405,{error:"method_not_allowed"});
  const url=readEnv("SUPABASE_URL"),secret=readEnv("RAZORPAY_LIVE_WEBHOOK_SECRET"),key=readEnv("SUPABASE_SERVICE_ROLE_KEY");
  if(url!=="https://gttcbcmwibafbvkebhhh.supabase.co"||readEnv("RAZORPAY_MODE")!=="live"||!secret||!key)return json(503,{error:"razorpay_live_webhook_not_configured"});
  let raw:Uint8Array|null;
  try{raw=await readBodyLimited(req,1_000_000)}catch{return json(400,{error:"invalid_webhook_body"})}
  if(!raw)return json(413,{error:"webhook_body_too_large"});
  if(!await verifyRazorpayWebhookSignature(raw,req.headers.get("x-razorpay-signature")??"",secret))return json(401,{error:"invalid_webhook_signature"});
  let event;
  try{event=parseRazorpayOrderPaidEnvelope(new TextDecoder("utf-8",{fatal:true}).decode(raw),req.headers.get("x-razorpay-event-id")??"")}
  catch{return json(400,{error:"invalid_order_webhook_payload"})}
  try{
   const result=await processPaidOrder(makeRpc(url,key),event,await sha256Hex(raw));
   return json(result.status,result.body);
  }catch{return json(503,{error:"payment_processing_unavailable"})}
 };
}
