import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
try{
 for(const template of ["bio","skill"])for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport});const page=await context.newPage(),errors=[],network=[];
  page.on("pageerror",e=>errors.push(e.message));
  await context.route("**/*",route=>{const url=route.request().url();if(url.startsWith("http://127.0.0.1:4178/"))return route.continue();network.push(url);return route.abort();});
  await page.goto("http://127.0.0.1:4178/tests/creative-studio-browser/index.html?template="+template);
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
}finally{await browser.close();}
