import test from "node:test";
import assert from "node:assert/strict";
import {prepareComplaintDraft} from "../../src/site-studio/legal/complaint-draft.js";
const base={category:"copyright",websiteUrl:"https://example.test/site/shop?private=secret#section",name:"Example Reporter",email:"example@example.test",details:"The website displays my protected work.",work:"Example photograph",authority:"I am the creator.",confirmed:true};
test("copyright draft strips query and fragment and includes required statements",()=>{
 const r=prepareComplaintDraft(base);assert.equal(r.affectedUrl,"https://example.test/site/shop");assert.ok(r.draft.includes("Electronic signature: Example Reporter"));assert.ok(r.draft.includes("good faith"));assert.ok(!r.draft.includes("private=secret"));
});
test("invalid or missing copyright information cannot create a draft",()=>{
 for(const input of [{work:""},{authority:""},{confirmed:false},{email:"bad"},{details:"short"},{name:"Test\nInjected"},{category:"unknown"}])assert.ok(prepareComplaintDraft({...base,...input}).error);
});
test("unsafe URLs and non-site paths rejected",()=>{
 for(const websiteUrl of ["http://example.test/site/shop","https://name:password@example.test/site/shop","https://example.test/login","javascript:alert(1)"])assert.ok(prepareComplaintDraft({...base,websiteUrl}).error);
});
test("abuse reports do not require copyright ownership evidence",()=>{
 const r=prepareComplaintDraft({...base,category:"phishing",work:"",authority:""});assert.ok(r.draft.includes("Phishing or impersonation"));assert.ok(!r.draft.includes("Protected work:"));
});
