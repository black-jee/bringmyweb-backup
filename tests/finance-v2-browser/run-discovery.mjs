import assert from "node:assert/strict";import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),external=[];
 await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
 try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 const go=q=>page.goto(base+"/tests/finance-v2-browser/discovery.html?"+q);
 await go("eligible=1");const question=page.getByRole("region",{name:"Optional discovery feedback"});
 await question.waitFor();assert.equal(await question.getByRole("button",{name:"Submit",exact:true}).isDisabled(),true);
 await question.getByLabel("Discovery source",{exact:true}).selectOption("instagram");await question.getByRole("button",{name:"Submit",exact:true}).click();await question.waitFor({state:"detached"});assert.deepEqual(await page.evaluate(()=>window.discoveryFixture.saves),["instagram"]);
 await go("eligible=1");await question.getByRole("button",{name:"Skip",exact:true}).click();await question.waitFor({state:"detached"});assert.deepEqual(await page.evaluate(()=>window.discoveryFixture.saves),["skipped"]);
 await go("owner=1");await page.getByRole("heading",{name:"Instagram",exact:true}).waitFor();assert.ok(await page.getByText("Gross Test Mode captures",{exact:true}).isVisible());assert.ok(await page.getByText(/not signup conversion/).isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log("PASS",width,"optional discovery response, skip, aggregate owner report");
 }finally{await context.close();}
}}finally{await browser.close();}
