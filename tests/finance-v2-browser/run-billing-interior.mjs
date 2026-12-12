import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
await mkdir("test-results/publishing-pass",{recursive:true});
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:width===390?844:900},serviceWorkers:"block"}),page=await context.newPage(),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",route=>new URL(route.request().url()).origin===base&&["GET","HEAD","OPTIONS"].includes(route.request().method())?route.continue():route.abort());
 for(const [name,query,heading] of [["renewal","mode=renewal&required=0","Choose a renewal plan"],["extension","mode=extension&required=0","Extend publishing validity"],["existing-order","mode=renewal&existing=1&required=0","Existing order"]]){
  await page.goto(base+"/tests/finance-v2-browser/identity.html?"+query);
  if(name==="extension")await page.getByRole("button",{name:"Extend publishing validity",exact:true}).click();
  await page.getByRole("heading",{name:heading,exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  assert.equal(await page.evaluate(()=>window.identityFixture.reservations.length),0);
  assert.equal(await page.evaluate(()=>window.identityFixture.provider.length),0);
  await page.screenshot({path:"test-results/publishing-pass/"+name+"-"+width+".png",fullPage:true,animations:"disabled"});
 }
 assert.deepEqual(errors,[]);await context.close();console.log("PASS",width,"renewal, extension and existing order visual acceptance");
}}finally{await browser.close();}
