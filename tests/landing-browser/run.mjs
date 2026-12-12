import assert from "node:assert/strict";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4178";
const rows=["tpl_biostudio_v1","tpl_skillbridge_education_v1"].map(package_id=>({package_id,package_version:"1.0.0",schema_version:1,is_active:true}));
const browser=await chromium.launch({headless:true});
let cases=0;
try{
 for(const [width,height] of [[320,640],[390,844],[768,1024],[1440,900]]){
  for(const colorScheme of ["light","dark"]){
   const context=await browser.newContext({viewport:{width,height},colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
   const errors=[],forbidden=[],reads=[];
   await context.route("**/*",async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===origin)return route.continue();
    if(url.hostname==="vctyqqzedytovfsayqae.supabase.co"&&url.pathname==="/rest/v1/site_package_releases"&&req.method()==="GET"){
     reads.push(url.pathname);
     return route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(rows)});
    }
    if(url.hostname==="vctyqqzedytovfsayqae.supabase.co"&&url.pathname==="/rest/v1/site_package_releases"&&req.method()==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-methods":"GET, OPTIONS","access-control-allow-headers":req.headers()["access-control-request-headers"]||"authorization,apikey,x-client-info,content-type"}});
    if(req.resourceType()==="image"||req.resourceType()==="font"||req.resourceType()==="stylesheet")return route.abort();
    forbidden.push(req.method()+" "+url.origin+url.pathname);return route.abort();
   });
   const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
   await page.goto(origin,{waitUntil:"domcontentloaded"});
   await page.locator(".bh h1").waitFor({state:"visible"});
   await page.locator(".bh-featured-card").first().waitFor({state:"visible"});
   assert.equal(await page.locator(".bh-featured-card").count(),2);
   const style=await page.locator(".bh h1").evaluate(el=>({ink:getComputedStyle(el).color,accent:getComputedStyle(el.querySelector("em")).color,fill:getComputedStyle(el.querySelector("em")).webkitTextFillColor}));
   assert.deepEqual(style,{ink:"rgb(15, 23, 42)",accent:"rgb(67, 56, 202)",fill:"rgb(67, 56, 202)"});
   const cta=await page.locator(".bh-main-cta").boundingBox();assert.ok(cta&&cta.height>=44);
   if(width>=390)assert.ok(cta.y+cta.height<=height+1,"CTA below initial viewport "+width+" "+colorScheme+" "+JSON.stringify(cta));
   async function fit(label){const m=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(m.scroll<=m.w+1,label+" horizontal overflow "+JSON.stringify(m));}
   await fit("initial "+width);
   await page.getByRole("button",{name:"Try a WhatsApp enquiry"}).click();
   assert.equal(await page.locator(".bh-demo-inbox").count(),0);
   assert.match(await page.locator(".bh-demo-message").innerText(),/Not sent/);
   await page.getByRole("button",{name:/I teach or coach/}).click();
   assert.equal(await page.locator(".bh-demo-count").innerText(),"0");
   await page.getByRole("button",{name:"Try a course enquiry"}).click();
   assert.equal(await page.locator(".bh-demo-count").innerText(),"1");
   await page.getByRole("button",{name:"View customer details"}).click();
   assert.match(await page.locator(".bh-demo-detail-list").innerText(),/priya@example.com/);
   await page.getByRole("button",{name:"Mobile",exact:true}).click();
   await page.getByRole("button",{name:"Petrol & Platinum",exact:true}).click();
   assert.equal(await page.locator(".bh-demo-count").innerText(),"1");
   assert.match(await page.locator(".bh-demo-site").getAttribute("class"),/is-mobile/);
   assert.match(await page.locator(".bh-main-cta").getAttribute("href"),/tpl_skillbridge_education_v1/);
   await page.locator(".bh-demo-banner img").waitFor({state:"visible"});
   await page.waitForFunction(()=>document.querySelector(".bh-demo-banner img")?.getAttribute("src")?.startsWith("/sample-content/"));
   await fit("expanded "+width);
   await page.getByRole("button",{name:"Reset demonstration"}).click();
   assert.equal(await page.locator(".bh-demo-count").innerText(),"0");
   assert.equal(await page.locator(".bh-demo-detail-list").count(),0);
   await page.locator(".bh-free summary").click();
   assert.match(await page.locator(".bh-free details").innerText(),/A personal domain is not included/);
   assert.equal(await page.locator(".bh-free details").getAttribute("open"),"");
   await fit("terms "+width);
   assert.deepEqual(errors,[]);assert.deepEqual(forbidden,[]);assert.ok(reads.length>=1);
   await context.close();cases++;console.log("PASS built landing "+width+"x"+height+" "+colorScheme+" — layout, contrast, sample state, fallback and synthetic release read");
  }
 }
 console.log("PASS "+cases+"/8 Chromium viewport/theme cases; all external requests intercepted; no deployment");
}finally{await browser.close();}
