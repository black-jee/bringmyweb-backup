import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});await mkdir("artifacts/combined-affiliate-manual",{recursive:true});
try{for(const [width,height] of [[390,844],[1440,900],[320,700],[844,390],[360,800],[412,915],[768,1024],[1024,600],[1280,800],[1920,1080]]){
 const ctx=await browser.newContext({viewport:{width,height},timezoneId:"UTC",serviceWorkers:"block",reducedMotion:"reduce"}),blocked=[],errors=[];
 await ctx.route("**/*",route=>{const q=route.request();if(new URL(q.url()).origin===origin&&["GET","HEAD"].includes(q.method()))return route.continue();blocked.push(q.method()+" "+new URL(q.url()).pathname);return route.abort();});
 try{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(origin+"/tests/combined-browser/affiliate-manual-owner.html");
 const snap=async name=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"overflow "+name);await p.screenshot({path:"artifacts/combined-affiliate-manual/"+name+"-"+width+"x"+height+".png",fullPage:true,animations:"disabled"});};
 const count=()=>p.evaluate(()=>window.manualOwnerFixture.mutations.length);
 await p.getByRole("heading",{name:"Verify to access financial controls"}).waitFor();assert.deepEqual(await p.evaluate(()=>window.manualOwnerFixture.reads),[]);assert.equal(await count(),0);
 await p.getByLabel("Authenticator code").fill("123456");await p.getByRole("button",{name:"Verify and continue"}).click();
 const commissions=p.locator("article").filter({has:p.getByRole("heading",{name:"Commission review",exact:true})});
 const accounts=p.locator("article").filter({has:p.getByRole("heading",{name:"UPI accounts awaiting review",exact:true})});
 const desk=p.locator("article").filter({has:p.getByRole("heading",{name:"Affiliate payment desk",exact:true})});
 await commissions.getByRole("button",{name:"Review commission"}).first().waitFor();assert.equal(await commissions.getByRole("button",{name:"Review commission"}).nth(1).isDisabled(),true);
 await commissions.getByRole("button",{name:"Review commission"}).first().click();await commissions.getByRole("button",{name:"Confirm approval"}).click();await commissions.getByRole("alert").waitFor();await commissions.getByRole("button",{name:"Confirm approval"}).click();await commissions.getByText(/Not cleared/).waitFor();await commissions.getByRole("button",{name:"Review commission"}).first().waitFor();assert.equal(await commissions.getByRole("button",{name:"Review commission"}).count(),1);assert.equal(await commissions.getByRole("button",{name:"Review commission"}).first().isDisabled(),true);
 await accounts.getByRole("button",{name:"Review UPI"}).click();assert.equal(await accounts.getByRole("button",{name:"Approve UPI"}).isDisabled(),true);await accounts.getByLabel(/I checked the beneficiary identity/).check();await accounts.getByRole("button",{name:"Approve UPI"}).click();await accounts.getByText("No pending UPI accounts.",{exact:true}).waitFor();
 const eligible=desk.locator(".bmw-affiliate-payee").filter({hasText:"eligible@example.invalid"}),held=desk.locator(".bmw-affiliate-payee").filter({hasText:"blocked@example.invalid"});
 assert.equal(await held.getByRole("button",{name:"Begin review"}).isDisabled(),true);
 await eligible.getByRole("button",{name:"Begin review"}).click();await eligible.getByRole("button",{name:"Confirm reviewing"}).click();
 await eligible.getByRole("button",{name:"Check eligibility & show payment details"}).click();await eligible.getByRole("alert").waitFor();assert.equal(await eligible.getByText(/Payee UPI ID/).count(),0);
 await eligible.getByRole("button",{name:"Check eligibility & show payment details"}).click();await eligible.getByText(/Previously prepared/).waitFor();await snap("prepared-warning");
 await eligible.getByLabel("Bank / UPI transaction reference").fill("SYNTHETIC-REF-01");await eligible.getByLabel("Amount actually paid (₹)").fill("549");await eligible.getByLabel("Bank transaction date and time (local time)").fill("2026-12-12T10:30:00");await eligible.getByLabel(/I independently checked/).check();
 const before=await count();await eligible.getByRole("button",{name:"Record manual payment"}).click();assert.equal(await count(),before);
 await eligible.getByLabel("Amount actually paid (₹)").fill("550");await eligible.getByRole("button",{name:"Record manual payment"}).click();await eligible.getByRole("alert").waitFor();
 await eligible.getByRole("button",{name:"Record manual payment"}).click();await desk.getByText("Bank reference: SYNTHETIC-REF-01",{exact:true}).waitFor();assert.equal(await desk.getByRole("button",{name:"Record manual payment"}).count(),0);await snap("synthetic-recorded");
 const stats=await p.evaluate(()=>window.manualOwnerFixture);assert.equal(stats.mfa,1);assert.deepEqual(stats.mutations.map(m=>m.name),["bmw_affiliate_owner_approve_commission","bmw_affiliate_owner_approve_commission","bmw_affiliate_owner_review_manual_destination","bmw_affiliate_owner_review_payout","bmw_affiliate_owner_prepare_manual_transfer","bmw_affiliate_owner_prepare_manual_transfer","bmw_affiliate_owner_confirm_manual_transfer","bmw_affiliate_owner_confirm_manual_transfer"]);assert.deepEqual(stats.unexpected,[]);assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);console.log("PASS",width,height,"MFA, commission eligibility, checked destination, held request, exact amount, synthetic manual record retry");
 }finally{await ctx.close();}
}}finally{await browser.close();}
