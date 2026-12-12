// Unregistered server composition. No automatic startup, secret lookup or deployment.
import {createActivationHandler,providerGate} from "./activation-boundary.mjs";
import {createGeminiAdapter} from "./gemini-adapter.mjs";
import {createAuthVerifier} from "./boundary.mjs";
export function composeSupportProvider({authClient,serviceClient,accountActive,readConfig,readSecret,transport,diagnostic=(_code="")=>{}}={}){
 const authenticate=createAuthVerifier(authClient);
 return createActivationHandler({
 authenticate,accountActive,readConfig,
 reserveProviderUsage:async actor=>{const r=await serviceClient.rpc("reserve_support_ai_provider_usage",{p_actor:actor});return !r?.error&&r.data===true;},
 selectProvider:async request=>{
 const config=await readConfig();
 if(!providerGate(config))return null;
 const key=await readSecret("GEMINI_API_KEY");
 if(typeof key!=="string"||!key.trim()){diagnostic("key_missing");return null;}
 return createGeminiAdapter({transport,key,model:config.model,timeoutMs:4500,diagnostic})(request);
 }
 });
}
