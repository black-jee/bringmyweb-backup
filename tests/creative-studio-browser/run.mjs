import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
try{
 for(const template of ["bio","skill"])for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport});const page=await context.newPage(),errors=[],network=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",route=>{const url=route.request().url();if(url.startsWith("http://127.0.0.1:4178/"))return route.continue();network.push(url);return route.abort();});
  await page.goto("http://127.0.0.1:4178/tests/creative-studio-browser/index.html?template="+template);
  await page.locator(".guided-question, .ss-editor-content-action").first().waitFor({timeout:15000});
  if(await page.locator(".guided-question").count())await page.getByRole("button",{name:"Skip setup",exact:true}).click();
  await page.getByRole("button",{name:"Preview",exact:true}).waitFor({timeout:15000});
  await page.getByRole("button",{name:"Preview",exact:true}).click();
  await page.getByRole("button",{name:"Test website",exact:true}).click();
  const frame=page.frameLocator('iframe[title="Private customer website preview"]');
  await frame.locator("[data-section-id]").first().waitFor();
  await page.getByRole("button",{name:"Mobile",exact:true}).click();
  assert.equal(await frame.locator("html").evaluate(()=>window.innerWidth),390);
  await page.getByRole("button",{name:"Desktop",exact:true}).click();
  assert.equal(await frame.locator("html").evaluate(()=>window.innerWidth),1024);
  await page.getByRole("button",{name:"Check rendered links",exact:true}).click();
  await page.getByText(/link destinations passed local checks/).waitFor();
  if(template==="skill"){
    await frame.locator('input[name="name"]').fill("Synthetic learner");
    await frame.locator('input[name="email"]').fill("learner@example.com");
    await frame.locator('textarea[name="message"]').fill("Synthetic question");
    await frame.getByRole("button",{name:"Test submission",exact:true}).click();
    await frame.getByText("Test passed. No enquiry was sent.",{exact:true}).waitFor();
  }else{
    assert.equal(await frame.locator("form").count(),0);
    const link=frame.locator('a[data-flow-destination^="https://wa.me/"]').first();
    await link.waitFor();assert.equal(await link.getAttribute("href"),"#");
    await link.click();await page.getByText(/WhatsApp number format only/).waitFor();
  }
  assert.deepEqual(await page.evaluate(()=>[window.flowFixture.saves,window.flowFixture.publications,window.flowFixture.uploads]),[0,0,0]);
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await page.getByRole("button",{name:"Publish website",exact:true}).click();
  await page.getByRole("heading",{name:"Optional improvements",exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.flowFixture.publications),0);
  await page.getByRole("button",{name:"Continue to publishing",exact:true}).click();
  await page.getByRole("button",{name:"Save & continue",exact:true}).click();
  await page.waitForFunction(()=>window.flowFixture.publications===1);
  assert.equal(await page.evaluate(()=>window.flowFixture.saves),1);
  assert.deepEqual(errors,[]);
  assert.equal(network.filter(url=>/supabase\.co|razorpay\.com|wa\.me/.test(url)).length,0);
  console.log("PASS",template,viewport.width,"preview, local journey, publication review, no live service calls");
  await context.close();
 }

 // Additional integrated interactions use fresh, entirely synthetic drafts.
 for(const template of ["bio","skill"]){
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",route=>{const url=route.request().url();if(url.startsWith("http://127.0.0.1:4178/"))return route.continue();external.push(url);return route.abort();});
  const start=performance.now();
  await page.goto("http://127.0.0.1:4178/tests/creative-studio-browser/index.html?template="+template);
  await page.locator(".guided-question, .ss-editor-content-action").first().waitFor();
  if(await page.locator(".guided-question").count())await page.getByRole("button",{name:"Skip setup",exact:true}).click();
  await page.getByRole("button",{name:"Website setup",exact:true}).click();
  await page.locator(".guided-question").waitFor();
  await page.getByRole("button",{name:"Skip setup",exact:true}).click();
  await page.locator(".ss-editor-content-action").click();
  await page.locator(".flow-content-list button").filter({hasText:template==="bio"?"Business name":"Academy name"}).click();
  const name=page.locator(".easy-editing__panel .easy-editing__field input[type=text]").first();
  const original=await name.inputValue();
  await page.getByRole("checkbox",{name:"Update matching footer text with my name"}).check();
  await name.fill("Synthetic business");
  await page.getByRole("button",{name:"Close editing panel"}).click();
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await page.locator(".ss-editor-content-action").click();
  await page.locator(".flow-content-list button").filter({hasText:template==="bio"?"Business name":"Academy name"}).click();
  assert.equal(await name.inputValue(),original);
  await page.getByRole("button",{name:"Close editing panel"}).click();
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await page.getByRole("button",{name:"Save changes",exact:true}).click();
  await page.waitForFunction(()=>window.flowFixture.document?.sections.find(s=>s.type==="header")?.props.brandName==="Synthetic business");
  assert.ok((await page.evaluate(()=>window.flowFixture.document.sections.find(s=>s.type==="footer").props.copyrightText)).includes("Synthetic business"));
  // Whole-site design staging: cancel once, then apply one reversible look.
  await page.locator(".ss-editor-layout-action").click();
  await page.locator('.bio-ps5-dock [data-tool="styles"]').click();
  const choice=page.locator('.bio-style-rail button[aria-pressed="false"]').first();
  await choice.click();
  await page.getByRole("button",{name:"Before & after",exact:true}).click();
  await page.getByRole("button",{name:"Show new look",exact:true}).click();
  await page.locator(".flow-design-confirm").getByRole("button",{name:"Cancel",exact:true}).click();
  assert.equal(await page.getByRole("button",{name:"Apply design",exact:true}).isDisabled(),true);
  await choice.click();
  await page.getByRole("button",{name:"Save this look",exact:true}).click();
  await page.getByRole("button",{name:"Apply design",exact:true}).click();
  await page.locator(".bio-ps5-done").click();
  await page.locator(".ss-editor-content-action").waitFor();
  // Restore an existing hidden section (never delete it).
  await page.getByRole("button",{name:"Sections Manage your site"}).click();
  await page.locator(".flow-section-filter button").filter({hasText:"Hidden"}).click();
  const before=await page.locator(".flow-section-row").count();
  await page.locator(".flow-section-title").first().click();
  await page.getByRole("button",{name:"Restore section",exact:true}).click();
  assert.equal(await page.locator(".flow-section-row").count(),before-1);
  await page.getByRole("button",{name:"Close editing panel"}).click();
  // Shared catalogue, flexible price, real crop UI and mocked failed upload.
  await page.locator(".ss-editor-content-action").click();
  await page.locator(".flow-content-list button").filter({hasText:template==="bio"?"Your products":"Your courses"}).click();
  const noun=template==="bio"?"product":"course";
  await page.locator(".flow-items-heading").getByRole("button",{name:"Add "+noun}).click();
  await page.locator(".flow-item-add-form input").fill("Synthetic "+noun);
  await page.locator(".flow-item-add-form").getByRole("button",{name:"Continue",exact:true}).click();
  await page.locator(".flow-item-live").waitFor();
  await page.locator(".bio-tool-card label").filter({hasText:template==="bio"?"Price · Optional":"Fee or course details"}).locator("input").fill("On request");
  const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=64;c.height=64;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,64,64);return c.toDataURL("image/png").split(",")[1];});
  await page.locator('.flow-items input[type="file"]').setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  const crop=page.getByRole("dialog",{name:"Adjust photo"});
  await crop.waitFor();
  await crop.getByRole("button",{name:"Fit whole photo"}).click();
  await crop.getByRole("button",{name:"Apply photo"}).click();
  await page.getByText(/Synthetic upload failure/).first().waitFor();
  await page.locator(".bio-product-complete").getByRole("button",{name:"Save "+noun}).click();
  await page.locator(".flow-item-grid").waitFor();
  const saved=await page.evaluate(()=>window.flowFixture.document);
  const added=saved.sections.find(s=>s.type===(template==="bio"?"products":"services")).props.items.find(i=>i.title==="Synthetic "+noun);
  assert.equal(added[template==="bio"?"price":"priceOrMeta"],"On request");assert.equal(added.assetId,"");
  await page.locator(".bio-ps5-done").click();
  await page.locator(".ss-editor-content-action").waitFor();
  if(template==="skill"){
   await page.locator(".ss-editor-content-action").click();
   await page.locator(".flow-content-list button").filter({hasText:"Edit form"}).click();
   const fields=page.locator(".flow-form-field input[type=checkbox]");
   await fields.nth(2).uncheck();assert.equal(await fields.nth(1).isDisabled(),true);await fields.nth(2).check();
   await page.getByRole("button",{name:"Close editing panel"}).click();
  }
  // Offline guard retains dirty data; reconnect and acknowledge only the saved snapshot.
  await page.locator(".ss-editor-content-action").click();
  await page.locator(".flow-content-list button").filter({hasText:template==="bio"?"Business name":"Academy name"}).click();
  await name.fill("Offline preserved name");
  await context.setOffline(true);
  await page.getByText(/Offline · Draft retained in this tab/).first().waitFor();
  assert.equal(await page.getByRole("button",{name:"Save changes",exact:true}).isDisabled(),true);
  await context.setOffline(false);
  await page.getByRole("button",{name:"Close editing panel"}).click();
  await page.getByRole("button",{name:"Save changes",exact:true}).click();
  await page.waitForFunction(()=>window.flowFixture.document?.sections.find(s=>s.type==="header")?.props.brandName==="Offline preserved name");
  assert.deepEqual(errors,[]);assert.equal(external.filter(url=>/supabase\.co|razorpay\.com|wa\.me/.test(url)).length,0);
  console.log("PASS integrated editor",template,"setup, content sync, undo/redo, staged design, section restore, collection and failed crop upload, offline recovery",Math.round(performance.now()-start)+"ms");
  await context.close();
 }
 const recoveryContext=await browser.newContext({acceptDownloads:true});
 const recoveryPage=await recoveryContext.newPage();
 await recoveryPage.goto("http://127.0.0.1:4178/tests/creative-studio-browser/index.html?template=bio&recovery=invalid");
 await recoveryPage.getByRole("heading",{name:"A recovery copy needs review."}).waitFor();
 assert.equal(await recoveryPage.getByRole("button",{name:"Save changes",exact:true}).count(),0);
 const [download]=await Promise.all([recoveryPage.waitForEvent("download"),recoveryPage.getByRole("button",{name:"Download older draft copy"}).click()]);
 assert.equal(download.suggestedFilename(),"bringmyweb-draft-recovery.json");
 assert.equal(await recoveryPage.evaluate(()=>window.flowFixture.saves),0);
 await recoveryContext.close();
 console.log("PASS invalid scoped recovery copy export; no save or automatic overwrite");

 for(const template of ["bio","skill"])for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  const ctx=await browser.newContext({viewport}),page=await ctx.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await ctx.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4178/")?route.continue():route.abort());
  await page.goto("http://127.0.0.1:4178/tests/creative-studio-browser/index.html?template="+template+"&guided=1");
  await page.locator(".guided-question").waitFor();
  const preview=page.frameLocator('iframe[title="Guided website preview"]').locator(".guided-preview-site"),question=page.locator(".guided-question");
  await preview.waitFor();
  const p=await page.locator(".guided-preview-scroll").boundingBox(),q=await question.boundingBox();assert.ok(viewport.width===390?q.y>=p.y+p.height:q.x>=p.x+p.width);
  assert.equal(await preview.evaluate(()=>window.innerWidth),viewport.width===390?390:1024);
  await page.getByRole("button",{name:"Desktop canvas",exact:true}).click();assert.equal(await preview.evaluate(()=>window.innerWidth),1024);
  await page.getByRole("button",{name:"Mobile canvas",exact:true}).click();assert.equal(await preview.evaluate(()=>window.innerWidth),390);
  if(viewport.width!==390)await page.getByRole("button",{name:"Desktop canvas",exact:true}).click();
  const geometry=await page.evaluate(()=>{const q=document.querySelector(".guided-question"),h=q.querySelector("h1"),c=q.querySelector(".guided-primary"),s=getComputedStyle(q);return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,heading:parseFloat(getComputedStyle(h).fontSize),padding:parseFloat(s.paddingTop),gap:parseFloat(s.gap),button:c.getBoundingClientRect().height,background:getComputedStyle(document.querySelector(".guided-studio")).backgroundColor};});
  assert.ok(geometry.documentWidth<=geometry.viewport+1);assert.ok(geometry.heading>=24&&geometry.padding>=20&&geometry.gap>=12&&geometry.button>=44);assert.equal(geometry.background,"rgb(233, 237, 243)");
  const fit=await page.locator(".guided-preview-scroll").evaluate(el=>{const r=el.getBoundingClientRect(),f=el.querySelector("iframe").getBoundingClientRect();return {height:r.height,frameHeight:f.height,frameBottom:f.bottom,boxBottom:r.bottom};});
  assert.ok(Math.abs(fit.height-fit.frameHeight)<=2&&fit.frameBottom<=fit.boxBottom+1,"iframe fits visible preview, not clipped");
  if(viewport.width===390)assert.ok(await page.locator(".guided-primary").evaluate(el=>el.getBoundingClientRect().bottom+scrollY<=innerHeight+1),"first question primary action fits mobile viewport");
  console.log("GUIDED VISUAL METRICS",template,viewport.width,JSON.stringify({...geometry,previewHeight:fit.height,iframeHeight:fit.frameHeight}));
  mkdirSync("artifacts/guided",{recursive:true});await page.screenshot({path:"artifacts/guided/"+template+"-"+viewport.width+"-01-name.png",fullPage:true});
  await page.locator("#guided-answer").fill("Guided synthetic brand");
  await preview.getByText("Guided synthetic brand",{exact:true}).first().waitFor();
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await page.locator("#guided-answer").fill("Guided synthetic introduction");
  await page.getByRole("button",{name:"Back",exact:true}).click();assert.equal(await page.locator("#guided-answer").inputValue(),"Guided synthetic brand");
  await page.getByRole("button",{name:"Continue",exact:true}).click();assert.equal(await page.locator("#guided-answer").inputValue(),"Guided synthetic introduction");
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  const contactScroll=await preview.evaluate(()=>window.scrollY);assert.ok(contactScroll>0,"contact question directs preview to contact section");
  await page.locator("#guided-answer").fill("123");assert.equal(await page.getByRole("button",{name:"Continue",exact:true}).isDisabled(),true);
  await page.locator("#guided-answer").fill("+91 98765 43210");
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await page.getByRole("button",{name:"Botanical",exact:true}).click();assert.equal(await page.getByRole("button",{name:"Botanical",exact:true}).getAttribute("aria-pressed"),"true");
  if(viewport.width===390)assert.ok(await page.locator(".guided-primary").evaluate(el=>el.getBoundingClientRect().bottom+scrollY<=innerHeight+1),"style primary action fits mobile viewport");
  assert.equal(await page.evaluate(()=>window.flowFixture.saves),0);await page.screenshot({path:"artifacts/guided/"+template+"-"+viewport.width+"-04-style.png",fullPage:true});
  await page.getByRole("button",{name:"Finish setup",exact:true}).click();
  await page.locator(".guided-primary").click();
  await page.getByRole("button",{name:"Save changes",exact:true}).click();
  await page.waitForFunction(()=>window.flowFixture.document?.sections.find(s=>s.type==="header")?.props.brandName==="Guided synthetic brand");
  assert.equal(await page.evaluate(()=>window.flowFixture.document.metadata.theme.preset),"sage");
  assert.equal(await page.evaluate(()=>window.flowFixture.publications),0);
  assert.deepEqual(errors,[]);
  console.log("PASS approved guided experience",template,viewport.width,"live answers, palette, existing draft save");
  await ctx.close();
 }
}finally{await browser.close();}
