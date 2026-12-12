import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
await mkdir("artifacts/support-visual",{recursive:true});
const browser=await chromium.launch({headless:true});
try{for(const width of [360,1280]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});const errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",route=>{if(new URL(route.request().url()).hostname==="127.0.0.1")return route.continue();external.push(route.request().url());return route.abort();});
 await page.goto("http://127.0.0.1:4179/tests/support-browser/index.html");
 await page.getByRole("heading",{name:"How can we help?"}).waitFor();
 await page.getByRole("heading",{name:"What needs your attention?"}).waitFor();
 await page.getByText("Synthetic layout question",{exact:true}).waitFor();
 const capture=async name=>{await page.screenshot({path:`artifacts/support-visual/${width}-${name}.png`,fullPage:true,animations:"disabled"});};
 await capture("01-overview");
 await page.getByRole("searchbox").fill("how much does my plan cost");await page.getByRole("button",{name:"Find verified answer"}).click();await page.getByText(/cannot quote a live price/).first().waitFor();await capture("02-verified-price-boundary");
 await page.getByRole("searchbox").fill("approve my refund");await page.getByRole("button",{name:"Find verified answer"}).click();await page.getByText("More help needed").waitFor();await capture("03-human-escalation");
 await page.getByRole("button",{name:"Contact support"}).last().click();
 assert.ok((await page.evaluate(()=>window.actions)).includes("contact"));
 await page.getByRole("checkbox").check();await page.getByRole("searchbox").fill("paisa kat gaya");await page.getByRole("button",{name:"Find verified answer"}).click();await page.getByRole("button",{name:"Yes",exact:true}).click();await page.getByText("Marked solved. Thank you.").waitFor();await capture("04-local-answer-resolution");
 await page.getByRole("button",{name:"Yes, my issue is resolved"}).click();await page.getByText("Resolution confirmed by you.").waitFor();await capture("05-thread-confirmation");
 await page.getByText("Synthetic layout question",{exact:true}).click();assert.ok((await page.evaluate(()=>window.actions)).includes("10000000-0000-4000-8000-000000000001"));
 const calls=await page.evaluate(()=>window.calls);assert.equal(calls.filter(c=>c.name==="record_support_question").length,1);assert.ok(!JSON.stringify(calls).includes("paisa kat gaya"));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"horizontal overflow at "+width);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("SUPPORT_BROWSER passed width "+width);await page.close();
}}finally{await browser.close();}
