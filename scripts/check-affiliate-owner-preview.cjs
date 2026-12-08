// Anonymous read-only smoke of the exact READY deployment. No credentials or account mutation.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base="https://bringmyweb-backup-5gge34bnu-black-jee.vercel.app";
(async()=>{
 assert.equal(process.env.GITHUB_ACTIONS,"true");
 const browser=await chromium.launch({headless:true});
 try{
 for(const width of [390,1440]){
  for(const route of ["/","/studio?page=affiliate","/bhavishya"]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
   const page=await context.newPage(),errors=[],writes=[];
   page.on("pageerror",()=>errors.push("pageerror"));
   await context.route("**/*",r=>{
    const q=r.request(),u=new URL(q.url());
    if(!["GET","HEAD","OPTIONS"].includes(q.method())){writes.push(q.method());return r.abort();}
    return u.origin===base?r.continue():r.abort();
   });
   try{
    const response=await page.goto(base+route,{waitUntil:"domcontentloaded",timeout:45000});
    assert.equal(response?.status(),200);
    assert.equal(new URL(page.url()).origin,base);
    if(route==="/bhavishya"){
     await page.locator("#bhavishya-username").waitFor({state:"visible",timeout:25000});
     await page.locator("#bhavishya-password").waitFor({state:"visible",timeout:25000});
    }else{
     await page.locator(".studio-auth-panel").waitFor({state:"visible",timeout:25000});
     assert.equal(await page.locator(".bmw-affiliate,.bhavishya-dashboard,.bmw-template-card").count(),0);
    }
    assert.equal(await page.locator(".bhavishya-dashboard").count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),"horizontal overflow");
    assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
    console.log("PASS",width,route);
   }finally{await context.close();}
  }
 }
 }finally{await browser.close();}
})().catch(e=>{console.error("Preview smoke failed:",e.message.slice(0,300));process.exitCode=1;});
