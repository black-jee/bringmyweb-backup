import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
const base="http://127.0.0.1:4178",dir="artifacts/my-sites";
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const sizes=[[320,800],[360,800],[390,844],[412,915],[768,1024],[1024,768],[1440,1000],[844,390]];
const result=[];
async function capture(page,name,fullPage=false){
 await page.screenshot({path:dir+"/"+name+".png",fullPage,animations:"disabled"});
 // Viewport-sized JPEG evidence also goes into CI logs for independent visual inspection.
 const jpeg=await page.screenshot({type:"jpeg",quality:42,fullPage:false,animations:"disabled"});
 const s=jpeg.toString("base64");for(let i=0;i<s.length;i+=8000)console.log("VISUAL "+name+" "+(i/8000)+" "+s.slice(i,i+8000));
}
async function captureCard(page,name){
 const card=page.locator(".effortless-site-card").first();
 await card.screenshot({path:dir+"/"+name+".png",animations:"disabled"});
 const jpeg=await card.screenshot({type:"jpeg",quality:42,animations:"disabled"});
 const s=jpeg.toString("base64");for(let i=0;i<s.length;i+=8000)console.log("VISUAL "+name+" "+(i/8000)+" "+s.slice(i,i+8000));
}
async function noOverflow(page,label){
 const m=await page.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,cards:[...document.querySelectorAll(".effortless-site-card")].map(n=>({w:n.getBoundingClientRect().width,x:n.getBoundingClientRect().x,right:n.getBoundingClientRect().right}))}));
 assert.ok(m.doc<=m.width+2&&m.body<=m.width+2,label+" horizontal overflow "+JSON.stringify(m));
 for(const c of m.cards)assert.ok(c.w>=Math.min(m.width-28,270)&&c.x>=-1&&c.right<=m.width+1,label+" narrow/offscreen card "+JSON.stringify(c));
}
try{
 for(const [width,height] of sizes){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:"reduce"});
 const page=await context.newPage(),errors=[],external=[];
 page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push(q.url());return r.abort();}return r.continue();});
 const label=width+"x"+height;
 try{
 await page.goto(base+"/tests/my-sites-browser/index.html");await page.getByRole("heading",{name:"My Sites",exact:true}).waitFor();
 await page.locator(".effortless-site-card").first().waitFor();await page.waitForTimeout(500);
 assert.equal(await page.locator(".effortless-site-card").count(),3);
 await noOverflow(page,label+" grid");
 const firstTop=await page.locator(".effortless-site-card").first().evaluate(el=>el.getBoundingClientRect().top);
 if(width<=412)assert.ok(firstTop<490,label+" toolbar takes too much first-screen space "+firstTop);
 const priority=page.locator('[data-site-id="c"] .effortless-next-action');
 assert.ok((await priority.evaluate(el=>getComputedStyle(el).backgroundImage)).includes("linear-gradient"),label+" priority gradient missing");
 await capture(page,label+"-grid",true);
 await captureCard(page,label+"-card");
 const first=page.locator('[data-site-id="a"]'),second=page.locator('[data-site-id="b"]');
 assert.equal(await first.getByRole("button",{name:/View enquiries/}).count(),0);
 assert.equal(await second.getByRole("button",{name:/View enquiries/}).count(),1);
 const main=first.getByRole("button",{name:"Edit website"});assert.ok((await main.boundingBox()).height>=44);
 await first.getByRole("button",{name:/Billing & plans/}).click();assert.deepEqual(await page.evaluate(()=>window.mySitesFixture.calls.at(-1)),["manage","a"]);
 await first.getByRole("button",{name:/Payment history/}).click();assert.deepEqual(await page.evaluate(()=>window.mySitesFixture.calls.at(-1)),["history","a"]);
 await first.getByRole("button",{name:"Copy website link"}).click();await first.getByText("Website link copied.",{exact:true}).waitFor();
 await second.getByRole("button",{name:/View enquiries/}).click();assert.deepEqual(await page.evaluate(()=>window.mySitesFixture.calls.at(-1)),["enquiries","b"]);
 const menu=first.locator("summary");await menu.click();const box=await first.locator(".bmw-library-menu").boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,label+" menu horizontal overflow");
 await first.getByRole("button",{name:"Rename",exact:true}).click();await page.getByRole("dialog").getByLabel("Website name").waitFor();await page.getByRole("button",{name:"Cancel",exact:true}).click();
 assert.equal(await menu.evaluate(el=>el===document.activeElement),true);
 await page.getByRole("button",{name:"List view"}).click();await noOverflow(page,label+" list");
 if([320,768,1440].includes(width))await capture(page,label+"-list",true);
 await page.getByRole("button",{name:"Grid view"}).click();
 await page.getByRole("searchbox").fill("learning");assert.equal(await page.locator(".effortless-site-card").count(),1);
 await page.getByRole("button",{name:"Clear site search"}).click();
 await page.getByRole("button",{name:"Published 1",exact:true}).click();assert.equal(await page.locator(".effortless-site-card").count(),1);
 await page.getByRole("button",{name:"All websites 3",exact:true}).click();await page.getByLabel("Sort websites").selectOption("name");assert.equal(await page.locator(".effortless-site-card").first().getAttribute("data-site-id"),"c");
 if(width<1024){await page.getByRole("button",{name:"Open navigation"}).click();await page.getByRole("dialog",{name:"Site Studio navigation"}).waitFor();await page.keyboard.press("Escape");assert.equal(await page.getByRole("button",{name:"Open navigation"}).getAttribute("aria-expanded"),"false");}
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.equal(context.serviceWorkers().length,0,"fixture must not register service workers");
 result.push({width,height,grid:true,list:true,actions:true});console.log("PASS",label,"grid, list, search, sort, filter, menu, copy, navigation, website context");
 }finally{await context.close();}
 }
 for(const scenario of ["empty","single","error"]){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/tests/my-sites-browser/index.html?scenario="+scenario);await page.getByRole("heading",{name:"My Sites",exact:true}).waitFor();
  if(scenario==="empty"){assert.equal(await page.getByRole("button",{name:"Create website",exact:true}).count(),1);assert.equal(await page.getByRole("searchbox").count(),0);assert.equal(await page.getByLabel("Sort websites").count(),0);await page.getByRole("button",{name:"Refresh websites"}).click();}
  if(scenario==="single")assert.equal(await page.locator(".effortless-site-card").count(),1);
  if(scenario==="error"){await page.getByRole("heading",{name:"Website list unavailable"}).waitFor();assert.equal(await page.getByText("Your online presence starts here.",{exact:true}).count(),0);await page.getByText("Your website list could not be loaded.",{exact:true}).waitFor();assert.equal(await page.getByRole("heading",{name:"Create your first website"}).count(),0);}
  await noOverflow(page,scenario);await capture(page,"390-"+scenario,true);await page.close();
 }
 const fallback=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
 try{
 await fallback.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await fallback.goto(base+"/tests/my-sites-browser/index.html?scenario=missing-draft");
 const pending=fallback.locator('[data-site-id="b"]').getByRole("button",{name:"Check payment status"});await pending.waitFor();await pending.click();
 assert.deepEqual(await fallback.evaluate(()=>window.mySitesFixture.calls.at(-1)),["billing","b"]);
 console.log("PASS missing-draft payment review routes to existing account billing");
 }finally{await fallback.close();}

 for(const [width,height] of [[390,844],[1440,1000]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:"reduce"}),page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push(q.url());return r.abort();}return r.continue();});
  try{
   await page.goto(base+"/tests/my-sites-browser/index.html?scenario=interiors");
   await page.getByRole("heading",{name:"Template and management fixture"}).waitFor();
   await page.getByRole("button",{name:/Open full preview of/}).click();
   await page.getByText("Preview selected",{exact:true}).waitFor();
   await page.getByRole("button",{name:/Create a website with/}).click();
   await page.getByText("Template selected",{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.mySitesFixture.calls.at(-1)[1]),"tpl_biostudio_v1");
   await page.getByRole("button",{name:"Open rename",exact:true}).click();
   await page.getByRole("dialog").getByLabel("Website name").fill("Renamed example");
   await page.getByRole("button",{name:"Save name"}).click();
   await page.getByText("Fixture renamed",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Open make private"}).click();
   await page.getByRole("dialog").getByRole("button",{name:"Make private",exact:true}).click();
   await page.getByText("Fixture made private",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Open protected deletion"}).click();
   await page.getByRole("heading",{name:"Your website has an active plan"}).waitFor();
   assert.equal(await page.getByRole("button",{name:"Delete draft",exact:true}).count(),0);
   await capture(page,width+"-protected-deletion");
   await page.getByRole("button",{name:"Keep website"}).click();
   await page.getByRole("button",{name:"Open unavailable deletion"}).click();
   await page.getByRole("button",{name:"Check again"}).waitFor();
   assert.equal(await page.getByRole("button",{name:"Delete draft",exact:true}).count(),0);
   await page.getByRole("button",{name:"Keep website"}).click();
   await page.getByRole("button",{name:"Open stale draft deletion"}).click();
   await page.getByRole("button",{name:"Delete draft",exact:true}).click();
   await page.getByText("This draft has changed. Review its current details before deleting.",{exact:true}).waitFor();
   assert.equal(await page.getByRole("button",{name:"Delete draft",exact:true}).count(),0);
   await page.getByRole("button",{name:"Keep website"}).click();
   await page.getByRole("button",{name:"Open unused draft deletion"}).click();
   await page.getByRole("heading",{name:"Delete this draft?"}).waitFor();
   await capture(page,width+"-eligible-deletion");
   await page.getByRole("button",{name:"Delete draft",exact:true}).click();
   await page.getByText("Fixture draft deleted",{exact:true}).waitFor();
   const deletes=await page.evaluate(()=>window.mySitesFixture.calls.filter(c=>c[0]==="delete_my_unpublished_site"));
   assert.equal(deletes.length,2);
   assert.deepEqual(deletes[1][1],{p_project_id:"b",p_expected_revision:3,p_confirmation_name:"The Learning Studio"});
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log("PASS interiors",width,height,"template selection, rename, unpublish, protected/unavailable/stale/eligible deletion (fixture only)");
  }finally{await context.close();}
 }
 await writeFile(dir+"/results.json",JSON.stringify(result,null,2));console.log("My Sites responsive synthetic browser matrix passed",result.length);
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
 const page=await context.newPage(),errors=[],blocked=[];
 page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){blocked.push(q.url());return r.abort();}return r.continue();});
 try{
  const cdp=await context.newCDPSession(page);await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
  const start=Date.now();await page.goto(base+"/tests/my-sites-browser/index.html?scenario=perf",{waitUntil:"domcontentloaded"});
  const edit=page.locator('[data-site-id="a"]').getByRole("button",{name:"Edit website"});await edit.waitFor();const shellMs=Date.now()-start;
  await page.locator('[data-site-id="b"]').getByRole("button",{name:"Check payment status"}).waitFor();const statusMs=Date.now()-start;
  await page.waitForFunction(()=>window.mySitesFixture.active===0);
  const initial=await page.evaluate(()=>{const s=window.mySitesFixture;return {reads:s.reads,max:s.max,completed:s.completed};});
  assert.equal(initial.reads,4);assert.equal(initial.completed,4);assert.ok(initial.max<=5);
  const search=page.getByRole("searchbox");const searchStart=Date.now();await search.fill("learning");await page.waitForFunction(()=>document.querySelectorAll(".effortless-site-card").length===1);const searchMs=Date.now()-searchStart;
  await page.getByRole("button",{name:"Clear site search"}).click();assert.equal(await page.evaluate(()=>window.mySitesFixture.reads),initial.reads);
  await page.evaluate(()=>window.mySitesFixture.refresh());await page.waitForFunction(()=>window.mySitesFixture.active>0);await page.evaluate(()=>window.mySitesFixture.switchOwner());
  await page.waitForFunction(()=>window.mySitesFixture.cancelled>0&&window.mySitesFixture.active===0);const cancelled=await page.evaluate(()=>window.mySitesFixture.cancelled);
  const first=page.locator('[data-site-id="a"]'),copy=first.getByRole("button",{name:"Copy website link"});
  await copy.evaluate(el=>{el.click();el.click();});await first.getByText("Website link copied.",{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.mySitesFixture.calls.filter(c=>c[0]==="copy").length),1);
  const menu=first.locator("summary");await menu.focus();await page.keyboard.press("Enter");await first.getByRole("button",{name:"Rename",exact:true}).waitFor();await page.keyboard.press("Escape");assert.equal(await menu.evaluate(el=>el===document.activeElement&&!el.parentElement.open),true);
  const targets=await first.locator(".effortless-preview-frame .studio-smart-showcase-controls button").evaluateAll(nodes=>nodes.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));assert.ok(targets.length>0&&targets.every(t=>t.w>=24&&t.h>=24),JSON.stringify(targets));
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);assert.equal(context.serviceWorkers().length,0);
  const metrics={cpuThrottle:4,syntheticRpcLatencyMs:350,shellMs,statusMs,searchMs,initialReads:initial.reads,maxConcurrent:initial.max,cancelled,previewTargets:targets.length};
  await writeFile(dir+"/performance.json",JSON.stringify(metrics,null,2));console.log("PERFORMANCE "+JSON.stringify(metrics));
 }finally{await context.close();}
}finally{await browser.close();}
