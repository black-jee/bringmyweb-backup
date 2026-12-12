import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try{
 for(const width of [360,1280]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",route=>{if(new URL(route.request().url()).hostname==="127.0.0.1")return route.continue();external.push(route.request().url());return route.abort();});
 await page.goto("http://127.0.0.1:4179/tests/support-browser/provider.html");
 const consent=page.getByRole("checkbox",{name:/Use AI assistance/}),ask=page.getByRole("button",{name:"Send question"}),query=page.locator("#bmw-help-query");
 const count=()=>page.evaluate(()=>window.calls.filter(x=>x.name==="support-provider").length);
 const enabled=process.env.PROVIDER_TEST_ENABLED==="true";
 await query.fill("layout preview");await ask.click();
 await page.locator(".bmw-assist-reply").getByText(/Here are the steps:/).waitFor();assert.equal(await count(),0);
 await page.getByRole("button",{name:"New chat"}).click();
 await page.getByRole("button",{name:"Edit my website"}).click();
 await page.locator(".bmw-assist-reply").getByText(/Open your saved website/).waitFor();
 await query.fill("thank you");await ask.click();await page.getByText(/You.re welcome!/).waitFor();
 await query.fill("what next");await ask.click();
 await page.locator(".bmw-assist-turn").nth(1).waitFor();assert.equal(await page.locator(".bmw-assist-turn").count(),3);
 assert.notEqual(await page.locator(".bmw-assist-reply p").nth(0).textContent(),await page.locator(".bmw-assist-reply p").nth(2).textContent());
 if(enabled){
 await consent.check();await query.fill("layout preview");await ask.click();await page.waitForFunction(()=>window.pending.length===1);
 await page.getByRole("button",{name:"Switch website"}).click();await page.evaluate(()=>window.pending.shift()());
 await page.waitForFunction(()=>!document.querySelector(".bmw-assist-consent input").checked&&document.querySelectorAll(".bmw-assist-turn").length===0);assert.equal(await consent.isChecked(),false);assert.equal(await page.locator(".bmw-assist-turn").count(),0);
 await consent.check();await query.fill("layout preview");await ask.click();await page.waitForFunction(()=>window.pending.length===1);await page.evaluate(()=>window.pending.shift()());
 await page.locator(".bmw-assist-reply").getByText(/Here are the steps:/).waitFor();await page.getByText("AI-assisted guidance",{exact:true}).waitFor();assert.equal(await count(),2);
 }else assert.equal(await consent.count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.match(await page.locator(".bmw-assist").evaluate(el=>getComputedStyle(el).fontFamily),/Inter|sans-serif/);
 await page.screenshot({path:"assist-"+width+"-"+enabled+".png",fullPage:true});
 console.log("ASSIST_BROWSER passed width="+width+" enabled="+enabled);
 await page.close();
 }
}finally{await browser.close();}
