import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {readBodyLimited} from "../_shared/request-body.ts";
import {requestRazorpayApi} from "../_shared/razorpay-provider-core.js";
import {getSitePublishingCorsHeaders,isAllowedSitePublishingOrigin} from "../_shared/site-publishing-cors.js";
import {runFinanceV2Provider} from "../_shared/finance-v2-provider.mjs";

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
 if(url!=="https://vctyqqzedytovfsayqae.supabase.co"||!anon||!service||!keyId||!keySecret||Deno.env.get("RAZORPAY_MODE")!=="test"||Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED")!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(keyId))return reply(503,{error:"finance_v2_provider_unavailable"});
 let body:unknown;
 try{const bytes=await readBodyLimited(req,2048);if(!bytes)return reply(413,{error:"request_too_large"});body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{return reply(400,{error:"finance_v2_invalid_request"});}
 try{
  const userClient=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await userClient.auth.getUser(token);
  if(error||!data.user)return reply(401,{error:"invalid_or_expired_session"});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await runFinanceV2Provider({body,actor:data.user.id,config:{url,mode:"test",lane:"true",keyId,keySecret,submitFlag:Deno.env.get("BMW_FINANCE_V2_CHECKOUT_ENABLED")},userClient,admin,request:(path:string,method:string,body?:unknown)=>requestRazorpayApi({mode:"test",path,method,body,keyId,keySecret})});
  return reply(result.status,result.body);
 }catch{return reply(503,{error:"finance_v2_provider_unavailable"});}
});
