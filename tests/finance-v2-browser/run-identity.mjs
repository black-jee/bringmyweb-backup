import assert from "node:assert/strict";import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),external=[];
  await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
  try{
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
   const go=async query=>page.goto(base+"/tests/finance-v2-browser/identity.html?"+query);
   const stats=()=>page.evaluate(()=>window.identityFixture);
   const pay=()=>page.getByRole("button",{name:/^Pay.*Publish$/});
   await go("mode=account");
   await page.getByLabel("Full name",{exact:true}).fill("Updated account");
   await page.getByRole("button",{name:"Save name",exact:true}).click();
   await page.getByText("Account name saved.",{exact:true}).waitFor();
   assert.equal((await stats()).reservations.length,0);
   await go("mode=billing&saved=1");
   await page.getByText("Saved Billing",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Edit details",exact:true}).click();
   await page.getByLabel("Billing name",{exact:true}).fill("Updated billing");
   await page.getByLabel("State / Union Territory",{exact:true}).selectOption("27");
   await page.getByRole("button",{name:"Save billing details",exact:true}).click();
   await page.getByText("Updated billing",{exact:true}).waitFor();
   assert.equal((await stats()).saves,1);
   await go("required=1");
   await page.getByLabel("Billing name",{exact:true}).waitFor();
   assert.equal(await pay().isDisabled(),true);
   assert.equal(await page.getByLabel("Billing name",{exact:true}).inputValue(),"Sample Account");
   await page.getByLabel("Billing name",{exact:true}).fill("Purchase billing");
   await page.getByLabel("State / Union Territory",{exact:true}).selectOption("23");
   await page.getByRole("button",{name:"Save & confirm",exact:true}).click();
   await page.getByText("Billing details confirmed",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Edit details",exact:true}).click();
   assert.equal(await pay().isDisabled(),true);
   await page.getByRole("button",{name:"Cancel editing",exact:true}).click();
   await page.getByRole("button",{name:"Confirm billing details",exact:true}).click();
   await pay().click();
   await page.getByText("Payment received. Publishing is pending. Do not pay again.",{exact:true}).waitFor();
   let s=await stats();assert.equal(s.reservations.length,1);assert.equal(s.reservations[0].name,"finance_v2_reserve_order_with_billing_identity");assert.equal(s.reservations[0].args.p_billing_revision,1);assert.equal(s.reservations[0].args.p_policy,"refund-v2-72h-owner-exception");assert.equal(s.provider.length,1);assert.equal(s.unexpected,0);
   await go("required=1&saved=1");
   await page.getByRole("button",{name:"Confirm billing details",exact:true}).waitFor();assert.equal(await pay().isDisabled(),true);
   await page.getByRole("button",{name:"Confirm billing details",exact:true}).click();
   await pay().click();
   await page.getByText("Payment received. Publishing is pending. Do not pay again.",{exact:true}).waitFor();
   s=await stats();assert.equal(s.saves,0);assert.equal(s.reservations[0].args.p_billing_revision,1);
   await go("required=0");
   await pay().click();
   await page.getByText("Payment received. Publishing is pending. Do not pay again.",{exact:true}).waitFor();
   s=await stats();assert.equal(s.reservations[0].name,"finance_v2_reserve_order_with_refund_policy");assert.equal(s.saves,0);
   await go("required=1&existing=1");
   await pay().click();
   await page.getByText("Payment received. Publishing is pending. Do not pay again.",{exact:true}).waitFor();
   s=await stats();assert.equal(s.reservations.length,0);assert.equal(s.saves,0);assert.equal(s.provider.length,1);assert.equal(s.unexpected,0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"horizontal overflow");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS",width,"identity settings, new and saved billing confirmation, policy preservation, inactive gate, historical checkout");
  }finally{await context.close();}
 }
}finally{await browser.close();}
