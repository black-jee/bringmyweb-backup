import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
const base="http://127.0.0.1:4178/tests/financial-browser/index.html";
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});
  const errors=[];page.on("pageerror",e=>{errors.push(e.message);console.error("Browser exception:",e.message);});
  page.on("console",m=>{if(m.type()==="error")console.error("Browser console:",m.text());});
  page.on("response",r=>{if(r.status()>=400)console.error("HTTP",r.status(),r.url());});
  await page.goto(base);
  try{await page.getByRole("button",{name:"Choose Monthly",exact:true}).waitFor({timeout:10000});}catch(e){console.error("Fixture page:",page.url(),await page.title(),(await page.locator("body").innerText()).slice(0,3000));throw e;}
  assert.equal(await page.evaluate(()=>window.fixture.quotes),0,"no implicit quote");
  assert.equal(await page.locator(".bmw-compact-plan").count(),3);
  assert.equal(await page.locator(".bmw-compact-flex").getAttribute("open"),null);
  assert.equal(await page.getByRole("button",{name:/^Pay .*Test Mode/}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"no horizontal overflow");
  await page.getByRole("button",{name:"Choose Monthly",exact:true}).click();
  await page.getByRole("button",{name:/Continue with.*399/}).waitFor();
  assert.equal(await page.getByRole("region",{name:"Publishing options"}).count(),0,"hide all competing prices during review");
  await page.getByRole("button",{name:/Continue with.*399/}).click();
  await page.getByRole("button",{name:/Pay.*399.*Test Mode/}).waitFor();
  assert.equal(await page.getByRole("button",{name:/^Pay .*Test Mode/}).count(),1);
  assert.equal(await page.evaluate(()=>window.fixture.reserves),1);
  await page.getByRole("button",{name:"Release unstarted reservation"}).click();
  await page.getByRole("button",{name:"Choose 90-day access",exact:true}).click();
  await page.getByRole("button",{name:/Continue with.*549/}).click();
  await page.getByRole("button",{name:/Pay.*549.*Test Mode/}).click();
  await page.waitForFunction(()=>window.fixture.opened===1);
  await page.evaluate(()=>window.fixtureDismiss());
  await page.getByRole("button",{name:"Check and continue same order"}).waitFor();
  assert.equal(await page.getByRole("region",{name:"Publishing options"}).count(),0);
  await page.getByRole("button",{name:"Check and continue same order"}).click();
  await page.waitForFunction(()=>window.fixture.opened===2);
  await page.evaluate(()=>window.fixturePay());
  await page.waitForFunction(()=>window.fixture.verified===1);
  await page.getByText("Choose a plan above to review its exact price.",{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixture.verifies),1);
  assert.equal(await page.evaluate(()=>window.fixture.reserves),2);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("PASS: "+width+"px select, price review, release, reopen same order and verified callback (synthetic provider)");
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(base+"?closed");
 await page.getByText("Preview pricing · payment is not available for this account yet.",{exact:true}).waitFor();
 assert.equal(await page.getByRole("button",{name:"Choose Monthly",exact:true}).count(),0);
 assert.equal(await page.evaluate(()=>window.fixture.quotes),0);
 await page.close();
 console.log("PASS: closed gate hides payment actions without generating quotes");
}finally{await browser.close();}
