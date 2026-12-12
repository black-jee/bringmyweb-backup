// Repository-only endpoint. Deployment and activation require separate approval.
import {createClient} from "npm:@supabase/supabase-js@2.57.0";
import {composeSupportProvider} from "../../proposals/intelligent-support-ai/server-connector.mjs";
const testing="https://vctyqqzedytovfsayqae.supabase.co";

const disabled=(reason:string)=>{console.info("support-provider gate",reason);return new Response(JSON.stringify({error:"support_provider_disabled"}),{status:503,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});};
export function createEndpoint({env,makeClient=createClient,transport=fetch}:{env:(name:string)=>string|undefined,makeClient?:typeof createClient,transport?:typeof fetch}){return async (request:Request)=>{
 const url=env("SUPABASE_URL");
 if(url!==testing)return disabled("project_mismatch");
 if(env("SUPPORT_PROVIDER_ENABLED")!=="true")return disabled("disabled_switch");
 if(env("SUPPORT_PROVIDER_ENVIRONMENT")!=="preview")return disabled("environment_mismatch");
 const origin=request.headers.get("origin");
 const approved=env("SUPPORT_PROVIDER_PREVIEW_ORIGIN");
 if(!approved||!/^https:\/\/bringmyweb-backup-[a-z0-9-]+-black-jee\.vercel\.app$/.test(approved))return disabled("origin_configuration_invalid");
 if(origin!==approved)return disabled("origin_mismatch");
 const headers={"Access-Control-Allow-Origin":approved,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
 if(request.method==="OPTIONS"){console.info("support-provider gate","preflight_ok");return new Response(null,{status:204,headers});}
 const anon=env("SUPABASE_ANON_KEY"),service=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!anon||!service)return disabled("supabase_credentials_missing");
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 const authClient=makeClient(url,anon,options),serviceClient=makeClient(url,service,options);
 const readConfig=()=>({deployment:env("SUPPORT_PROVIDER_ENVIRONMENT"),supabaseUrl:url,enabled:env("SUPPORT_PROVIDER_ENABLED")==="true",mode:"free_provider",eligibilityReviewed:env("SUPPORT_PROVIDER_ELIGIBILITY_REVIEWED")==="true",privacyReviewed:env("SUPPORT_PROVIDER_PRIVACY_REVIEWED")==="true",freeProjectVerified:env("SUPPORT_PROVIDER_FREE_PROJECT_VERIFIED")==="true",paidAuthorized:env("SUPPORT_PROVIDER_PAID_AUTHORIZED")!=="false",model:env("SUPPORT_PROVIDER_MODEL")});
 const handler=composeSupportProvider({authClient,serviceClient,accountActive:async(id:string)=>{const r=await serviceClient.rpc("is_account_active_for_user",{p_user_id:id});return !r.error&&r.data===true;},readConfig,readSecret:env,transport,diagnostic:(code="unknown")=>console.info("support-provider outcome",code)});
 const response=await handler(request);
 const merged=new Headers(response.headers);for(const [key,value] of Object.entries(headers))merged.set(key,value);
 return new Response(response.body,{status:response.status,headers:merged});
};}
if(import.meta.main)Deno.serve(createEndpoint({env:name=>Deno.env.get(name)}));
