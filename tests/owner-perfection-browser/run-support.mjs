import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
await mkdir("artifacts/owner-acceptance",{recursive:true});
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),external=[];
 await context.route("**/*",route=>{const req=route.request();if(new URL(req.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(req.method())){external.push(req.method());return route.abort();}return route.continue();});
 try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 const go=role=>page.goto(base+"/tests/owner-perfection-browser/support.html"+(role?"?role="+role:""));
 const capture=async name=>{
  await page.screenshot({path:"artifacts/owner-acceptance/"+name+"-"+width+".png",fullPage:true});
  const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,route:document.body.classList.contains("bhavishya-dashboard-route"),overflow:[...document.querySelectorAll("body *")].filter(el=>{const r=el.getBoundingClientRect();return r.right>innerWidth+2&&!el.closest(".bhavishya-nav");}).slice(0,12).map(el=>({tag:el.tagName,cls:String(el.className),right:Math.round(el.getBoundingClientRect().right)}))}));
  assert.equal(geometry.route,true,"actual owner route styling required");
  assert.ok(geometry.scroll<=geometry.width+2,"horizontal overflow: "+name+" "+JSON.stringify(geometry));
 };
 await go("customer");await page.getByRole("heading",{name:"Private access only"}).waitFor();assert.equal(await page.evaluate(()=>window.ownerSupportFixture.calls.length),0);
 await go();await page.getByRole("button",{name:"Support inbox",exact:true}).click();
 await page.getByRole("heading",{name:"Verify to access private support"}).waitFor();
 assert.equal(await page.getByText("Synthetic private ticket",{exact:true}).count(),0);await capture("support-aal1");
 await page.getByRole("button",{name:/^Notifications,/}).click();await page.getByText("Private support · verification required",{exact:true}).waitFor();assert.equal(await page.getByText("Synthetic private ticket",{exact:true}).count(),0);await capture("support-locked-notifications");await page.getByRole("button",{name:"Close notifications"}).click();
 await page.getByRole("button",{name:"Reviews",exact:true}).click();await page.getByRole("heading",{name:"Verify to access private support"}).waitFor();await capture("support-locked-feedback");
 assert.equal(await page.evaluate(()=>window.ownerSupportFixture.denied),0);
 await page.getByRole("button",{name:"Open security settings",exact:true}).click();await page.getByRole("button",{name:"Verify session",exact:true}).click();
 await page.getByLabel("Six-digit authenticator code").fill("123456");await page.getByRole("button",{name:"Verify authenticator",exact:true}).click();
 await page.getByText("MFA verified for this session",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Support inbox",exact:true}).click();
 await page.getByRole("button",{name:/Synthetic private ticket/}).click();await page.getByText("Synthetic private message",{exact:true}).waitFor();
 await page.getByLabel("Ticket status").selectOption("all");await page.getByLabel("Update status").selectOption("in_progress");await page.waitForFunction(()=>{const b=[...document.querySelectorAll("button")].find(x=>x.textContent==="Refresh inbox");return b&&!b.disabled;});
 await page.getByLabel("Add internal note").fill("Synthetic internal note");await page.getByRole("button",{name:"Save internal note"}).click();await page.getByText("Synthetic internal note",{exact:true}).waitFor();await capture("support-aal2-ticket");
 await page.getByRole("button",{name:/^Notifications,/}).click();await page.getByText("Synthetic private ticket",{exact:true}).first().waitFor();await page.getByRole("button",{name:"Close notifications"}).click();
 await page.evaluate(()=>{window.ownerSupportFixture.holdDetail=true;});await page.getByRole("button",{name:/Synthetic private ticket/}).click();await page.waitForFunction(()=>window.ownerSupportFixture.detailPending);
 await page.evaluate(()=>{window.ownerSupportFixture.downgrade();window.ownerSupportFixture.releaseDetail();});
 await page.getByRole("heading",{name:"Verify to access private support"}).waitFor();assert.equal(await page.getByText("Synthetic private message",{exact:true}).count(),0);assert.equal(await page.getByText("Synthetic internal note",{exact:true}).count(),0);
 await page.getByRole("button",{name:/^Notifications,/}).click();await page.getByText("Private support · verification required",{exact:true}).waitFor();assert.equal(await page.getByText("Synthetic private ticket",{exact:true}).count(),0);await capture("support-downgraded");
 const stats=await page.evaluate(()=>({denied:window.ownerSupportFixture.denied,unexpected:window.ownerSupportFixture.unexpected,calls:window.ownerSupportFixture.calls}));
 assert.equal(stats.denied,0);assert.deepEqual(stats.unexpected,[]);assert.equal(stats.calls.filter(x=>x.name==="update_site_customer_support_ticket_status").length,1);assert.equal(stats.calls.filter(x=>x.name==="add_site_customer_support_internal_note").length,1);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log("PASS",width,"owner role, support-only AAL1/AAL2, notifications, feedback, status, notes and downgrade");
 }finally{await context.close();}
}}finally{await browser.close();}
