import assert from "node:assert/strict";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178";
const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
  const page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",()=>errors.push("pageerror"));
  await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
  const button=name=>page.getByRole("button",{name,exact:true});
  const check=async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"horizontal overflow");assert.deepEqual(errors,[]);assert.deepEqual(external,[]);};
  try{
   await page.goto(base+"/tests/finance-v2-browser/refund.html");
   await button("Refund options & status").click();
   await page.getByLabel("Reason details",{exact:true}).fill("Synthetic publishing issue");
   assert.equal(await button("Request refund").isDisabled(),true);
   await page.getByLabel("Mobile number",{exact:true}).fill("+91 98765 43210");
   await button("Request refund").click();
   await page.getByText("An existing refund request is being reviewed. No duplicate request is needed.",{exact:true}).waitFor();
   assert.equal(await button("Request refund").count(),0);
   await check();
   await button("Owner fixture").click();
   await page.getByText("Mobile: +919876543210",{exact:true}).waitFor();
   await button("Approve refund").click();
   await page.getByLabel("Refund amount (₹)",{exact:true}).fill("100");
   await page.getByLabel("Decision explanation").fill("Verified synthetic decision");
   assert.equal(await button("Approve refund").isDisabled(),true);
   await page.getByLabel("I reviewed the evidence and the amount.").check();
   await button("Approve refund").click();
   await button("Finalize adjustments").waitFor();
   assert.equal(await page.evaluate(()=>window.refundFixture.submissions),1);
   assert.equal(await page.evaluate(()=>window.refundFixture.recoveries),1);
   assert.equal(await button("Submit approved test refund").count(),0);
   await check();
   await button("Finalize adjustments").click();
   await page.getByLabel(/Retained validity end/).fill("2026-12-21T00:00:00Z");
   await page.getByLabel("Verified retained sales tax (₹)").fill("1");
   await page.getByLabel("Verified retained gateway cost (₹)").fill("2");
   await page.getByLabel("Cost evidence reference").fill("fixture-cost");
   await page.getByLabel("Reconciliation explanation").fill("Synthetic verified refund reconciliation");
   assert.equal(await button("Confirm action").isDisabled(),true);
   await page.getByLabel("I confirm the exact Test Mode action and reviewed evidence.").check();
   await button("Confirm action").click();
   await page.getByText("Processed",{exact:true}).waitFor();
   await check();
   await button("Customer fixture").click();
   await button("Refund options & status").click();
   await page.getByText("Processed",{exact:true}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.refundFixture),{requests:1,decisions:1,submissions:1,recoveries:1,finalizations:1});
   await check();
   await button("Request refund").waitFor();
   for(const [scenario,message] of [["full","This payment has already been fully refunded. No further refundable balance remains."],["review","Refund balance requires verification. Contact support about this payment before submitting another request."]]){
    await page.goto(base+"/tests/finance-v2-browser/refund.html?"+scenario);
    await button("Refund options & status").click();
    await page.getByText(message,{exact:true}).waitFor();
    assert.equal(await button("Request refund").count(),0);
    if(scenario==="full")await page.getByText("Processed",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.refundFixture.requests),0);
    await check();
   }
   await page.goto(base+"/tests/finance-v2-browser/refund.html?late");
   await button("Refund options & status").click();
   await page.getByLabel("Reason details",{exact:true}).fill("Synthetic late refund");
   await page.getByLabel("Mobile number",{exact:true}).fill("+91 98765 43210");
   await button("Request refund").click();
   await page.getByText("An existing refund request is being reviewed. No duplicate request is needed.",{exact:true}).waitFor();
   await button("Owner fixture").click();
   await button("Approve exception").click();
   assert.equal(await page.getByLabel("Refund amount (₹)",{exact:true}).inputValue(),"300.00");
   await page.getByLabel("Decision explanation").fill("Owner approved late exception");
   await page.getByLabel("I reviewed the evidence and the amount.").check();
   await button("Approve refund").click();
   await page.getByText("Processed",{exact:true}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.refundFixture),{requests:1,decisions:1,submissions:1,recoveries:1,finalizations:1});
   assert.equal(await button("Finalize adjustments").count(),0);
   await button("Customer fixture").click();
   await button("Refund options & status").click();
   await page.getByText("Processed",{exact:true}).waitFor();
   assert.equal(await button("Request refund").count(),0);
   await check();
   console.log("PASS",width,"partial refund, late full affiliate refund, full refund tracking and inconsistent balance protection");
  }finally{await context.close();}
 }
}finally{await browser.close();}
