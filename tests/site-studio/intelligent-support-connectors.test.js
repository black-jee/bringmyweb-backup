import test from "node:test";
import assert from "node:assert/strict";
import {composeSupportProvider} from "../../supabase/proposals/intelligent-support-ai/server-connector.mjs";
import {requestAssistedGuide} from "../../src/site-studio/intelligent-support/provider-client.js";
import {KNOWLEDGE_VERSION} from "../../src/site-studio/intelligent-support/knowledge-catalogue.js";
const cfg={deployment:"preview",supabaseUrl:"https://vctyqqzedytovfsayqae.supabase.co",enabled:true,mode:"free_provider",eligibilityReviewed:true,privacyReviewed:true,freeProjectVerified:true,paidAuthorized:false,model:"gemini-3.5-flash-lite"};
test("server composition consumes quota and sends only canonical signals",async()=>{
 let calls=0;
 const handler=composeSupportProvider({authClient:{auth:{getUser:async()=>({data:{user:{id:"10000000-0000-4000-8000-000000000001",is_anonymous:false}}})}},serviceClient:{rpc:async(name)=>{assert.equal(name,"reserve_support_ai_provider_usage");return {data:true}}},accountActive:async()=>true,readConfig:async()=>cfg,readSecret:async name=>{assert.equal(name,"GEMINI_API_KEY");return "synthetic-key"},transport:async(url,opts)=>{calls++;assert.equal(opts.headers["x-goog-api-key"],"synthetic-key");assert.ok(!opts.body.includes("please"));return new Response(JSON.stringify({candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify({articleId:"edit",revision:1})}]}}]}))}});
 const r=await handler(new Request("https://example.invalid",{method:"POST",headers:{Authorization:"Bearer a.b.c","Content-Type":"application/json"},body:JSON.stringify({question:"please layout preview",locale:"en"})}));
 assert.equal((await r.json()).route,"provider");assert.equal(calls,1);
});
test("frontend opt in, refund exclusion, and catalogue reconstruction",async()=>{
 let calls=0;const client={functions:{invoke:async()=>{calls++;return {data:{route:"provider",answer:{kind:"verified_guidance",version:KNOWLEDGE_VERSION,locale:"en",articleId:"edit",revision:1,answer:"invented"}}}}}};
 const args={client,question:"layout preview",locale:"en",enabled:true,consent:true};
 for(const override of [{enabled:false},{consent:false},{context:{entry:"refund"}}])assert.equal((await requestAssistedGuide({...args,...override})).kind,"unknown");
 assert.equal(calls,0);const a=await requestAssistedGuide(args);assert.equal(a.kind,"verified_guidance");assert.notEqual(a.answer,"invented");assert.equal(calls,1);
});

test("revoked request never displays delayed provider answer",async()=>{
 const controller=new AbortController();let complete;
 const client={functions:{invoke:()=>new Promise(resolve=>{complete=resolve;})}};
 const pending=requestAssistedGuide({client,question:"layout preview",locale:"en",enabled:true,consent:true,signal:controller.signal});
 controller.abort();complete({data:{route:"provider",answer:{kind:"verified_guidance",version:KNOWLEDGE_VERSION,locale:"en",articleId:"edit",revision:1}}});
 assert.equal((await pending).kind,"unknown");
});
