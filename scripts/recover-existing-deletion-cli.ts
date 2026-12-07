// Manual operator entry point. No HTTP endpoint, cron or automatic execution.
// Execute only from a protected environment using a dedicated Testing001 secret.
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {recoverExistingDeletion,validateRecoveryRequest} from "./recover-existing-deletion.ts";
async function main(){
 const url=Deno.env.get("SUPABASE_URL")??"";
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
 if(Deno.args.length!==2)throw Error("invalid_arguments");
 const [userId,confirmation]=Deno.args;
 validateRecoveryRequest(url,userId,confirmation);
 if(key.length<32)throw Error("operator_credential_missing");
 const result=await recoverExistingDeletion({url,userId,confirmation,endpoint:Deno.env.get("R2_CLEANUP_ENDPOINT"),token:Deno.env.get("R2_CLEANUP_TOKEN"),createAdmin:()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>{const target=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);if(target.origin!==url)throw Error("unexpected_backend_origin");return fetch(input,{...init,redirect:"error"});}}})});
 console.log(result.code);
}
if(import.meta.main){
 try{await main();}catch{console.error("recovery_not_confirmed; retain deletion barrier and review restricted provider evidence");Deno.exitCode=1;}
}
