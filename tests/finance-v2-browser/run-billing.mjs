import assert from "node:assert/strict";import {chromium} from "playwright";
const base="http://127.0.0.1:4178";const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});const page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
  try{
   await page.goto(base+"/tests/finance-v2-browser/billing.html");
   const filter=page.getByRole("group",{name:"Filter payment records"});await filter.getByRole("button",{name:"All payments 6",exact:true}).waitFor();
   const card=page.locator(".fv2-billing-transaction"),group=name=>page.getByRole("region",{name,exact:true});
   assert.equal(await card.count(),6);assert.deepEqual(await page.locator(".fv2-billing-group-heading h3").allTextContents(),["Needs attention 1","Verified payments 2","Refunds 1","Checkout history 2"]);
   assert.deepEqual(await group("Verified payments").locator(".fv2-billing-identity b").allTextContents(),["Newer verified plan","Older verified plan"]);
   await filter.getByRole("button",{name:"Verified payments 2",exact:true}).click();assert.equal(await card.count(),2);
   await page.getByLabel("Sort by date",{exact:true}).selectOption("oldest");assert.deepEqual(await group("Verified payments").locator(".fv2-billing-identity b").allTextContents(),["Older verified plan","Newer verified plan"]);
   await page.getByLabel("Website",{exact:true}).selectOption({label:"SkillBridge demo"});await page.getByText("No matching payments",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Show all payments",exact:true}).click();assert.equal(await card.count(),6);
   await filter.getByRole("button",{name:"Refunds 1",exact:true}).click();assert.equal(await card.count(),1);await page.getByText("Verified refunded amount",{exact:true}).waitFor();await page.getByText("No paid validity remains from this payment",{exact:true}).waitFor();
   await filter.getByRole("button",{name:"Checkout history 2",exact:true}).click();assert.equal(await card.count(),2);assert.equal(await page.getByText("Order amount · payment not confirmed",{exact:true}).count(),2);
   await filter.getByRole("button",{name:"Needs attention 1",exact:true}).click();await page.getByRole("button",{name:"Open website & payment status",exact:true}).click();
   assert.equal(await page.evaluate(()=>window.billingFixture.manage),1);assert.equal(await page.evaluate(()=>window.billingFixture.unexpected),0);
   await filter.getByRole("button",{name:"All payments 6",exact:true}).click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"billing horizontal overflow");assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS",width,"billing group order, verified/refund separation, website filter, sort, recovery and no overflow");
  }finally{await context.close();}
 }
}finally{await browser.close();}
