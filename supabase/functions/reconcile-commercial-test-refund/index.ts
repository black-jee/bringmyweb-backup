import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {readBodyLimited} from "../_shared/request-body.ts";
import {requestRazorpayApi} from "../_shared/razorpay-provider-core.js";
import {reconcileCommercialTestRefund} from "../_shared/commercial-test-refund-reconciliation.js";
import {discoverCommercialTestRefunds,parseCommercialRefundReviewRequest} from "../_shared/commercial-test-refund-discovery.js";
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
function equal(a:string,b:string){
 const x=new TextEncoder().encode(a),y=new TextEncoder().encode(b);let diff=x.length^y.length;
 for(let i=0;i<Math.max(x.length,y.length);i++)diff|=(x[i]??0)^(y[i]??0);return diff===0;
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"",token=Deno.env.get("DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN")||"";
 if(service.length<32||token.length<32||!equal(req.headers.get("authorization")||"","Bearer "+service)||!equal(req.headers.get("x-dimw-reconciliation-token")||"",token))return reply(401,{error:"refund_reconciliation_not_authorized"});
 const url=Deno.env.get("SUPABASE_URL"),keyId=Deno.env.get("RAZORPAY_KEY_ID"),keySecret=Deno.env.get("RAZORPAY_KEY_SECRET");
 if(url!=="https://vctyqqzedytovfsayqae.supabase.co"||Deno.env.get("RAZORPAY_MODE")!=="test"||Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED")!=="true"||Deno.env.get("BMW_COMMERCIAL_TEST_REFUND_REVIEW_ENABLED")!=="true"||!keyId||!/^rzp_test_[A-Za-z0-9]+$/.test(keyId)||!keySecret)return reply(503,{error:"refund_review_disabled"});
 let request:{kind:string;id:string};
 try{const bytes=await readBodyLimited(req,1024);if(!bytes)return reply(413,{error:"request_too_large"});request=parseCommercialRefundReviewRequest(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));}catch{return reply(400,{error:"invalid_request"});}
 const providerGet=(path:string)=>requestRazorpayApi({path,method:"GET",mode:"test",keyId,keySecret});
 if(request.kind==="inventory"){
  try{
   const inventory=await discoverCommercialTestRefunds({payment:request.id,providerGet,maxPages:3});
   // This result describes provider inventory only; it creates no ledger facts.
   return reply(inventory.complete?200:202,{...inventory,recorded:false});
  }catch{return reply(503,{error:"refund_inventory_requires_review"});}
 }
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const result=await reconcileCommercialTestRefund({refund:request.id,providerGet,recordRefund:async(args:Record<string,unknown>)=>{const {data,error}=await admin.rpc("commercial_test_record_verified_refund",args);if(error)throw Error("refund_database_review_required");return data;}});
  return reply(result.recorded?200:result.status==="pending"?202:409,result);
 }catch{return reply(503,{error:"refund_reconciliation_requires_review"});}
});
