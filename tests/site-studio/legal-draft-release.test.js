import test from "node:test";
import assert from "node:assert/strict";
import { LEGAL_DRAFTS, LEGAL_DRAFT_VERSION } from "../../src/site-studio/legal/legal-drafts.js";
import { canShowLegalDraft, evaluateLegalReadiness, LEGAL_REQUIRED_CHECKS } from "../../src/site-studio/legal/legal-release.js";
test("legal draft review only opens in permitted preview or development",()=>{
  for(const status of ["preview","development"]) assert.equal(canShowLegalDraft({allowed:true,status},"?legal-preview=1"),true);
  for(const status of ["production","production-workspace-limited","preview-target-mismatch","unsupported-environment"]) assert.equal(canShowLegalDraft({allowed:true,status},"?legal-preview=1"),false);
  assert.equal(canShowLegalDraft({allowed:false,status:"preview"},"?legal-preview=1"),false);
  assert.equal(canShowLegalDraft({allowed:true,status:"preview"},""),false);
});
test("all six draft policies have unique ids and are clearly versioned",()=>{
  assert.equal(LEGAL_DRAFTS.length,6);
  assert.equal(new Set(LEGAL_DRAFTS.map(p=>p.id)).size,6);
  assert.match(LEGAL_DRAFT_VERSION,/draft/);
  for(const p of LEGAL_DRAFTS){assert.ok(p.title);assert.ok(p.paragraphs.length>=4);}
});
test("legal readiness fails closed on every missing or nonboolean check",()=>{
  const all=Object.fromEntries(LEGAL_REQUIRED_CHECKS.map(k=>[k,true]));
  assert.deepEqual(evaluateLegalReadiness(all),{ready:true,missing:[]});
  assert.equal(evaluateLegalReadiness().ready,false);
  for(const k of LEGAL_REQUIRED_CHECKS){
    assert.deepEqual(evaluateLegalReadiness({...all,[k]:false}),{ready:false,missing:[k]});
    assert.equal(evaluateLegalReadiness({...all,[k]:"true"}).ready,false);
  }
});
