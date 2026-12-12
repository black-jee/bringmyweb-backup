// Actual owner shell, review moderation and template requests; mocked SDK only.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
await mkdir("artifacts/combined-owner-nested",{recursive:true});
try{for(const [w,h] of [[390,844],[1440,900],[320,700],[844,390],[360,800],[412,915],[768,1024],[1024,600],[1280,800],[1920,1080]]){
 const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:"block",reducedMotion:"reduce"}),blocked=[],errors=[];
 await ctx.route("**/*",route=>{const q=route.request();if(new URL(q.url()).origin===base&&["GET","HEAD","OPTIONS"].includes(q.method()))return route.continue();blocked.push(q.method());return route.abort();});
 try{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));const nav=p.locator(".bhavishya-nav");
 const go=role=>p.goto(base+"/tests/combined-browser/owner-nested.html"+(role?"?role="+role:""));
 const snap=async n=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"overflow "+n);await p.screenshot({path:"artifacts/combined-owner-nested/"+n+"-"+w+"x"+h+".png",fullPage:true,animations:"disabled"});};
 await go("customer");await p.getByRole("heading",{name:"Private access only"}).waitFor();assert.equal(await p.evaluate(()=>window.ownerSupportFixture.reviewMutations.length+window.ownerSupportFixture.consultationMutations.length),0);
 await go();await nav.getByRole("button",{name:"Reviews",exact:true}).click();
 const first=p.locator(".bhavishya-review-card").filter({hasText:"Synthetic reviewer 1"}),second=p.locator(".bhavishya-review-card").filter({hasText:"Synthetic reviewer 2"});
 await first.getByRole("button",{name:"Approve & publish"}).click();await p.getByRole("alert").filter({hasText:"The review could not be moderated"}).waitFor();await first.getByRole("button",{name:"Approve & publish"}).click();await first.waitFor({state:"detached"});
 await second.getByRole("button",{name:"Reject",exact:true}).click();await second.waitFor({state:"detached"});
 await p.getByLabel("Review status").selectOption("approved");await first.waitFor();assert.equal(await first.getByRole("button",{name:"Approve & publish"}).count(),0);await snap("approved-review");
 await p.getByLabel("Review status").selectOption("rejected");await second.waitFor();assert.equal(await second.getByRole("button",{name:"Reject",exact:true}).count(),0);await snap("rejected-review");
 await nav.getByRole("button",{name:"Template requests",exact:true}).click();const card=p.locator(".bhavishya-template-request-card").filter({hasText:"Synthetic consultation"});await card.waitFor();
 await card.getByLabel("Update status for Synthetic consultation").selectOption("contacted");await p.getByRole("alert").filter({hasText:"The request status could not be updated"}).waitFor();
 await card.getByLabel("Update status for Synthetic consultation").selectOption("contacted");await card.waitFor({state:"detached"});
 await p.getByRole("button",{name:"All",exact:true}).click();await card.waitFor();
 await card.getByLabel("Confirmed call time for Synthetic consultation").fill("2099-01-02T10:30");await card.getByLabel("Call duration").selectOption("15");await card.getByRole("button",{name:"Confirm call time"}).click();await card.getByRole("button",{name:"Update confirmed time"}).waitFor();await snap("confirmed-consultation");
 const stats=await p.evaluate(()=>({reviews:window.ownerSupportFixture.reviewMutations,consultations:window.ownerSupportFixture.consultationMutations,unexpected:window.ownerSupportFixture.unexpected}));
 assert.deepEqual(stats.reviews,[{id:"review-1",status:"approved"},{id:"review-1",status:"approved"},{id:"review-2",status:"rejected"}]);
 assert.equal(stats.consultations.length,3);assert.ok(stats.consultations.every(c=>c.id==="consultation-1"));assert.deepEqual(stats.consultations.slice(0,2).map(c=>c.patch),[{status:"contacted"},{status:"contacted"}]);assert.equal(stats.consultations[2].patch.status,"scheduled");assert.equal(stats.consultations[2].patch.consultation_duration_minutes,15);
 assert.deepEqual(stats.unexpected,[]);assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);console.log("PASS",w,h,"owner-only review approve/reject/recovery and consultation progress/schedule");
 }finally{await ctx.close();}
}}finally{await browser.close();}
