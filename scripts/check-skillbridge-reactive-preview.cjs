// Disposable local browser fixture; no production access or actual admission submissions.
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),{spawn}=require("node:child_process"),{chromium}=require("playwright");
const base="http://127.0.0.1:4180",html="skillbridge-fixture-test.html",jsx="skillbridge-fixture-test.jsx";
async function main(){
 assert.equal(process.env.GITHUB_ACTIONS,"true");
 let server,browser;
 try{
 await fs.writeFile(html,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/'+jsx+'"></script></body></html>',{flag:"wx"});
 await fs.writeFile(jsx,`import React from "react";import {createRoot} from "react-dom/client";import Editor from "./src/site-studio/editor/EasyEditingTemplateEditor.jsx";import Renderer from "./src/site-studio/packages/skillbridge-education/Template.jsx";import manifest from "./src/site-studio/packages/skillbridge-education/schema.json";import initialDocument from "./src/site-studio/packages/skillbridge-education/default-data.json";import {bioRecoveryScope,readBioRecovery,bioTabStorage} from "./src/site-studio/packages/bio-studio/draft-recovery.js";import {validateSiteDocument} from "./src/site-studio/schema/validate-site-document.js";const scope=bioRecoveryScope("skill-owner","skill-site","skill-draft"),recovery=readBioRecovery(bioTabStorage(),scope,1,initialDocument,d=>validateSiteDocument(d,manifest).length===0);window.__saves=0;createRoot(document.getElementById("root")).render(<Editor manifest={manifest} Renderer={Renderer} templateName="SkillBridge" initialDocument={initialDocument} recoveryScope={scope} recoveryRevision={1} recoveredDocument={recovery.document} recoveryStatus={recovery.status} onSave={async document=>{window.__saves++;return {ok:true,document}}} onPublish={async()=>{throw Error("Fixture must not publish")}} onExit={()=>{}} onDirtyChange={()=>{}}/>);`,{flag:"wx"});
 server=spawn(process.execPath,["node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","4180","--strictPort","--base","/"],{stdio:["ignore","pipe","pipe"]});
 let log="";server.stdout.on("data",d=>log+=d);server.stderr.on("data",d=>log+=d);
 for(let i=0;i<100;i++){try{if((await fetch(base+"/"+html)).ok)break;}catch{}if(i===99)throw Error("Fixture server unavailable "+log.slice(-1000));await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true});const {SKILL_PALETTES,SKILL_STYLES}=await import("../src/site-studio/packages/skillbridge-education/design-presets.js");
 for(const viewport of [{width:360,height:740},{width:390,height:844},{width:1440,height:900}]){
 const ctx=await browser.newContext({viewport,isMobile:viewport.width<=760,hasTouch:viewport.width<=760,serviceWorkers:"block"});try{
 await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/"+html,{waitUntil:"domcontentloaded"});await page.getByRole("button",{name:"Change layout",exact:true}).click();
 const hub=page.locator(".skillbridge-ps5"),live=hub.locator(".ss-direct-canvas>.skillbridge-template"),dock=hub.locator(".bio-ps5-dock");await live.waitFor();assert.equal(await page.locator(".skillbridge-template").count(),1);assert.equal(await dock.locator(":scope > button").count(),4);
 await dock.getByRole("button",{name:"Colours",exact:true}).click();
 for(const [id,p] of Object.entries(SKILL_PALETTES)){await hub.getByRole("button",{name:p.label,exact:true}).click();await page.waitForFunction(id=>document.querySelector(".ss-direct-canvas>.skillbridge-template")?.dataset.skillPalette===id,id);}
 await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 await dock.getByRole("button",{name:"Design",exact:true}).click();
 for(const [id,p] of Object.entries(SKILL_STYLES)){await hub.getByRole("button",{name:new RegExp(p.label)}).click();await page.waitForFunction(expected=>Object.entries(expected).every(([type,variant])=>document.querySelector(".ss-direct-canvas [data-section-type='"+type+"']")?.dataset.layoutVariant===variant),p.layouts);}
 await hub.locator(".bio-style-rail iframe").first().waitFor({state:"attached"});await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 await dock.getByRole("button",{name:"Courses",exact:true}).click();await hub.getByRole("button",{name:"Add course",exact:true}).click();await hub.getByLabel("Course name",{exact:true}).fill("Applied course test");await live.getByText("Applied course test",{exact:true}).waitFor({state:"attached"});
 await page.reload({waitUntil:"domcontentloaded"});await hub.getByRole("heading",{name:"Edit course",exact:true}).waitFor();assert.equal(await hub.getByLabel("Course name",{exact:true}).inputValue(),"Applied course test");assert.equal(await live.getAttribute("data-skill-palette"),"graphite");
 await page.goBack({waitUntil:"commit"});await hub.getByRole("button",{name:"Add course",exact:true}).waitFor();await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 const hero=live.locator('[data-section-type="hero"]');await hero.locator("h1").click();const rail=hub.getByRole("group",{name:"Hero design variations"});await rail.waitFor();await rail.locator('[data-design-id="split-screen"]').click();await page.waitForFunction(()=>document.querySelector(".ss-direct-canvas [data-section-type=hero]")?.dataset.layoutVariant==="split-screen");await hub.getByRole("button",{name:"Apply layout"}).click();await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 const admission=live.locator('[data-section-type="enquiry_form"]');await admission.locator("h2").click();const forms=hub.getByRole("group",{name:"Enquiry form design variations"});await forms.waitFor();
 for(const style of ["minimal","modern","elegant","creative","corporate"]){await hub.getByRole("group",{name:"Admission form styles"}).getByRole("button",{name:new RegExp("^"+style+"$","i"),exact:false}).click();assert.equal(await admission.getAttribute("data-form-style"),style);}
 for(const variant of ["split-consultation","centered-card","guided-form-card","compact-inline-bar"]){const choice=forms.locator('[data-design-id="'+variant+'"]');await choice.click();await page.waitForFunction(v=>document.querySelector('.ss-direct-canvas [data-section-type="enquiry_form"]')?.dataset.layoutVariant===v,variant);const apply=hub.getByRole("button",{name:"Apply layout",exact:true});if(await apply.isEnabled())await apply.click();assert.ok(await admission.locator("button[type=submit]").isDisabled());}
 await page.goBack({waitUntil:"commit"});await hub.locator(".bio-ps5-home-hint").waitFor();
 assert.ok(await live.locator('[data-section-type="enquiry_form"] form').count());assert.ok(await live.locator('[data-section-type="enquiry_form"] button[type=submit]').isDisabled());assert.ok(await live.evaluate(n=>n.scrollWidth<=n.clientWidth+2));
 await page.goBack({waitUntil:"commit"});await hub.waitFor({state:"detached"});const validation=page.locator(".easy-editing__validation");assert.equal(await validation.count(),0,await validation.allTextContents());await page.getByRole("button",{name:"Save changes",exact:true}).click();await page.waitForFunction(()=>window.__saves===1);assert.deepEqual(errors,[]);
 console.log("PASS SkillBridge "+viewport.width+"px: six palettes, four academy styles, actual layout covers, course editing, refresh recovery, Back, layout apply, all four admission layouts and five form styles, disabled preview admissions and save");
 }finally{await ctx.close();}
 }
 }finally{if(browser)await browser.close();if(server)server.kill();await fs.rm(html,{force:true});await fs.rm(jsx,{force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
