import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try{
 for(const width of [360,1280]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",route=>{if(new URL(route.request().url()).hostname==="127.0.0.1")return route.continue();external.push(route.request().url());return route.abort();});
 await page.goto("http://127.0.0.1:4179/tests/support-browser/provider.html");
 const consent=page.getByRole("checkbox",{name:/Allow optional AI-assisted/});
 const ask=page.getByRole("button",{name:"Find verified answer"});
 const query=page.getByRole("searchbox");
 const count=()=>page.evaluate(()=>window.calls.filter(x=>x.name==="support-provider").length);
 const enabled=process.env.PROVIDER_TEST_ENABLED==="true";
 await query.fill("layout preview");await ask.click();
 await page.getByText("More help needed",{exact:true}).waitFor();
 assert.equal(await count(),0);
 if(enabled){
 await consent.check();await ask.click();await page.waitForFunction(()=>window.pending.length===1);
 await query.fill("unrecognized question");await page.evaluate(()=>window.pending.shift()());await ask.waitFor({state:"visible"});
 await page.waitForFunction(()=>!document.querySelector('button[type="submit"]').disabled);
 assert.equal(await page.getByText("Verified product guide",{exact:true}).count(),0);
 await query.fill("layout preview");await ask.click();await page.waitForFunction(()=>window.pending.length===1);
 await page.getByRole("button",{name:"Switch website"}).click();await page.evaluate(()=>window.pending.shift()());
 await page.waitForFunction(()=>!document.querySelector('button[type="submit"]').disabled);
 assert.equal(await consent.isChecked(),false);
 assert.equal(await page.getByText("Verified product guide",{exact:true}).count(),0);
 await consent.check();await ask.click();await page.waitForFunction(()=>window.pending.length===1);await page.evaluate(()=>window.pending.shift()());
 await page.getByText("Verified product guide",{exact:true}).waitFor();
 assert.equal(await count(),3);
 }else{assert.equal(await consent.count(),0);assert.equal(await count(),0);}
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log("PROVIDER_BROWSER passed width="+width+" enabled="+enabled);
 await page.close();
 }
}finally{await browser.close();}
