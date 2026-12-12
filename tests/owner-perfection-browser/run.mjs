import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
await mkdir("artifacts/owner-acceptance",{recursive:true});
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),external=[];
 await context.route("**/*",route=>{const req=route.request();if(new URL(req.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(req.method())){external.push(req.method());return route.abort();}return route.continue();});
 try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 const go=view=>page.goto(base+"/tests/owner-perfection-browser/index.html?view="+view);
 const capture=async name=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"horizontal overflow: "+name);await page.screenshot({path:"artifacts/owner-acceptance/"+name+"-"+width+".png",fullPage:true});};
 for(const [view,heading] of [["subscriptions","Website subscriptions"],["websites","Website inventory"],["customers","Customers with websites"],["billing","Paid plans & billing"]]){
  await go(view);await page.getByRole("heading",{name:heading,exact:true}).waitFor();await page.getByText("Synthetic site",{exact:true}).waitFor();await capture(view);
 }
 await go("subscriptions");await page.getByText("Synthetic site",{exact:true}).waitFor();
 await page.evaluate(()=>{window.ownerFixture.failLoad=true;});await page.getByRole("button",{name:"Refresh",exact:true}).click();
 await page.getByRole("alert").filter({hasText:"temporarily unavailable"}).waitFor();await capture("inventory-error");
 await page.evaluate(()=>{window.ownerFixture.failLoad=false;});await page.getByRole("button",{name:"Refresh",exact:true}).click();await page.getByText("Synthetic site",{exact:true}).waitFor();
 await page.evaluate(()=>{window.ownerFixture.failReminder=true;});await page.getByRole("button",{name:"Send in-app reminder"}).click();
 await page.getByRole("alert").filter({hasText:"could not be confirmed"}).waitFor();assert.ok(await page.getByRole("button",{name:"Send in-app reminder"}).isEnabled());await capture("reminder-error");
 await page.evaluate(()=>{window.ownerFixture.failReminder=false;});await page.getByRole("button",{name:"Send in-app reminder"}).click();await page.getByRole("status").filter({hasText:"In-app reminder sent"}).waitFor();assert.equal(await page.evaluate(()=>window.ownerFixture.unexpected),0);
 await go("aal1");await page.getByText("No verified authenticator is available.",{exact:false}).waitFor();assert.equal(await page.getByRole("heading",{name:"Protected fixture content"}).count(),0);await capture("finance-aal1");
 await go("aal2");await page.getByRole("heading",{name:"Protected fixture content"}).waitFor();assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("PASS",width,"owner inventory interiors, failure recovery and synthetic MFA visibility");
 }finally{await context.close();}
}}finally{await browser.close();}
