import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
mkdirSync("landing-screenshots",{recursive:true});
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
   const typography=await page.evaluate(()=>{
    const read=s=>{const el=document.querySelector(s),c=getComputedStyle(el);return {fontSize:parseFloat(c.fontSize),lineHeight:parseFloat(c.lineHeight),weight:c.fontWeight,family:c.fontFamily}};
    return {hero:read(".bh h1"),lead:read(".bh-lead"),section:read(".bh-featured-heading h2"),card:read(".bh-value-item h3"),description:read(".bh-value-item p"),cta:read(".bh-main-cta"),benefits:[...document.querySelectorAll(".bh-value-item p")].map(el=>({height:el.getBoundingClientRect().height,lineHeight:parseFloat(getComputedStyle(el).lineHeight)}))};
   });
   const phone=width<=620;
   assert.equal(typography.hero.fontSize,phone?28:width<=1000?34:40);
   assert.equal(typography.section.fontSize,phone?22:28);
   assert.equal(typography.card.fontSize,phone?16:18);
   assert.equal(typography.description.fontSize,phone?14:16);
   assert.equal(typography.cta.fontSize,phone?15:16);
   assert.equal(typography.hero.weight,"650");
   assert.equal(typography.card.weight,"600");
   assert.match(typography.hero.family,/system-ui/);
   assert.equal(typography.benefits.length,4);
   for(const b of typography.benefits)assert.ok(b.height<=b.lineHeight*2+1,"Benefit exceeds two lines: "+JSON.stringify(b));
   console.log("COMPUTED TYPE "+width+" "+colorScheme+" "+JSON.stringify(typography));

   const geometry=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};return {hero:rect(".bh-hero-copy"),heading:rect(".bh h1"),cta:rect(".bh-main-cta"),value:rect(".bh-value"),featured:rect(".bh-featured"),demo:rect(".bh-interactive"),public:rect(".bh-public-preview"),dashboard:rect(".bh-demo-dashboard"),nav:document.querySelectorAll(".bh nav a").length};});
   assert.equal(geometry.nav,2);
   if(width===390){assert.ok(geometry.value.y+geometry.value.h<=740,"All four benefits should fit near the first screen");assert.ok(geometry.featured.y<height,"Featured section should begin in the first mobile viewport");}
   if(width===1440){const controls=await page.locator(".bh-demo-controls").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);assert.equal(controls,2);}
   console.log("PROPORTIONS "+width+" "+colorScheme+" "+JSON.stringify({benefitsBottom:Math.round(geometry.value.y+geometry.value.h),featuredTop:Math.round(geometry.featured.y),ctaTop:Math.round(geometry.cta.y)}));
   assert.ok(Math.abs(geometry.heading.x+geometry.heading.w/2-width/2)<3,"Hero not centered");
   assert.ok(geometry.cta.y<geometry.value.y&&geometry.value.y<geometry.featured.y&&geometry.featured.y<geometry.demo.y,"Incorrect section order");
   if(width>760)assert.ok(Math.abs(geometry.public.y-geometry.dashboard.y)<2&&geometry.dashboard.x>geometry.public.x,"Desktop dashboard must be beside public website");
   else assert.ok(geometry.dashboard.y>geometry.public.y,"Mobile dashboard must follow public website");
   assert.equal(await page.locator(".bh-featured-cover").count(),2);
   const sampleLayout=await page.evaluate(()=>{
    const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
    return {cover:rect(".bh-featured-cover"),info:rect(".bh-featured-info"),action:rect(".bh-demo-action"),collection:rect(".bh-collection-head"),photo:rect(".bh-demo-banner .bh-sample-photo"),copy:rect(".bh-demo-banner-copy"),status:rect(".bh-access-stages li>strong"),term:rect(".bh-access-stages li h3")};
   });
   assert.ok(sampleLayout.action.y<sampleLayout.collection.y,"Sample contact must appear before the catalogue");
   assert.ok(sampleLayout.photo.w>0&&sampleLayout.photo.x>=sampleLayout.copy.x+sampleLayout.copy.w-1,"Sample photograph and text must not overlap");
   assert.ok(Math.abs(sampleLayout.status.y-sampleLayout.term.y)<5,"Access status must align with its heading");
   if(width<=620)assert.ok(sampleLayout.info.x>sampleLayout.cover.x&&Math.abs(sampleLayout.info.y-sampleLayout.cover.y)<2,"Mobile template cards must use readable horizontal rows");
   console.log("PASS final conversion layout "+width+" "+colorScheme+" "+JSON.stringify(sampleLayout));
   if(colorScheme==="light"&&(width===390||width===1440)){
    await page.locator(".bh-featured-cover").first().waitFor({state:"visible"});
    await page.screenshot({path:"landing-screenshots/"+width+"-initial.png",fullPage:true,animations:"disabled"});
    const shot=await page.screenshot({type:"jpeg",quality:42,animations:"disabled"});
    const encoded=shot.toString("base64");for(let i=0;i<encoded.length;i+=3500)console.log("VISUAL "+width+"-initial "+(i/3500)+" "+encoded.slice(i,i+3500));
   }
   const keyboard=await page.evaluate(()=>{document.activeElement?.blur();return document.querySelector(".bh").getAttribute("class");});
   assert.equal(keyboard,"bh");
   await page.keyboard.press("Tab");
   const focus=await page.evaluate(()=>({inLanding:document.activeElement?.closest(".bh")!==null,outline:getComputedStyle(document.activeElement).outlineStyle}));
   assert.ok(focus.inLanding&&focus.outline!=="none","Keyboard focus must be visible");
   const initialTiming=await page.evaluate(()=>{const n=performance.getEntriesByType("navigation")[0];return {domContentLoadedMs:Math.round(n?.domContentLoadedEventEnd||0),transferBytes:Math.round(n?.transferSize||0)};});
   console.log("Local navigation metrics "+width+" "+colorScheme+" "+JSON.stringify(initialTiming));
   await page.getByRole("button",{name:"Try a WhatsApp enquiry"}).click();
   assert.equal(await page.locator(".bh-demo-inbox").count(),0);
   assert.match(await page.locator(".bh-demo-message").innerText(),/Not sent/);
   await page.getByRole("button",{name:/I teach or coach/}).click();
   assert.equal(await page.locator(".bh-demo-count").innerText(),"0");
   const enquiryButton=page.getByRole("button",{name:"Try a course enquiry"});
   await enquiryButton.focus();await page.keyboard.press("Enter");
   assert.equal(await page.locator(".bh-demo-count").innerText(),"1");
   await page.getByRole("button",{name:"View customer details"}).click();
   assert.match(await page.locator(".bh-demo-detail-list").innerText(),/priya@example.com/);
   const labels=await page.locator(".bh-demo-detail-list dt").evaluateAll(els=>els.map(el=>{const range=document.createRange();range.selectNodeContents(el);return {label:el.textContent,lines:range.getClientRects().length};}));
   assert.equal(labels.length,4);
   for(const label of labels)assert.equal(label.lines,1,"Broken detail label: "+label.label);
   const steps=await page.locator(".bh-steps article p").evaluateAll(els=>els.map(el=>({height:el.getBoundingClientRect().height,lineHeight:parseFloat(getComputedStyle(el).lineHeight)})));
   if(width<=620){assert.equal(steps.length,3);for(const step of steps)assert.ok(step.height<=step.lineHeight*2+1,"Mobile step copy exceeds two lines");}
   console.log("PASS readable detail labels and mobile step copy "+width);
   if(colorScheme==="light"&&(width===390||width===1440)){
    await page.locator(".bh-interactive").screenshot({path:"landing-screenshots/"+width+"-connected.png",animations:"disabled"});
    const shot=await page.locator(".bh-interactive").screenshot({type:"jpeg",quality:42,animations:"disabled"});
    const encoded=shot.toString("base64");for(let i=0;i<encoded.length;i+=3500)console.log("VISUAL "+width+"-connected "+(i/3500)+" "+encoded.slice(i,i+3500));
   }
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
 // Real DOM fail-closed verification of a mismatched or unavailable release catalogue.
 for(const scenario of ["mismatch","denied"]){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
  const forbidden=[],errors=[];let reads=0;
  await context.route("**/*",async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin)return route.continue();
   if(url.hostname==="vctyqqzedytovfsayqae.supabase.co"&&url.pathname==="/rest/v1/site_package_releases"){
    const cors={"access-control-allow-origin":"*","access-control-allow-methods":"GET, OPTIONS","access-control-allow-headers":req.headers()["access-control-request-headers"]||"authorization,apikey,x-client-info,content-type"};
    if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:cors});
    if(req.method()==="GET"){reads++;return route.fulfill({status:scenario==="denied"?403:200,contentType:"application/json",headers:cors,body:JSON.stringify(scenario==="denied"?{message:"synthetic denied"}:rows.map(r=>({...r,schema_version:999}))) });}
   }
   if(["image","font","stylesheet"].includes(req.resourceType()))return route.abort();
   forbidden.push(req.method()+" "+url.pathname);return route.abort();
  });
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
  const response=page.waitForResponse(r=>r.url().includes("/rest/v1/site_package_releases")&&r.request().method()==="GET");
  await page.goto(origin,{waitUntil:"domcontentloaded"});
  await response;
  await page.locator(".bh-main-cta").waitFor({state:"visible"});
  await page.getByRole("button",{name:/I teach or coach/}).click();
  await page.getByRole("button",{name:"Try a course enquiry"}).click();
  assert.equal(await page.locator(".bh-demo-count").innerText(),"1");
  assert.equal(await page.locator(".bh-featured-card").count(),0);
  assert.match(await page.locator(".bh-main-cta").getAttribute("href"),/tpl_skillbridge_education_v1/);
  assert.deepEqual(errors,[]);assert.deepEqual(forbidden,[]);assert.ok(reads>=1);
  await context.close();console.log("PASS featured catalogue "+scenario+" — fails closed, sample and signup remain usable");
 }
 console.log("PASS 2/2 additional catalogue failure scenarios");
}finally{await browser.close();}
