import test from "node:test";
import assert from "node:assert/strict";
import {createActivationHandler,providerGate} from "../../supabase/proposals/intelligent-support-ai/activation-boundary.mjs";
const config={deployment:"preview",supabaseUrl:"https://vctyqqzedytovfsayqae.supabase.co",enabled:true,mode:"free_provider",eligibilityReviewed:true,privacyReviewed:true,freeProjectVerified:true,paidAuthorized:false};
const actor="10000000-0000-4000-8000-000000000001";
function fixture(overrides={}){
 const calls={quota:0,provider:0};
 const handler=createActivationHandler({authenticate:async()=>({id:actor}),accountActive:async()=>true,readConfig:async()=>config,reserveProviderUsage:async()=>{calls.quota++;return true;},selectProvider:async r=>{calls.provider++;assert.deepEqual(Object.keys(r).sort(),["candidates","locale","signals","version"]);return r.candidates[0];},...overrides});
 const send=async(question="layout preview",opts={})=>{const r=await handler(new Request("https://example.invalid/support",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer a.b.c"},body:JSON.stringify({question,locale:"en"}),...opts}));return {status:r.status,...await r.json()};};
 return {calls,send};
}
test("every required activation gate fails closed",async()=>{assert.equal(providerGate(config),true);for(const key of Object.keys(config)){const f=fixture({readConfig:async()=>({...config,[key]:undefined})});assert.equal((await f.send()).route,"human");assert.equal(f.calls.quota,0);assert.equal(f.calls.provider,0);}});
test("known answer and private or financial question never consume quota",async()=>{const f=fixture();assert.equal((await f.send("how can i change my layout")).route,"local");for(const q of ["payment refund","layout preview 123456","layout preview private@example.com"])assert.equal((await f.send(q)).route,"human");assert.deepEqual(f.calls,{quota:0,provider:0});});
test("verified provider selection returns only catalogue content",async()=>{const f=fixture();const r=await f.send();assert.equal(r.route,"provider");assert.equal(r.answer.kind,"verified_guidance");assert.deepEqual(f.calls,{quota:1,provider:1});});
test("authentication, inactive account and malformed request denied",async()=>{for(const o of [{authenticate:async()=>null},{accountActive:async()=>false},{authenticate:async()=>{throw Error();}}]){const f=fixture(o);assert.equal((await f.send()).status,401);assert.deepEqual(f.calls,{quota:0,provider:0});}const f=fixture();assert.equal((await f.send("layout preview",{body:"{"})).status,400);assert.equal((await f.send("layout preview",{headers:{}})).status,415);});
test("quota denial, provider errors and invalid output fall back",async()=>{for(const o of [{reserveProviderUsage:async()=>false},{reserveProviderUsage:async()=>{throw Error();}},{selectProvider:async()=>{throw Error();}},{selectProvider:async()=>({articleId:"payment",revision:1})},{selectProvider:async()=>({articleId:"edit",revision:1,answer:"invented"})}])assert.equal((await fixture(o).send()).route,"human");});
test("configuration revoked after reservation prevents outbound call",async()=>{let reads=0;const f=fixture({readConfig:async()=>++reads===1?config:{...config,enabled:false}});assert.equal((await f.send()).route,"human");assert.deepEqual(f.calls,{quota:1,provider:0});});
