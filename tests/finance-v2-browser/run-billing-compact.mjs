import assert from "node:assert/strict";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
  try{
   await page.goto(base+"/tests/finance-v2-browser/billing.html?billingView=1");
   const tabs=page.getByRole("group",{name:"Transaction view"}),cards=page.locator(".fv2-billing-transaction"),shown=page.locator(".fv2-billing-transaction:visible");
   await page.getByText("Newer verified plan",{exact:true}).waitFor();
   assert.equal(await shown.count(),6);
   const paid=cards.filter({hasText:"Newer verified plan"});
   await paid.locator("summary",{hasText:"Payment details"}).click();
   await paid.getByText("Original start",{exact:true}).waitFor();
   await paid.getByRole("button",{name:"Refund options & status"}).click();
   await paid.getByLabel("Reason details").fill("Keep this refund draft");
   await page.locator("summary",{hasText:"Filter and sort"}).click();
   await page.getByRole("button",{name:"Checkout history 2",exact:true}).click();
   assert.equal(await shown.count(),2);assert.equal(await cards.count(),6);
   await tabs.getByRole("button",{name:"Refunds",exact:true}).click();
   assert.equal(await shown.count(),4);
   assert.equal(await paid.getByLabel("Reason details").inputValue(),"Keep this refund draft");
   await paid.getByRole("button",{name:"Receipts & documents"}).click();
   await paid.getByRole("button",{name:"Copy receipt reference"}).waitFor();
   assert.equal(await page.evaluate(()=>window.billingFixture.documents),1);
   await page.getByRole("button",{name:"View all payments",exact:true}).click();
   assert.equal(await shown.count(),6);
   assert.equal(await paid.getByLabel("Reason details").inputValue(),"Keep this refund draft");
   await page.getByRole("button",{name:"Open website & payment status",exact:true}).click();
   assert.equal(await page.evaluate(()=>window.billingFixture.manage),1);
   assert.equal(await page.evaluate(()=>window.billingFixture.unexpected),0);
   assert.equal(await page.evaluate(()=>window.billingFixture.history),1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"compact billing horizontal overflow");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS",width,"compact tabs, retained refund draft, receipt, recovery and no overflow");
  }finally{await context.close();}
 }
}finally{await browser.close();}
