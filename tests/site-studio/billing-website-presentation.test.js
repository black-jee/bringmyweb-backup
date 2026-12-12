import test from "node:test";
import assert from "node:assert/strict";
import {billingWebsitePresentation as view} from "../../src/site-studio/finance-v2/billing-website-presentation.js";
const now=Date.parse("2026-12-12T00:00:00Z"),day=86400000;
const row=(status,type,delta,error=false)=>({status,type,expiresAt:delta===null?null:new Date(now+delta).toISOString(),error});
test("active paid validity uses verified expiry without claiming public availability",()=>{
 const v=view(row("active","paid",88*day),now);
 assert.equal(v.timeLeft,"88 days left");assert.equal(v.tone,"active");
 assert.equal(v.action,"Manage publishing");assert.equal(v.expiryLabel,"Valid until");
 assert.doesNotMatch(v.title,/online|published/i);
});
test("expiring paid access offers a review, never a payment action",()=>{
 const v=view(row("active","paid",3*day),now);
 assert.equal(v.tone,"soon");assert.equal(v.action,"Review renewal");
 assert.equal(view(row("active","paid",day/2),now).timeLeft,"12 hours left");
 assert.equal(view(row("active","paid",60000),now).timeLeft,"1 minute left");
 assert.equal(view(row("active","paid",1),now).timeLeft,"Less than a minute left");
});
test("expiry boundary and expired status cannot display active time",()=>{
 for(const r of [row("active","paid",0),row("expired","paid",-day)]){
  const v=view(r,now);assert.equal(v.tone,"ended");assert.equal(v.timeLeft,null);assert.equal(v.expiryLabel,"Access ended");
 }
});
test("trial, complimentary and grace are not treated as paid plans",()=>{
 for(const type of ["trial","complimentary","grace"]){
  const v=view(row("active",type,day),now);assert.equal(v.action,"Manage publishing");assert.doesNotMatch(v.title,/paid access/i);
 }
});
test("loading, unavailable and invalid expiry cannot imply active or free access",()=>{
 for(const r of [undefined,row("active","paid",day,true),row("unavailable",null,null),row("active","paid",null)]){
  const v=view(r,now);assert.equal(v.timeLeft,null);assert.equal(v.expiry,null);assert.equal(v.tone,"neutral");
 }
 assert.equal(view(row("eligible","trial",null),now).action,"View publishing options");
});
