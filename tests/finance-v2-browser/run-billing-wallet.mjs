import assert from "node:assert/strict";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
  try{
   await page.goto(base+"/tests/finance-v2-browser/billing.html?wallet=1");
   const picker=page.getByRole("group",{name:"Choose your website"}),active=page.locator(".bmw-billing-site-card"),transactions=page.getByRole("region",{name:"Finance V2 payment history"}),shown=page.locator(".fv2-billing-transaction:visible"),cards=page.locator(".fv2-billing-transaction");
   const waitCount=n=>page.waitForFunction(n=>[...document.querySelectorAll(".fv2-billing-transaction")].filter(e=>e.getClientRects().length>0).length===n,n);
   const alert=page.getByRole("region",{name:"Payments needing attention"});
   await alert.getByText("1 payment needs attention",{exact:true}).waitFor();
   await waitCount(3);
   assert.equal(await active.count(),1);assert.equal(await picker.getByRole("button").count(),3);
   assert.equal(await picker.locator("[data-preview-id]").count(),3);
   assert.equal(await picker.locator(".bmw-billing-preview[inert]").count(),3);
   assert.equal(await picker.locator(".studio-smart-showcase-controls").first().evaluate(el=>getComputedStyle(el).opacity),"0");
   await active.getByText("beauty-studio",{exact:true}).waitFor();
   const paid=cards.filter({hasText:"Newer verified plan"});
   await paid.getByRole("button",{name:"Refund options & status"}).click();
   await paid.getByLabel("Reason details").fill("Do not lose my draft");
   await picker.getByRole("button",{name:/fashion-store/}).click();
   await active.getByText("fashion-store",{exact:true}).waitFor();await waitCount(3);
   assert.equal(await shown.filter({hasText:"beauty-studio"}).count(),0);
   await active.getByRole("button",{name:"Manage publishing"}).click();
   assert.equal(await page.evaluate(()=>window.billingFixture.lastProject),"00000000-0000-4000-8000-000000000102");
   await transactions.getByRole("button",{name:"Refunds",exact:true}).click();await waitCount(1);
   assert.equal(await alert.count(),1);
   await picker.getByRole("button",{name:/Website ID:/}).click();await waitCount(0);
   await transactions.getByText("No refund payments for this website",{exact:true}).waitFor();
   await alert.getByRole("button",{name:"Check payments"}).click();await waitCount(6);
   assert.equal(await paid.getByLabel("Reason details").inputValue(),"Do not lose my draft");
   assert.equal(await page.evaluate(()=>window.billingFixture.history),1);
   assert.equal(await page.evaluate(()=>window.billingFixture.access),3);
   assert.equal(await page.evaluate(()=>window.billingFixture.unexpected),0);
   await picker.getByRole("button",{name:/beauty-studio/}).click();await waitCount(3);
   assert.equal(await paid.getByLabel("Reason details").inputValue(),"Do not lose my draft");
   await transactions.getByRole("button",{name:"All websites",exact:true}).click();await waitCount(6);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"wallet horizontal overflow");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS",width,"duplicate website names, exact scope, multiple purchases, global warning, draft and no overflow");
  }finally{await context.close();}
 }
}finally{await browser.close();}
