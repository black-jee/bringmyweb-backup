import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {ensureLegalAcceptance,legalDraftScope} from "../../src/site-studio/legal/publishing-policy-review.js";
const draft={draftId:"draft-1",projectId:"project-1",revision:1};
const policy_text="Synthetic review fixture";
const enabled={enabled:true,accepted:false,version:"fixture-v1",policy_text,sha256:createHash("sha256").update(policy_text).digest("hex")};
const client=data=>({rpc:async()=>({data})});
test("disabled or already accepted policy does not interrupt publishing",async()=>{
 for(const state of [{enabled:false},{...enabled,accepted:true}])assert.equal(await ensureLegalAcceptance({client:client(state),draft,isCurrent:()=>true,requestReview:()=>{throw Error("unexpected modal")}}),true);
});
test("declining and changing draft scope stop publishing",async()=>{
 let current=true;
 assert.equal(await ensureLegalAcceptance({client:client(enabled),draft,isCurrent:()=>current,requestReview:()=>false}),false);
 assert.equal(await ensureLegalAcceptance({client:client(enabled),draft,isCurrent:()=>current,requestReview:()=>{current=false;return true;}}),false);
 assert.notEqual(legalDraftScope("owner",draft),legalDraftScope("owner",{...draft,revision:2}));
 assert.notEqual(legalDraftScope("owner",draft),legalDraftScope("other",draft));
});
test("policy acceptance requires verified current scope",async()=>{
 let calls=0;
 assert.equal(await ensureLegalAcceptance({client:client(enabled),draft,isCurrent:()=>true,requestReview:s=>{calls++;assert.equal(s.sha256,enabled.sha256);return true;}}),true);
 assert.equal(calls,1);
 await assert.rejects(()=>ensureLegalAcceptance({client:client({...enabled,policy_text:"tampered"}),draft,isCurrent:()=>true,requestReview:()=>true}),/could not be verified/);
});
test("only Preview uses review; known order recovery is not wrapped",()=>{
 const source=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
 assert.match(source,/LEGAL_ACCEPTANCE_PREVIEW = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview"/);
 assert.match(source,/blockedPlanOrder\.order_status === "pending"\) && !await reviewPublishingPolicies/);
 assert.match(source,/const alreadyCompleted = await reconcileUpgradePayment\(savedPending\.orderRecordId\);[\s\S]*?if \(!await reviewPublishingPolicies\(activeDraft\)\) return;/);
 assert.doesNotMatch(source.slice(source.indexOf("const retryProductionPublication ="),source.indexOf("const retryProductionPublication =")+2000),/reviewPublishingPolicies/);
});
