// Evidence-only extension; run once within approved combined validation.
// Reuse the existing network-isolated synthetic owner fixture. No hosted actions.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const base=process.env.OWNER_FIXTURE_ORIGIN||"http://127.0.0.1:4178";
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const browser=await chromium.launch({headless:true});
await mkdir("artifacts/owner-settled",{recursive:true});
try{
 for(const [width,height] of [[320,900],[390,900],[1440,900],[844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",reducedMotion:"no-preference"});
  const blocked=[],errors=[];
  await ctx.route("**/*",route=>{const req=route.request();if(new URL(req.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(req.method())){blocked.push(req.method());return route.abort();}return route.continue();});
  try{
   const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/tests/owner-perfection-browser/support.html");
   const nav=page.locator(".bhavishya-nav");
   const panel=page.getByRole("region",{name:"Dashboard notifications"});
   const bell=page.getByRole("button",{name:/^Notifications,/});
   const capture=async name=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"document overflow: "+name);
    await page.screenshot({path:"artifacts/owner-settled/"+name+"-"+width+"x"+height+".png",fullPage:true});
   };
   async function settled(name){
    await panel.waitFor();
    await page.waitForFunction(()=>{
     const el=document.querySelector(".bhavishya-notification-panel");if(!el)return false;
     const rect=el.getBoundingClientRect();
     return Number(getComputedStyle(el).opacity)>=.999 &&
       el.getAnimations().every(a=>a.playState!=="running"&&a.playState!=="pending") &&
       rect.left>=-2&&rect.right<=innerWidth+2&&rect.width>0;
    },null,{timeout:10000});
    await panel.getByRole("button",{name:"Refresh",exact:true}).waitFor();
    await capture(name);
   }
   await nav.getByRole("button",{name:"Support inbox",exact:true}).click();
   await page.getByRole("heading",{name:"Verify to access private support"}).waitFor();
   await bell.click();await panel.getByText("Private support · verification required",{exact:true}).waitFor();
   assert.equal(await panel.getByText("Synthetic private ticket",{exact:true}).count(),0);
   await settled("locked-notifications");
   await panel.getByRole("button",{name:"Close notifications"}).click();
   for(const label of ["Pricing","Payment verification","Growth Studio"]){
    await nav.getByRole("button",{name:label,exact:true}).click();
    await page.getByRole("heading",{name:"Verify to access financial controls"}).waitFor();
    await capture("financial-gate-"+label.toLowerCase().replaceAll(" ","-"));
   }
   await nav.getByRole("button",{name:"System health",exact:true}).click();
   await page.getByRole("heading",{name:"System health",exact:true}).waitFor();
   await page.getByText("Connected",{exact:true}).waitFor();
   const before=await page.evaluate(()=>window.ownerSupportFixture.calls.filter(x=>x.name==="admin_list_site_entitlement_monitor").length);
   await page.getByRole("button",{name:"Refresh service check"}).click();
   await page.waitForFunction(n=>window.ownerSupportFixture.calls.filter(x=>x.name==="admin_list_site_entitlement_monitor").length>n,before);
   await capture("health");
   await nav.getByRole("button",{name:"Security",exact:true}).click();
   await page.getByRole("button",{name:"Verify session",exact:true}).click();
   await page.getByLabel("Six-digit authenticator code").fill("123456");
   await page.getByRole("button",{name:"Verify authenticator",exact:true}).click();
   await page.getByText("MFA verified for this session",{exact:true}).waitFor();
   await nav.getByRole("button",{name:"Support inbox",exact:true}).click();
   await page.getByRole("button",{name:/Synthetic private ticket/}).waitFor();
   await bell.click();await panel.getByText("Synthetic private ticket",{exact:true}).waitFor();
   await settled("verified-notifications");
   await panel.getByRole("button",{name:"Close notifications"}).click();
   await page.evaluate(()=>window.ownerSupportFixture.downgrade());
   await page.getByRole("heading",{name:"Verify to access private support"}).waitFor();
   await bell.click();await panel.getByText("Private support · verification required",{exact:true}).waitFor();
   assert.equal(await panel.getByText("Synthetic private ticket",{exact:true}).count(),0);
   await settled("downgraded-notifications");
   await panel.getByRole("button",{name:"Close notifications"}).click();
   await page.getByRole("button",{name:"Sign out",exact:true}).click();
   await nav.waitFor({state:"detached"});
   assert.equal(await page.getByText("Synthetic private ticket",{exact:true}).count(),0);
   const stats=await page.evaluate(()=>({denied:window.ownerSupportFixture.denied,unexpected:window.ownerSupportFixture.unexpected}));
   assert.equal(stats.denied,0);assert.deepEqual(stats.unexpected,[]);
   assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
   console.log("PASS",width,height,"settled locked/verified/downgraded notifications, financial gates, health refresh, signout");
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
