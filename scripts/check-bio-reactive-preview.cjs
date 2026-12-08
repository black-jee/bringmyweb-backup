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
 await fs.writeFile(jsx,`import React from "react";import {createRoot} from "react-dom/client";import Editor from "./src/site-studio/editor/EasyEditingTemplateEditor.jsx";import Renderer from "./src/site-studio/packages/bio-studio/Template.jsx";import manifest from "./src/site-studio/packages/bio-studio/schema.json";import initialDocument from "./src/site-studio/packages/bio-studio/default-data.json";window.__fixture={saves:0,publishes:0,exits:0};createRoot(document.getElementById("root")).render(<Editor manifest={manifest} Renderer={Renderer} templateName="BioStudio" initialDocument={initialDocument} onSave={async document=>{window.__fixture.saves++;return {ok:true,document}}} onPublish={async()=>{window.__fixture.publishes++}} onExit={()=>{window.__fixture.exits++}} onDirtyChange={()=>{}} onLoadBioEnquiries={async()=>[]}/>);`,{flag:"wx"});
 server=spawn(process.execPath,["node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","4179","--strictPort","--base","/"],{stdio:["ignore","pipe","pipe"]});
 let startup="";server.stdout.on("data",d=>startup+=d);server.stderr.on("data",d=>startup+=d);
 for(let attempt=0;attempt<100;attempt++){try{if((await fetch(base+"/"+html)).ok)break;}catch{}if(attempt===99)throw Error("Fixture server unavailable: "+startup.slice(-1000));await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true});
 const {BIO_PALETTES,BIO_STYLES}=await import("../src/site-studio/packages/bio-studio/design-presets.js");
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390,serviceWorkers:"block"});
 try{
 await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/"+html,{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Change layout",exact:true}).click();
 const hub=page.locator(".bio-customize"),live=hub.locator(".bio-live-render .bio-studio");
 await live.waitFor({state:"visible"});
 assert.equal(await page.locator(".bio-studio").count(),1);
 await page.evaluate(()=>{window.__liveNode=document.querySelector(".bio-live-render .bio-studio");window.__fixtureMarker=1234;});
 await hub.getByRole("button",{name:/Colours Palettes and typography/}).click();
 for(const [id,p] of Object.entries(BIO_PALETTES)){
   await hub.getByRole("button",{name:p.label,exact:true}).click();
   await page.waitForFunction(accent=>document.querySelector(".bio-live-render .bio-studio")?.style.getPropertyValue("--bio-accent")===accent,p.accent);
 }
 const last=Object.values(BIO_PALETTES).at(-1),previous=Object.values(BIO_PALETTES).at(-2);
 await hub.getByRole("button",{name:"Undo",exact:true}).click();await page.waitForFunction(accent=>document.querySelector(".bio-live-render .bio-studio")?.style.getPropertyValue("--bio-accent")===accent,previous.accent);
 await hub.getByRole("button",{name:"Redo",exact:true}).click();await page.waitForFunction(accent=>document.querySelector(".bio-live-render .bio-studio")?.style.getPropertyValue("--bio-accent")===accent,last.accent);
 await hub.getByRole("button",{name:"Editorial",exact:true}).click();await page.waitForFunction(()=>document.querySelector(".bio-live-render .bio-studio")?.dataset.bioFont==="editorial");
 await hub.getByRole("button",{name:"Outline",exact:true}).click();await page.waitForFunction(()=>document.querySelector(".bio-live-render .bio-studio")?.dataset.bioButton==="outline");
 await page.goBack({waitUntil:"commit"});await hub.getByRole("heading",{name:"Make it yours"}).waitFor();
 await hub.getByRole("button",{name:/Design Choose a complete look/}).click();
 for(const p of Object.values(BIO_STYLES)){
  await hub.getByRole("button",{name:p.label,exact:true}).click();
  await page.waitForFunction(expected=>{const node=document.querySelector(".bio-live-render .bio-studio");return node?.dataset.bioHeader===expected.header&&node.dataset.bioProducts===expected.products&&node.dataset.bioFont===expected.font&&node.dataset.bioButton===expected.button;},p);
  assert.equal(await live.evaluate(n=>n.style.getPropertyValue("--bio-accent")),last.accent);
 }
 assert.equal(await page.evaluate(()=>window.__liveNode===document.querySelector(".bio-live-render .bio-studio")),true,"renderer remounted during customization");
 await hub.getByRole("button",{name:"Back",exact:true}).click();await hub.getByRole("heading",{name:"Make it yours"}).waitFor();
 await hub.getByRole("button",{name:/Products Manage your collection/}).click();
 const before=await live.locator('[data-section-type="products"] .bio-card').count();
 await hub.getByRole("button",{name:"Add product",exact:true}).click();await hub.getByRole("heading",{name:"Edit product",exact:true}).waitFor();
 await hub.getByLabel("Title",{exact:true}).fill("Reactive test product");
 await live.getByText("Reactive test product",{exact:true}).waitFor({state:"attached"});
 assert.equal(await live.locator('[data-section-type="products"] .bio-card').count(),before+1);
 assert.equal(await page.evaluate(()=>window.__liveNode===document.querySelector(".bio-live-render .bio-studio")),true);
 const bounds=await page.locator(".bio-live-region").boundingBox(),controls=await page.locator(".bio-customize-body").boundingBox();
 assert.ok(bounds&&controls&&bounds.height>100&&controls.height>100,"preview and controls need visible space");
 if(viewport.width===390)assert.ok(bounds.y+bounds.height<=controls.y+2,"mobile should stack preview above controls");
 else assert.ok(bounds.x+bounds.width<=controls.x+2,"desktop should display side-by-side");
 await page.goBack({waitUntil:"commit"});await hub.getByRole("heading",{name:"Your products",exact:true}).waitFor();
 await page.goBack({waitUntil:"commit"});await hub.getByRole("heading",{name:"Make it yours"}).waitFor();
 await page.goBack({waitUntil:"commit"});await hub.waitFor({state:"detached"});
 assert.equal(await page.locator(".bio-studio").count(),1);
 assert.equal(await page.evaluate(()=>window.__fixtureMarker),1234,"page reloaded");
 assert.deepEqual(await page.evaluate(()=>window.__fixture),{saves:0,publishes:0,exits:0});
 await page.getByRole("button",{name:"Save changes",exact:true}).click();await page.waitForFunction(()=>window.__fixture.saves===1);
 assert.deepEqual(errors,[]);
 console.log("PASS "+viewport.width+"px: all 12 palettes, all 6 styles, fonts, buttons, undo/redo, product editing, Back navigation, single renderer, no reload, explicit save");
 }finally{await context.close();}
 }
 }finally{if(browser)await browser.close();if(server)server.kill();await fs.rm(html,{force:true});await fs.rm(jsx,{force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
