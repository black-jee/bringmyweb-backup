// REVIEW ONLY. Do not deploy. Stage with pinned dependency paths after approval.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {makeHandler} from "./handler.ts";
export const handleRequest=makeHandler(name=>Deno.env.get(name),(url,key)=>{
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 return async(name,args)=>await admin.rpc(name,args);
});
if(import.meta.main)Deno.serve(handleRequest);
