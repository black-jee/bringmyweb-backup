import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdir} from "node:fs/promises";
const origin="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});await mkdir("artifacts/combined-preview",{recursive:true});
try{for(const [width,height] of [[390,844],[1440,900],[320,700],[844,390],[360,800],[412,915],[768,1024],[1024,600],[1280,800],[1920,1080]]){
 const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",reducedMotion:"reduce"}),writes=[],errors=[],blocked=[];
 await ctx.route("**/*",route=>{const q=route.request();if(!["GET","HEAD"].includes(q.method())){writes.push(q.method());return route.abort();}if(new URL(q.url()).origin===origin)return route.continue();if(!["image","font","stylesheet"].includes(q.resourceType()))blocked.push(q.resourceType());return route.abort();});
 try{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(origin+"/tests/combined-browser/preview-zero-write.html");
 const legacy=p.locator('[data-section-type="enquiry_form"] form');await legacy.locator('[name=name]').fill("Synthetic learner");await legacy.locator('[name=email]').fill("learner@example");await legacy.locator('[name=message]').fill("Synthetic test message");
 if(await legacy.locator('[name=phone]').count())await legacy.locator('[name=phone]').fill("+12025550123");
 await legacy.getByRole("button",{name:"Test submission"}).click();await legacy.getByRole("alert").filter({hasText:"valid email address"}).waitFor();await legacy.locator('[name=email]').fill("learner@example.test");await legacy.getByRole("button",{name:"Test submission"}).click();await legacy.getByText("Test passed. No enquiry was sent.",{exact:true}).waitFor();
 const form=p.locator('[data-form-id="contact-form"] form');await form.waitFor();await form.locator('[name=full_name]').fill("Synthetic visitor");await form.locator('[name=email]').fill("preview@example.test");await form.locator('[name=message]').fill("Synthetic structured preview");
 await form.locator('button[type=submit]').click();await form.getByText("Preview successful — no response was saved.",{exact:false}).waitFor();
 assert.deepEqual(await p.evaluate(()=>window.previewFixture),{legacy:0,structured:0,local:1});assert.deepEqual(writes,[]);assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await p.screenshot({path:"artifacts/combined-preview/zero-write-"+width+".png",fullPage:true,animations:"disabled"});console.log("PASS",width,height,"legacy and structured preview zero write");
 }finally{await ctx.close();}
}}finally{await browser.close();}
