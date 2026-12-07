// REVIEW ONLY. Stage into canonical deployed function with corrected import paths after approval.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {readBodyLimited} from "../../functions/_shared/request-body.ts";
import {parseRazorpayOrderPaidEnvelope,sha256Hex,verifyRazorpayWebhookSignature} from "../../functions/_shared/razorpay-webhook-core.js";
import {processPaidOrder} from "./routing.mjs";
function json(status:number,body:Record<string,unknown>){return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}
export async function handleRequest(req:Request){
 if(req.method!=="POST")return json(405,{error:"method_not_allowed"});
 const url=Deno.env.get("SUPABASE_URL"),secret=Deno.env.get("RAZORPAY_LIVE_WEBHOOK_SECRET"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(url!=="https://gttcbcmwibafbvkebhhh.supabase.co"||Deno.env.get("RAZORPAY_MODE")!=="live"||!secret||!key)return json(503,{error:"razorpay_live_webhook_not_configured"});
 let raw:Uint8Array|null;
 try{raw=await readBodyLimited(req,1_000_000)}catch{return json(400,{error:"invalid_webhook_body"})}
 if(!raw)return json(413,{error:"webhook_body_too_large"});
 if(!await verifyRazorpayWebhookSignature(raw,req.headers.get("x-razorpay-signature")??"",secret))return json(401,{error:"invalid_webhook_signature"});
 let event;
 try{event=parseRazorpayOrderPaidEnvelope(new TextDecoder("utf-8",{fatal:true}).decode(raw),req.headers.get("x-razorpay-event-id")??"")}catch{return json(400,{error:"invalid_order_webhook_payload"})}
 try{const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const result=await processPaidOrder(async(name:string,args:Record<string,unknown>)=>await admin.rpc(name,args),event,await sha256Hex(raw));
 return json(result.status,result.body)}catch{return json(503,{error:"payment_processing_unavailable"})}
}
if(import.meta.main)Deno.serve(handleRequest);
