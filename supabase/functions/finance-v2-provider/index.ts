import {runSingleRefund} from "../_shared/finance-v2-single-refund-handler.mjs";
import {runRefundEmailWorker} from "../_shared/finance-v2-refund-email-worker-draft.mjs";
import {runFinanceV2RefundRecovery} from "../_shared/finance-v2-refund-recovery-handler-draft.mjs";
import {runFinanceV2RefundSubmission} from "../_shared/finance-v2-refund-submission-handler-draft.mjs";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {readBodyLimited} from "../_shared/request-body.ts";
import {requestRazorpayApi} from "../_shared/razorpay-provider-core.js";
import {getSitePublishingCorsHeaders,isAllowedSitePublishingOrigin} from "../_shared/site-publishing-cors.js";
import {runFinanceV2Provider,checkFinanceV2LegacyReadiness,enableFinanceV2GlobalCheckout} from "../_shared/finance-v2-provider.mjs";
import {diagnoseLegacyOrders} from "../_shared/finance-v2-legacy-order-diagnostic.mjs";
import {getTestReconciliationJSON} from "../_shared/test-reconciliation-transport.mjs";

Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")??"";
 const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...getSitePublishingCorsHeaders(origin)};
 const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
 if(!isAllowedSitePublishingOrigin(origin))return reply(403,{error:"origin_not_allowed"});
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
 const token=(req.headers.get("authorization")??"").match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)return reply(401,{error:"authentication_required"});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),keyId=Deno.env.get("RAZORPAY_KEY_ID"),keySecret=Deno.env.get("RAZORPAY_KEY_SECRET");
 if(url!=="https://vctyqqzedytovfsayqae.supabase.co"||!anon)return reply(503,{error:"finance_v2_provider_unavailable"});
 const testLane=Deno.env.get("RAZORPAY_MODE")==="test"&&Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED")==="true";
 const testCredentials=Boolean(keyId&&/^rzp_test_[A-Za-z0-9]+$/.test(keyId)&&keySecret);
 const submitEnabled=Deno.env.get("BMW_FINANCE_V2_CHECKOUT_ENABLED")==="true";
 let body:unknown;
 try{const bytes=await readBodyLimited(req,2048);if(!bytes)return reply(413,{error:"request_too_large"});body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{return reply(400,{error:"finance_v2_invalid_request"});}
 try{
  const userClient=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await userClient.auth.getUser(token);
  if(error||!data.user)return reply(401,{error:"invalid_or_expired_session"});
  // Owner-only, read-only readiness; no order creation, financial mutation,
  // key values, provider order payloads or customer records in the response.
  if(body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).length===1&&(body as {action?:unknown}).action==="readiness"){
   const owner=await userClient.rpc("finance_v2_owner_catalogue");
   if(owner.error)return reply(403,{error:"finance_v2_owner_mfa_required"});
   let providerReachable=false;
   if(testLane&&testCredentials&&keyId&&keySecret){
    try{
     const check=await requestRazorpayApi({mode:"test",path:"orders?count=1",method:"GET",keyId,keySecret});
     providerReachable=check.ok===true&&check.body!==null&&typeof check.body==="object"&&Array.isArray(check.body.items)&&check.body.items.length<=1&&check.body.count===check.body.items.length;
    }catch{/* No provider details exposed. */}
   }
   return reply(200,{target:"Testing001",testLane,testCredentials,serviceCredentialPresent:Boolean(service),submitEnabled,providerReachable,ready:Boolean(testLane&&testCredentials&&service&&submitEnabled&&providerReachable)});
  }
  if(body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).sort().join(",")==="action,offset"&&(body as {action?:unknown}).action==="legacy-order-diagnostic"){
   if(!keyId||!keySecret||!testLane||!testCredentials)return reply(503,{error:"finance_v2_provider_unavailable"});
   const result=await diagnoseLegacyOrders({offset:(body as {offset?:unknown}).offset,config:{url,mode:"test",lane:"true",keyId,keySecret},userClient,get:(providerUrl:string)=>getTestReconciliationJSON({url:providerUrl,keyId,keySecret})});
   return reply(result.status,result.body);
  }
  if(body&&typeof body==="object"&&!Array.isArray(body)&&(body as {action?:unknown}).action==="send-next-refund-test-email"){
   if(!service||!testLane)return reply(503,{error:"refund_email_worker_closed"});
   const emailAdmin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
   const result=await runRefundEmailWorker({body,config:{url,mode:"test",emailFlag:Deno.env.get("BMW_FINANCE_V2_REFUND_EMAIL_ENABLED"),apiKey:Deno.env.get("BREVO_API_KEY"),sender:Deno.env.get("BMW_REFUND_EMAIL_SENDER"),testSink:Deno.env.get("BMW_REFUND_EMAIL_TEST_SINK")},userClient,admin:emailAdmin});
   return reply(result.status,result.body);
  }
  if(!service||!keyId||!keySecret||!testLane||!testCredentials)return reply(503,{error:"finance_v2_provider_unavailable"});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  if(body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).sort().join(",")==="action,email"&&(body as {action?:unknown}).action==="legacy-readiness"){
   const result=await checkFinanceV2LegacyReadiness({email:(body as {email?:unknown}).email,config:{url,mode:"test",lane:"true",keyId,keySecret,submitFlag:Deno.env.get("BMW_FINANCE_V2_CHECKOUT_ENABLED")},userClient,admin,request:(path:string,method:string,body?:unknown)=>requestRazorpayApi({mode:"test",path,method,body,keyId,keySecret})});
   return reply(result.status,result.body);
  }
  if(body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).sort().join(",")==="action,reason,revision"&&(body as {action?:unknown}).action==="enable-global-checkout"){
   const input=body as {revision?:unknown,reason?:unknown};
   const result=await enableFinanceV2GlobalCheckout({actor:data.user.id,revision:input.revision,reason:input.reason,config:{url,mode:"test",lane:"true",keyId,keySecret,submitFlag:Deno.env.get("BMW_FINANCE_V2_CHECKOUT_ENABLED")},userClient,admin,request:(path:string,method:string,body?:unknown)=>requestRazorpayApi({mode:"test",path,method,body,keyId,keySecret})});
   return reply(result.status,result.body);
  }
  if(body&&typeof body==="object"&&!Array.isArray(body)&&["single-submit-refund","single-recover-refund"].includes(String((body as {action?:unknown}).action))){
   const result=await runSingleRefund({body,config:{url,mode:"test",lane:"true",keyId,keySecret},userClient,admin,providerGet:(path:string)=>requestRazorpayApi({mode:"test",path,method:"GET",keyId,keySecret})});
   return reply(result.status,result.body);
  }
  if(body&&typeof body==="object"&&!Array.isArray(body)&&(body as {action?:unknown}).action==="recover-refund"){
   const result=await runFinanceV2RefundRecovery({body,config:{url,mode:"test",lane:"true",keyId,keySecret,recoveryFlag:Deno.env.get("BMW_FINANCE_V2_REFUND_RECOVERY_ENABLED")},userClient,admin,providerGet:(path:string)=>requestRazorpayApi({mode:"test",path,method:"GET",keyId,keySecret})});
   return reply(result.status,result.body);
  }
  if(body&&typeof body==="object"&&!Array.isArray(body)&&(body as {action?:unknown}).action==="submit-refund"){
   const result=await runFinanceV2RefundSubmission({body,config:{url,mode:"test",lane:"true",keyId,keySecret,executionFlag:Deno.env.get("BMW_FINANCE_V2_REFUND_EXECUTION_ENABLED")},userClient,providerGet:(path:string)=>requestRazorpayApi({mode:"test",path,method:"GET",keyId,keySecret})});
   return reply(result.status,result.body);
  }
  const result=await runFinanceV2Provider({body,actor:data.user.id,config:{url,mode:"test",lane:"true",keyId,keySecret,submitFlag:Deno.env.get("BMW_FINANCE_V2_CHECKOUT_ENABLED")},userClient,admin,request:(path:string,method:string,body?:unknown)=>requestRazorpayApi({mode:"test",path,method,body,keyId,keySecret})});
  return reply(result.status,result.body);
 }catch{return reply(503,{error:"finance_v2_provider_unavailable"});}
});
