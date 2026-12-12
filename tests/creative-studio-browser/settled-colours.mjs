import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4178/";
mkdirSync("artifacts/settled-colours",{recursive:true});
const browser=await chromium.launch({headless:true});
try {
 for(const template of ["bio","skill"]) for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  const context=await browser.newContext({viewport,reducedMotion:"no-preference"});
  try {
   const page=await context.newPage(),errors=[],external=[];
   page.on("pageerror",e=>errors.push(e.message));
   await context.route("**/*",route=>{const url=route.request().url();if(url.startsWith(origin))return route.continue();external.push(url);return route.abort();});
   await page.goto(origin+"tests/creative-studio-browser/index.html?template="+template);
   await page.locator(".guided-question, .ss-editor-content-action").first().waitFor();
   if(await page.locator(".guided-question").count())await page.getByRole("button",{name:"Skip setup",exact:true}).click();
   await page.locator(".ss-editor-layout-action").click();
   await page.locator('.bio-ps5-dock [data-tool="colours"]').click();
   const panel=page.locator(".bio-tool-dock"),rail=panel.getByRole("group",{name:"Color palettes",exact:true});
   await rail.waitFor();
   const capture=async state=>{
    await page.waitForFunction(()=>{const el=document.querySelector(".bio-tool-dock");return !!el&&Number(getComputedStyle(el).opacity)>=.999&&el.getAnimations().every(a=>a.playState!=="running"&&a.playState!=="pending");});
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    const metrics=await panel.evaluate(el=>{const r=el.getBoundingClientRect();return {opacity:Number(getComputedStyle(el).opacity),x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight};});
    assert.equal(metrics.opacity,1);assert.ok(metrics.width>0&&metrics.height>0&&metrics.x>=-1&&metrics.x+metrics.width<=viewport.width+1&&metrics.y>=-1&&metrics.bottom<=viewport.height+1,"settled panel geometry");
    await page.screenshot({path:"artifacts/settled-colours/"+template+"-"+viewport.width+"-"+state+".png",fullPage:false});
    console.log("SETTLED_COLOURS",template,viewport.width,state,JSON.stringify(metrics));
   };
   await capture("initial");
   const choice=rail.locator('button[aria-pressed="false"]').first();
   await choice.click();
   assert.equal(await panel.getByRole("button",{name:"Apply design",exact:true}).isEnabled(),true);
   await capture("staged");
   await panel.getByRole("button",{name:"Apply design",exact:true}).click();
   assert.equal(await panel.getByRole("button",{name:"Apply design",exact:true}).isDisabled(),true);
   await page.locator(".bio-ps5-done").click();
   await page.getByRole("button",{name:"Save changes",exact:true}).click();
   await page.waitForFunction(()=>window.flowFixture.saves===1);
   assert.deepEqual(errors,[]);
   assert.equal(external.filter(url=>/supabase\.co|razorpay\.com|wa\.me/.test(url)).length,0);
   assert.equal(await page.evaluate(()=>window.flowFixture.publications),0);
   console.log("PASS settled colours",template,viewport.width);
  } finally {await context.close();}
 }
}finally{await browser.close();}
