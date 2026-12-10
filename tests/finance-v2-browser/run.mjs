import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
const base="http://127.0.0.1:4178/tests/finance-v2-browser/index.html";
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});const errors=[];page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  await page.goto(base);await page.getByRole("heading",{name:"Choose a plan",exact:true}).waitFor();
  assert.equal(await page.getByRole("region",{name:"Finance V2 publishing"}).count(),1);
  assert.equal(await page.getByRole("heading",{name:"Choose a plan",exact:true}).count(),1);
  assert.equal(await page.getByRole("radio").count(),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole("radio",{name:/Quarterly/}).check();
  assert.equal(await page.getByRole("button",{name:/^Pay .*& Publish$/}).count(),1);
  await page.getByRole("button",{name:/^Pay .*549.*& Publish$/}).click();
  await page.waitForFunction(()=>window.fixture.opened===1);
  await page.evaluate(()=>window.dismissFixture());
  await page.getByRole("heading",{name:"Existing order",exact:true}).waitFor();
  assert.equal(await page.getByRole("radio").count(),0);
  assert.equal(await page.getByRole("button",{name:"Check payment status"}).count(),1);
  await page.getByRole("button",{name:"Check payment status"}).click();
  await page.waitForFunction(()=>window.fixture.checks===1);
  await page.getByRole("button",{name:"Continue same payment"}).click();
  await page.waitForFunction(()=>window.fixture.opened===2);
  assert.equal(await page.evaluate(()=>window.fixture.resumes),1);
  await page.evaluate(()=>window.payFixture());
  await page.waitForFunction(()=>window.fixture.fulfilled===1);
  assert.equal(await page.evaluate(()=>window.fixture.submits),1);
  assert.deepEqual(errors,[]);
  await page.close();
  const success=await browser.newPage({viewport:{width,height:844}});
  await success.goto(base);await success.getByRole("radio",{name:/Monthly/}).check();await success.getByRole("button",{name:/^Pay .*399.*& Publish$/}).click();
  await success.waitForFunction(()=>window.fixture.opened===1);await success.evaluate(()=>window.payFixture());await success.waitForFunction(()=>window.fixture.fulfilled===1);
  assert.equal(await success.evaluate(()=>window.fixture.verifies),1);
  await success.close();console.log("PASS: "+width+"px one Publish page, exact payment CTA, saved-order recovery and synthetic fulfillment");
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(base+"?closed");await page.getByRole("button",{name:"Checkout unavailable"}).waitFor();
 assert.equal(await page.getByRole("button",{name:"Checkout unavailable"}).isDisabled(),true);
 assert.equal(await page.getByRole("radio").count(),3);
 assert.equal(await page.evaluate(()=>window.fixture.reserves),0);
 await page.close();console.log("PASS: closed release cannot initiate checkout");
}finally{await browser.close();}
