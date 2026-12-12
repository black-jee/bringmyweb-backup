import test from "node:test";
import assert from "node:assert/strict";
import {normalizeEntitlement} from "../../src/site-studio/entitlement-ui.js";
import {verifiedPassInterval,publishingPass,passDate} from "../../src/site-studio/finance-v2/publishing-pass-model.js";
const now=Date.parse("2026-12-12T00:00:00Z"),site={id:"a",status:"draft"},raw={entitlement_status:"active",entitlement_type:"paid",starts_at:"2026-12-01T00:00:00Z",expires_at:"2026-12-21T00:00:00Z"};
test("unused drafts and eligible but unactivated trials are not passes",()=>{
 assert.equal(publishingPass(site,normalizeEntitlement({entitlement_status:"eligible",entitlement_type:"trial"}),null,null,now),null);
 assert.equal(publishingPass(site,normalizeEntitlement(null,true),null,null,now),null);
});
test("activated trial, paid and expired access remain visible regardless of current publication",()=>{
 for(const type of ["paid","trial","complimentary","grace"]){const row={...raw,entitlement_type:type},e=normalizeEntitlement(row);assert.ok(publishingPass(site,e,verifiedPassInterval(row,e),null,now).active);}
 const e=normalizeEntitlement({...raw,entitlement_status:"expired",expires_at:"2026-12-11T00:00:00Z"});assert.equal(publishingPass(site,e,null,null,now).tone,"ended");
});
test("progress is based on the verified current interval; missing, mismatched or future start never fabricated",()=>{
 const e=normalizeEntitlement(raw),interval=verifiedPassInterval(raw,e);
 assert.equal(publishingPass(site,e,interval,null,now).percent,45);
 assert.equal(publishingPass(site,e,null,null,now).percent,null);
 assert.equal(publishingPass(site,e,{...interval,expiresAt:"2027-01-01T00:00:00Z"},null,now).percent,null);
 assert.equal(publishingPass(site,e,{...interval,startsAt:"2026-12-15T00:00:00Z"},null,now).percent,null);
 assert.equal(verifiedPassInterval({...raw,starts_at:null},e),null);
});
test("historical publication never grants active access; slug alone is insufficient",()=>{
 const e=normalizeEntitlement(null,true);
 assert.equal(publishingPass({...site,slug:"sample"},e,null,null,now),null);
 assert.equal(publishingPass({...site,status:"published"},e,null,null,now).active,false);
 assert.equal(publishingPass(site,e,null,{first_published_at:raw.starts_at},now).percent,null);
});
test("expiry date uses month name and explicit IST",()=>{
 const x=passDate("2026-12-12T20:40:00Z");assert.equal(x.day,"13 December 2026");assert.match(x.time,/2:10 AM IST/);
});

test("an expired status with a future expiry cannot produce a fabricated zero bar",()=>{const row={...raw,entitlement_status:"expired"},entry=normalizeEntitlement(row);assert.equal(publishingPass(site,entry,verifiedPassInterval(row,entry),null,now).percent,null);});

test("contradictory expired validity retains history but never labels a future date as ended or offers renewal",()=>{const row={...raw,entitlement_status:"expired"},entry=normalizeEntitlement(row),pass=publishingPass(site,entry,verifiedPassInterval(row,entry),null,now);assert.equal(pass.tone,"unknown");assert.equal(pass.active,false);assert.equal(pass.expiry,null);assert.equal(pass.renew,false);assert.equal(pass.percent,null);assert.match(pass.title,/confirmation/);});
