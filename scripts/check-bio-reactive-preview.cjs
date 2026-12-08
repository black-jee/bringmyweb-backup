// Local, disposable browser fixture: no authentication, hosted database or uploads.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const fs=require("node:fs/promises");
const {spawn}=require("node:child_process");
const base="http://127.0.0.1:4179";
const html="bio-reactive-fixture-test.html",jsx="bio-reactive-fixture-test.jsx";
async function main(){
 assert.equal(process.env.GITHUB_ACTIONS,"true");
 await fs.writeFile(html,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/'+jsx+'"></script></body></html>',{flag:"wx"});
 let server,browser;
 try{
 await fs.writeFile(jsx,`import React from "react";import {createRoot} from "react-dom/client";import Editor from "./src/site-studio/editor/EasyEditingTemplateEditor.jsx";import Renderer from "./src/site-studio/packages/bio-studio/Template.jsx";import manifest from "./src/site-studio/packages/bio-studio/schema.json";import initialDocument from "./src/site-studio/packages/bio-studio/default-data.json";import {bioRecoveryScope,readBioRecovery,bioTabStorage} from "./src/site-studio/packages/bio-studio/draft-recovery.js";import {validateSiteDocument} from "./src/site-studio/schema/validate-site-document.js";const scope=bioRecoveryScope("fixture-owner","fixture-project","fixture-draft"),recovery=readBioRecovery(bioTabStorage(),scope,1,initialDocument,d=>validateSiteDocument(d,manifest).length===0);window.__fixture={saves:0,publishes:0,exits:0};createRoot(document.getElementById("root")).render(<Editor manifest={manifest} Renderer={Renderer} templateName="BioStudio" initialDocument={initialDocument} recoveryScope={scope} recoveryRevision={1} recoveredDocument={recovery.document} recoveryStatus={recovery.status} onSave={async document=>{if(window.__failSave)throw Error("Simulated connection failure");window.__fixture.saves++;return {ok:true,document}}} onPublish={async()=>{window.__fixture.publishes++}} onExit={()=>{window.__fixture.exits++}} onDirtyChange={()=>{}} onLoadBioEnquiries={async()=>[]} onUploadImage={async file=>{const bitmap=await createImageBitmap(file);window.__cropUpload={width:bitmap.width,height:bitmap.height,type:file.type,size:file.size};bitmap.close();return {assetId:"ast_crop_fixture_0001",publicUrl:URL.createObjectURL(file)};}}/>);`,{flag:"wx"});
 server=spawn(process.execPath,["node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","4179","--strictPort","--base","/"],{stdio:["ignore","pipe","pipe"]});
 let startup="";server.stdout.on("data",d=>startup+=d);server.stderr.on("data",d=>startup+=d);
 for(let attempt=0;attempt<100;attempt++){try{if((await fetch(base+"/"+html)).ok)break;}catch{}if(attempt===99)throw Error("Fixture server unavailable: "+startup.slice(-1000));await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true});
 const {BIO_PALETTES,BIO_STYLES}=await import("../src/site-studio/packages/bio-studio/design-presets.js");
 for(const viewport of [{width:360,height:740},{width:390,height:844},{width:1440,height:900}]){
 const context=await browser.newContext({viewport,isMobile:viewport.width<=760,hasTouch:viewport.width<=760,serviceWorkers:"block"});
 try{
 await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/"+html,{waitUntil:"domcontentloaded"});
 const intro=page.getByRole("region",{name:"Getting started with editing"});await intro.getByRole("button",{name:"Use desktop preview",exact:true}).click();
 const tour=page.getByRole("region",{name:"Editing tutorial"});await tour.getByRole("button",{name:"Open Change layout",exact:true}).click();
 const studio=page.locator(".bio-ps5");await studio.waitFor();assert.equal(await studio.getAttribute("data-creative-device"),"desktop");
 await tour.getByRole("button",{name:"Next",exact:true}).click();await tour.getByRole("button",{name:"Return to editor",exact:true}).click();await tour.getByRole("button",{name:"Finish tutorial",exact:true}).click();assert.equal(await page.locator("[data-easy-editing-root]").getAttribute("data-creative-device"),"desktop");
 await page.getByRole("button",{name:"Change layout",exact:true}).click();assert.equal(await studio.getAttribute("data-creative-device"),"desktop");assert.equal(await studio.getByRole("group",{name:"Form purpose",exact:true}).count(),0);await studio.getByRole("button",{name:"Done",exact:true}).click();assert.equal(await page.locator("[data-easy-editing-root]").getAttribute("data-creative-device"),"desktop");
 await page.reload({waitUntil:"domcontentloaded"});await page.getByRole("button",{name:"Change layout",exact:true}).waitFor();assert.equal(await intro.count(),0);
 await page.getByRole("button",{name:"Change layout",exact:true}).click();
 const hub=page.locator(".bio-ps5"),live=hub.locator(".ss-direct-canvas>.bio-studio");
 await live.waitFor({state:"visible"});assert.equal(await page.locator(".bio-studio").count(),1);
 await page.evaluate(()=>{window.__liveNode=document.querySelector(".ss-direct-canvas>.bio-studio");window.__fixtureMarker=1234;});
 const dock=hub.locator(".bio-ps5-dock");
 assert.equal(await dock.locator(":scope > button").count(),4);assert.equal(await dock.getByRole("button",{name:"Enquiries",exact:true}).count(),0);assert.ok(await dock.evaluate(n=>n.scrollWidth<=n.clientWidth+2));
 await dock.getByRole("button",{name:"Settings",exact:true}).click();await hub.getByLabel("WhatsApp number",{exact:true}).fill("9876543210");await hub.getByText("WhatsApp is configured.",{exact:false}).waitFor();const whatsapp=live.locator('[data-section-type="contact_info"] a.bio-button');await whatsapp.waitFor({state:"attached"});assert.equal(new URL(await whatsapp.getAttribute("href")).pathname,"/919876543210");await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 await dock.getByRole("button",{name:"Colours",exact:true}).click();
 for(const [id,p] of Object.entries(BIO_PALETTES)){await hub.getByRole("button",{name:p.label,exact:true}).click();await page.waitForFunction(accent=>document.querySelector(".ss-direct-canvas>.bio-studio")?.style.getPropertyValue("--bio-accent")===accent,p.accent);}
 const last=Object.values(BIO_PALETTES).at(-1),previous=Object.values(BIO_PALETTES).at(-2);
 await dock.getByRole("button",{name:"Undo",exact:true}).click();await page.waitForFunction(accent=>document.querySelector(".ss-direct-canvas>.bio-studio")?.style.getPropertyValue("--bio-accent")===accent,previous.accent);
 await dock.getByRole("button",{name:"Redo",exact:true}).click();await page.waitForFunction(accent=>document.querySelector(".ss-direct-canvas>.bio-studio")?.style.getPropertyValue("--bio-accent")===accent,last.accent);
 await hub.getByRole("button",{name:"Editorial",exact:true}).click();await page.waitForFunction(()=>document.querySelector(".ss-direct-canvas>.bio-studio")?.dataset.bioFont==="editorial");
 await hub.getByRole("button",{name:"Outline",exact:true}).click();await page.waitForFunction(()=>document.querySelector(".ss-direct-canvas>.bio-studio")?.dataset.bioButton==="outline");
 // Reload within the nested Colours panel. Applied draft changes and the route must survive.
 await page.reload({waitUntil:"domcontentloaded"});await hub.locator(".bio-tool-dock").waitFor();
 assert.equal(await live.getAttribute("data-bio-button"),"outline");assert.equal(await live.evaluate(n=>n.style.getPropertyValue("--bio-accent")),last.accent);
 await hub.getByRole("button",{name:"Back",exact:true}).click();await hub.locator(".bio-ps5-home-hint").waitFor();
 await page.goForward({waitUntil:"commit"});await hub.locator(".bio-tool-dock").waitFor();
 assert.equal(await hub.getByRole("button",{name:"Outline",exact:true}).getAttribute("aria-pressed"),"true");
 await page.evaluate(()=>{window.__liveNode=document.querySelector(".ss-direct-canvas>.bio-studio");window.__fixtureMarker=1234;});

 await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 await dock.getByRole("button",{name:"Design",exact:true}).click();
 for(const p of Object.values(BIO_STYLES)){await hub.getByRole("button",{name:new RegExp(p.label)}).click();await page.waitForFunction(expected=>{const node=document.querySelector(".ss-direct-canvas>.bio-studio");return node?.dataset.bioHeader===expected.header&&node.dataset.bioProducts===expected.products&&node.dataset.bioFont===expected.font&&node.dataset.bioButton===expected.button;},p);assert.equal(await live.evaluate(n=>n.style.getPropertyValue("--bio-accent")),last.accent);}
 await hub.locator(".bio-style-rail iframe").first().waitFor({state:"attached"});
 await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 const productSection=live.locator('[data-section-type="products"]');await productSection.locator("h2").click();const rail=hub.getByRole("group",{name:"Products design variations"});await rail.waitFor();await rail.locator('[data-design-id="list"]').click();await page.waitForFunction(()=>document.querySelector(".ss-direct-canvas>.bio-studio").dataset.bioProducts==="list");
 await hub.getByRole("button",{name:"Cancel preview"}).click();await page.waitForFunction(()=>document.querySelector(".ss-direct-canvas>.bio-studio").dataset.bioProducts==="wide");
 await rail.locator('[data-design-id="grid"]').click();await hub.getByRole("button",{name:"Apply layout"}).click();await page.waitForFunction(()=>document.querySelector(".ss-direct-canvas>.bio-studio").dataset.bioProducts==="grid");
 await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 await dock.getByRole("button",{name:"Products",exact:true}).click();const before=await live.locator('[data-section-type="products"] .bio-card').count();
 await hub.getByRole("button",{name:"Add product",exact:true}).click();await hub.getByRole("heading",{name:"Edit product",exact:true}).waitFor();await hub.getByLabel("Title",{exact:true}).fill("Reactive test product");await live.getByText("Reactive test product",{exact:true}).waitFor({state:"attached"});await live.locator("[data-bio-editing=true]").waitFor({state:"attached"});assert.match(await live.locator("[data-bio-editing=true]").innerText(),/Reactive test product/);assert.equal(await live.locator('[data-section-type="products"] .bio-card').count(),before+1);const productLink=live.getByText("Reactive test product",{exact:true}).locator("..").locator("a.bio-button");assert.match(new URL(await productLink.getAttribute("href")).searchParams.get("text"),/Reactive test product/);
 const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=400;c.height=200;const g=c.getContext("2d");g.fillStyle="#d9c0ec";g.fillRect(0,0,200,200);g.fillStyle="#51446c";g.fillRect(200,0,200,200);return c.toDataURL("image/png").split(",")[1];});
 const file={name:"crop-fixture.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")};
 await hub.getByLabel("Product photo",{exact:true}).setInputFiles(file);
 const crop=page.getByRole("dialog",{name:"Adjust photo"});await crop.waitFor();
 await crop.getByRole("button",{name:"Cancel",exact:true}).click();await crop.waitFor({state:"detached"});
 assert.equal(await page.evaluate(()=>window.__cropUpload),undefined);
 await hub.getByLabel("Product photo",{exact:true}).setInputFiles(file);await crop.waitFor();await crop.getByRole("button",{name:"Apply photo"}).waitFor();await crop.getByRole("button",{name:"Rotate 90°"}).click();await crop.getByLabel("Zoom",{exact:true}).fill("1.5");await crop.getByRole("button",{name:"Apply photo"}).click();await crop.waitFor({state:"detached"});await page.waitForFunction(()=>Boolean(window.__cropUpload));
 assert.deepEqual(await page.evaluate(()=>[window.__cropUpload.width,window.__cropUpload.height]),[1200,1200]);
 assert.ok(await page.evaluate(()=>window.__cropUpload.size>0));await live.getByText("Reactive test product",{exact:true}).locator("../..").locator("img").waitFor({state:"attached"});
 
 assert.equal(await page.evaluate(()=>window.__liveNode===document.querySelector(".ss-direct-canvas>.bio-studio")),true,"renderer remounted during customization");
 const canvas=await hub.locator(".ss-direct-canvas").boundingBox(),controls=await hub.locator(".bio-tool-dock").boundingBox();assert.ok(canvas&&controls&&canvas.height>100&&controls.height>100);assert.ok(canvas.y+canvas.height<=controls.y+3,"contextual dock must not obscure live canvas");
 await hub.getByRole("button",{name:"Main screen",exact:true}).click();await hub.locator(".bio-ps5-home-hint").waitFor();assert.equal(await live.getByText("Reactive test product",{exact:true}).count(),1);
 await dock.getByRole("button",{name:"Products",exact:true}).click();await hub.getByRole("button",{name:/Reactive test product/}).click();await hub.getByRole("heading",{name:"Edit product",exact:true}).waitFor();
 await hub.getByRole("button",{name:"Done",exact:true}).click();await hub.waitFor({state:"detached"});assert.equal(await page.locator(".bio-studio").getByText("Reactive test product",{exact:true}).count(),1);assert.equal(await page.locator(".bio-studio").count(),1);assert.equal(await page.evaluate(()=>window.__fixtureMarker),1234,"page reloaded");assert.deepEqual(await page.evaluate(()=>window.__fixture),{saves:0,publishes:0,exits:0});
 const validation=page.locator(".easy-editing__validation");assert.equal(await validation.count(),0,await validation.allTextContents());
 await page.evaluate(()=>{window.__failSave=true;});await page.getByRole("button",{name:"Save changes",exact:true}).click();await page.getByText("Simulated connection failure",{exact:false}).waitFor();assert.equal(await page.evaluate(()=>window.__fixture.saves),0);assert.ok(await page.evaluate(()=>Object.keys(sessionStorage).some(k=>k.startsWith("bringmyweb:bio-recovery:"))));await page.evaluate(()=>{window.__failSave=false;});
 await page.getByRole("button",{name:"Save changes",exact:true}).click();await page.waitForFunction(()=>window.__fixture.saves===1);assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith("bringmyweb:bio-recovery:")).length),0);
 assert.deepEqual(errors,[]);
 console.log("PASS "+viewport.width+"px: all 12 palettes, all 6 styles, fonts, buttons, undo/redo, product editing, Back navigation, actual PS5 covers, section preview/cancel/apply, crop cancel/apply and mock upload, refresh recovery, failed-save retry, direct Main and Done from nested product, single renderer between reloads, explicit save");
 }finally{await context.close();}
 }
 }finally{if(browser)await browser.close();if(server)server.kill();await fs.rm(html,{force:true});await fs.rm(jsx,{force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
