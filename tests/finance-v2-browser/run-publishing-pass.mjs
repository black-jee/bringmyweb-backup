import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
await mkdir("test-results/publishing-pass",{recursive:true});
try{
 for(const [width,height] of [[320,800],[360,800],[390,844],[412,915],[844,390],[1024,768],[1280,800],[1440,900],[1920,1080]]){
  const context=await browser.newContext({viewport:{width,height},serviceWorkers:"block"}),page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
  try{
   await page.goto(base+"/tests/finance-v2-browser/billing.html?passes=1");
   const section=page.getByRole("region",{name:"Website publishing access"}),cards=section.locator(".bmw-pass-ticket"),centre=page.getByRole("region",{name:"Payment centre"}),history=page.locator("#billing-payment-activity"),shown=history.locator(".fv2-billing-transaction:visible");
   await section.getByText("3 confirmed active",{exact:true}).waitFor();
   assert.equal(await cards.count(),4);assert.equal(await cards.filter({visible:true}).count(),3);
   assert.equal(await cards.filter({hasText:"Website ID:"}).count(),0);
   const paid=cards.filter({hasText:"beauty-studio"}),trial=cards.filter({hasText:"fashion-store"}),missing=cards.filter({hasText:"missing-start"});
   assert.equal(await paid.getByRole("progressbar").getAttribute("aria-valuenow"),"80");
   assert.equal(await trial.getByRole("progressbar").getAttribute("aria-valuenow"),"25");
   assert.equal(await missing.getByRole("progressbar").count(),0);
   assert.match(await paid.locator(".bmw-pass-expiry").innerText(),/[A-Za-z]+ 20\d{2}/);
   assert.match(await paid.locator(".bmw-pass-expiry").innerText(),/IST/);
   assert.equal(await history.isVisible(),false);
   await page.getByRole("region",{name:"Payments needing attention"}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"overview horizontal overflow");
   const actions=[page.getByRole("region",{name:"Payments needing attention"}).getByRole("button",{name:"Check payments"}),section.getByRole("button",{name:"Refresh access"})];
   for(const action of actions){const style=await action.evaluate(el=>{const cs=getComputedStyle(el);return {height:el.getBoundingClientRect().height,radius:parseFloat(cs.borderTopLeftRadius),color:cs.color};});assert.ok(style.height>=44,"touch target shorter than 44px");assert.ok(style.radius>=10,"unstyled browser button");assert.notEqual(style.color,"rgb(0, 0, 0)","native default action colour");}
   assert.equal(await paid.locator(".bmw-pass-preview").evaluate(el=>Math.round(el.getBoundingClientRect().width)),76);
   assert.equal(await paid.locator("summary").evaluate(el=>getComputedStyle(el).listStyleType),"none");
   await page.screenshot({path:"test-results/publishing-pass/"+width+"x"+height+".png",fullPage:true,animations:"disabled"});
   await trial.locator("summary").click();
   assert.ok((await trial.getByRole("button",{name:"Extend publishing"}).boundingBox()).height>=44);
   await trial.getByRole("button",{name:"Extend publishing"}).click();
   assert.equal(await page.evaluate(()=>window.billingFixture.lastProject),"00000000-0000-4000-8000-000000000102");
   await paid.locator("summary").click();
   await paid.getByRole("button",{name:"View website payments"}).click();
   await history.getByText("Newer verified plan",{exact:true}).waitFor();assert.equal(await shown.count(),3);
   assert.equal(await page.locator('#billing-overview-panel').isVisible(),false);assert.equal(await page.locator('.bmw-payment-centre').isVisible(),false);
   const capture=async(name)=>{if(width===390||width===1440)await page.screenshot({path:"test-results/publishing-pass/"+name+"-"+width+".png",fullPage:true,animations:"disabled"});};
   await capture("payment-history");
   const order=history.locator(".fv2-billing-transaction").filter({hasText:"Newer verified plan"});
   await order.getByText("Payment details",{exact:true}).click();await capture("transaction-details");
   await order.getByRole("button",{name:"Receipts & documents"}).click();await order.getByText("Payment evidence",{exact:true}).waitFor();await capture("receipt");
   await order.getByRole("button",{name:"Hide payment documents"}).click();
   await order.getByRole("button",{name:"Refund options & status"}).click();await order.getByLabel("Reason details").fill("Retain this draft");await capture("refund-form");
   const older=history.locator(".fv2-billing-transaction").filter({hasText:"Older verified plan"});await older.getByRole("button",{name:"Refund options & status"}).click();await older.getByText("Request recorded",{exact:true}).waitFor();await older.getByText("Under review",{exact:true}).waitFor();await capture("refund-status");
   await history.getByRole("button",{name:"Back to payment centre"}).click();assert.equal(await history.isVisible(),false);
   await centre.getByRole("button",{name:/Refunds/}).click();await history.getByRole("button",{name:"Refunds",exact:true}).waitFor();
   await page.waitForFunction(()=>document.querySelectorAll(".fv2-billing-transaction:not([hidden])").length===6);
   assert.equal(await order.getByLabel("Reason details").inputValue(),"Retain this draft");
   await history.getByText("Deleted website payment",{exact:true}).waitFor();
   await capture("refunds");
   await page.getByRole("region",{name:"Payments needing attention"}).getByRole("button",{name:"Check payments"}).click();await page.waitForFunction(()=>document.querySelectorAll(".fv2-billing-transaction:not([hidden])").length===8);
   await history.getByText("Unpublished pending order",{exact:true}).waitFor();
   await history.getByRole("button",{name:"Back to payment centre"}).click();
   await page.getByRole("button",{name:"Open refund notification fixture"}).click();
   await history.getByRole("button",{name:"Refunds",exact:true}).waitFor();
   await page.waitForFunction(()=>document.querySelector(".bmw-billing-tabs button[aria-pressed=true]")?.textContent==="Refunds");
   assert.equal(await shown.count(),6);
   assert.equal(await order.getByLabel("Reason details").inputValue(),"Retain this draft");
   await page.getByRole("region",{name:"Payments needing attention"}).getByRole("button",{name:"Check payments"}).click();
   await page.waitForFunction(()=>document.querySelectorAll(".fv2-billing-transaction:not([hidden])").length===8);
   assert.equal(await page.locator(".bmw-pass-ticket").filter({hasText:"Website ID:"}).count(),0);
   await capture("payment-recovery");
   await history.getByRole("button",{name:"Back to payment centre"}).click();
   await centre.getByRole("button",{name:/Billing information/}).click();
   const profile=page.locator("#billing-profile-panel");await profile.getByRole("button",{name:"Edit details"}).click();await profile.getByLabel("Billing name").fill("Unsaved billing name");await capture("billing-information");
   await profile.getByRole("button",{name:"Back to payment centre"}).click();await centre.getByRole("button",{name:/Billing information/}).click();assert.equal(await profile.getByLabel("Billing name").inputValue(),"Unsaved billing name");
   await profile.getByRole("button",{name:"Back to payment centre"}).click();await centre.getByRole("button",{name:/Payment support/}).click();const support=page.locator("#billing-support-panel");await support.getByRole("button",{name:/Payment not confirmed/}).waitFor();await capture("payment-support");await support.getByRole("button",{name:/Refund or refund status/}).click();await history.getByRole("button",{name:"Refunds",exact:true}).waitFor();
   await history.getByRole("button",{name:"Back to payment centre"}).click();
   await page.locator("#billing-overview-panel").getByRole("button",{name:"Earlier payment records",exact:true}).click();const legacy=page.locator("#billing-legacy-panel");await legacy.getByRole("button",{name:"Check same payment order"}).waitFor();await capture("earlier-records");assert.equal(await page.locator('#billing-overview-panel').isVisible(),false);await legacy.getByRole("button",{name:"Back to payment centre"}).click();assert.equal(await section.isVisible(),true);
   assert.equal(await page.evaluate(()=>window.billingFixture.history),1);
   assert.equal(await page.evaluate(()=>window.billingFixture.unexpected),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"transactions horizontal overflow");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS",width,height,"publishing pass visibility, verified timeline, duplicate identities, payment centre, global recovery, draft preservation, workspace shell");
  }finally{await context.close();}
 }
}finally{await browser.close();}
