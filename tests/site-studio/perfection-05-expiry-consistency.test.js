import test from "node:test";
import assert from "node:assert/strict";
import {normalizeEntitlement,activeEntitlement} from "../../src/site-studio/entitlement-ui.js";
import {publishingAccessLabel} from "../../src/site-studio/finance-v2/publishing-access-label.js";
import {billingWebsitePresentation} from "../../src/site-studio/finance-v2/billing-website-presentation.js";
import {publishingPass} from "../../src/site-studio/finance-v2/publishing-pass-model.js";
const now=Date.parse("2026-12-12T00:00:00Z");
for(const type of ["paid","trial","complimentary","grace"]){
 test(`future-dated expired ${type} never suggests renewal or claims the end date`,()=>{
  const entry=normalizeEntitlement({entitlement_status:"expired",entitlement_type:type,expires_at:new Date(now+86400000).toISOString()});
  const label=publishingAccessLabel(entry,now),view=billingWebsitePresentation(entry,now),pass=publishingPass({status:"published"},entry,null,null,now);
  assert.equal(activeEntitlement(entry,now),false);
  assert.equal(label.title,"Publishing validity needs confirmation");assert.equal(label.action,"Check access");
  assert.equal(view.tone,"neutral");assert.equal(view.action,"Check access");assert.equal(view.expiry,null);assert.equal(view.timeLeft,null);
  assert.equal(pass.active,false);assert.equal(pass.renew,false);assert.equal(pass.expiry,null);assert.equal(pass.title,label.title);
 });
}
test("confirmed expiry at the exact boundary still offers renewal review",()=>{
 for(const status of ["active","expired"]){const entry=normalizeEntitlement({entitlement_status:status,entitlement_type:"paid",expires_at:new Date(now).toISOString()});const view=billingWebsitePresentation(entry,now);assert.equal(view.tone,"ended");assert.equal(view.expiry,entry.expiresAt);assert.equal(view.action,"Review renewal");}
});
