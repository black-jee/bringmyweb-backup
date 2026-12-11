import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {showSiteResponseInbox} from "../../src/site-studio/refresh/site-enquiry-access.js";
test("SkillBridge response inbox remains visible; BioStudio stays WhatsApp-first",()=>{
 assert.equal(showSiteResponseInbox({package_id:"tpl_skillbridge_education_v1",hasEnquiries:false},null),true);
 assert.equal(showSiteResponseInbox({package_id:"tpl_skillbridge_education_v1",hasEnquiries:false},0),true);
 assert.equal(showSiteResponseInbox({package_id:"tpl_biostudio_v1",hasEnquiries:true},5),false);
 assert.equal(showSiteResponseInbox(null,5),false);
 assert.equal(showSiteResponseInbox({package_id:"tpl_other",hasEnquiries:false},2),true);
});
test("inbox refresh uses exact counts, not loaded page length",()=>{
 const ws=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
 assert.match(ws,/showEnquiries=\{showSiteResponseInbox/);
 assert.match(ws,/count:legacyTotal/);assert.match(ws,/count:structuredTotal/);
 assert.match(ws,/Refresh responses/);
});
