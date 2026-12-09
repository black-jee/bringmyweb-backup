import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {loadLegalAcceptance,recordLegalAcceptance} from "../../src/site-studio/legal/policy-acceptance-client.js";
const policy_text="Synthetic fixture policy only.";
const sha256=createHash("sha256").update(policy_text).digest("hex");
const draft="11111111-1111-4111-8111-111111111111";
const valid={enabled:true,version:"fixture-v1",sha256,policy_text,accepted:false};
const mock=(data,error=null)=>({rpc:async()=>({data,error})});
test("disabled release never supplies draft policy text",async()=>assert.deepEqual(await loadLegalAcceptance(mock({enabled:false}),draft,1),{enabled:false}));
test("verified exact policy text, version and revision are bound",async()=>{
 const state=await loadLegalAcceptance(mock(valid),draft,1);
 assert.equal(state.policyText,policy_text);assert.equal(state.sha256,sha256);assert.equal(state.revision,1);
 let sent;const accepted=await recordLegalAcceptance({rpc:async(name,args)=>{sent={name,args};return {data:"2026-12-09T00:00:00Z"}}},state,true);
 assert.equal(accepted,"2026-12-09T00:00:00Z");assert.deepEqual(sent,{name:"record_my_site_legal_acceptance",args:{p_draft_id:draft,p_revision:1,p_version:"fixture-v1",p_sha256:sha256,p_accepted:true}});
});
test("changed text, missing release metadata and RPC failure fail closed",async()=>{
 await assert.rejects(()=>loadLegalAcceptance(mock({...valid,policy_text:"Different"}),draft,1),/could not be verified/);
 await assert.rejects(()=>loadLegalAcceptance(mock({enabled:true}),draft,1),/unavailable/);
 await assert.rejects(()=>loadLegalAcceptance(mock(null,new Error("network")),draft,1),/network/);
});
test("no implicit consent or simulated success",async()=>{
 const state=await loadLegalAcceptance(mock(valid),draft,1);
 await assert.rejects(()=>recordLegalAcceptance(mock(null),state,false),/Explicit/);
 await assert.rejects(()=>recordLegalAcceptance(mock(null),state,true),/not confirmed/);
});
