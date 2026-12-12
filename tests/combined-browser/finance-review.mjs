import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const origin="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});await mkdir("artifacts/combined-finance-review",{recursive:true});
try{for(const [width,height] of [[390,844],[1440,900],[320,700],[844,390],[360,800],[412,915],[768,1024],[1024,600],[1280,800],[1920,1080]]){
 const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",reducedMotion:"reduce"}),blocked=[],errors=[];
 await ctx.route("**/*",route=>{const q=route.request();if(new URL(q.url()).origin===origin&&["GET","HEAD"].includes(q.method()))return route.continue();blocked.push(q.method()+" "+new URL(q.url()).pathname);return route.abort();});
 try{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(origin+"/tests/combined-browser/finance-review.html");
 const snap=async name=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"overflow "+name);await p.screenshot({path:"artifacts/combined-finance-review/"+name+"-"+width+"x"+height+".png",fullPage:true,animations:"disabled"});};
 await p.getByRole("heading",{name:"Verify to access financial controls"}).waitFor();assert.deepEqual(await p.evaluate(()=>window.reviewFixture.reads),[]);
 await p.getByLabel("Authenticator code").fill("123456");await p.getByRole("button",{name:"Verify and continue"}).click();
 const retention=p.getByRole("article",{name:"Billing retention review"}),diag=p.getByRole("region",{name:"Outstanding checkout diagnostic"}),review=p.getByRole("region",{name:"Financial Review Centre"});
 await retention.getByRole("alert").waitFor();await retention.getByRole("button",{name:"Refresh retention status"}).click();await retention.getByText(/Total Test Mode orders:/).waitFor();assert.equal(await retention.locator(".bmw-release-metric").count(),6);assert.equal(await retention.getByRole("button").count(),1);
 await diag.getByRole("button",{name:"Check Razorpay connection"}).click();await diag.getByRole("alert").waitFor();await diag.getByRole("button",{name:"Check Razorpay connection"}).click();await diag.getByText("Checkout submission: Closed",{exact:true}).waitFor();
 await diag.getByRole("button",{name:"Check earlier orders"}).click();await diag.getByRole("button",{name:"Check next orders"}).click();await diag.getByRole("button",{name:"Previous orders"}).waitFor();await diag.getByRole("button",{name:"Previous orders"}).click();await diag.getByRole("button",{name:"Check next orders"}).waitFor();
 await review.getByRole("alert").waitFor();await review.getByRole("button",{name:"Refresh cases"}).click();await review.getByRole("button",{name:"Review case"}).waitFor();
 assert.equal(await review.getByRole("button",{name:"Resolve verified full refund"}).count(),0);
 async function note(){await review.getByRole("button",{name:"Review case"}).click();await review.getByLabel("Review decision").selectOption("retain_hold");await review.getByLabel("Evidence reference").fill("fixture-reference");await review.getByLabel("Investigation reason").fill("Synthetic review retains hold");await review.getByRole("button",{name:"Save review note"}).click();}
 await note();await review.getByRole("alert").filter({hasText:"Evidence or review revision changed"}).waitFor();await note();await review.getByText("Review note saved. Financial holds remain unchanged.",{exact:true}).waitFor();await review.getByText(/Latest note #1/).waitFor();await review.getByText(/Account hold: Active/).waitFor();await snap("retention-diagnostic-review");
 // Independent abandoned checkout proof: no general hold-release control.
 await p.evaluate(()=>window.reviewFixture.exposeAbandoned());
 await review.getByRole("button",{name:"Refresh cases"}).click();
 const abandoned=review.locator("article").filter({hasText:"Synthetic abandoned checkout"});
 await abandoned.getByRole("button",{name:"Resolve verified full refund"}).waitFor();
 const original=review.locator("article").filter({hasText:"Synthetic 90-day plan"});
 assert.equal(await original.getByRole("button",{name:"Resolve verified full refund"}).count(),0);
 async function resolveAbandoned(){
  await abandoned.getByRole("button",{name:"Resolve verified full refund"}).click();
  const form=review.locator("form");
  const confirm=form.getByRole("button",{name:"Confirm refund resolution"});
  assert.equal(await confirm.isDisabled(),true);
  await form.getByLabel("Investigation reason").fill("Synthetic independently verified refund");
  assert.equal(await confirm.isDisabled(),true);
  await form.getByRole("checkbox",{name:/I verified this abandoned payment/}).check();
  await confirm.click();
 }
 await resolveAbandoned();
 await review.getByRole("alert").filter({hasText:"Evidence or review revision changed"}).waitFor();
 await abandoned.getByRole("button",{name:"Resolve verified full refund"}).waitFor();
 await resolveAbandoned();
 await review.getByText("Full refund resolution recorded. Other financial holds remain active.",{exact:true}).waitFor();
 await abandoned.getByText("Abandoned order refund resolved. Other holds are independent.",{exact:true}).waitFor();
 assert.equal(await abandoned.getByRole("button",{name:"Resolve verified full refund"}).count(),0);
 await original.getByText(/Account hold: Active/).waitFor();
 await snap("abandoned-resolution");
 const stats=await p.evaluate(()=>window.reviewFixture);
 assert.deepEqual(stats.resolutions,[
  {p_order:"10000000-0000-4000-8000-000000000002",p_expected_revision:2,p_expected_token:"b".repeat(32),p_reason:"Synthetic independently verified refund"},
  {p_order:"10000000-0000-4000-8000-000000000002",p_expected_revision:3,p_expected_token:"c".repeat(32),p_reason:"Synthetic independently verified refund"}
 ]);
assert.equal(stats.verify,1);assert.equal(stats.notes.length,2);assert.deepEqual(stats.notes[0],stats.notes[1]);assert.deepEqual(stats.invokes,[{action:"readiness"},{action:"readiness"},{action:"legacy-order-diagnostic",offset:0},{action:"legacy-order-diagnostic",offset:4},{action:"legacy-order-diagnostic",offset:0}]);assert.deepEqual(stats.unexpected,[]);assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);console.log("PASS",width,height,"MFA, retention validation, read-only diagnostics, revision conflict and retained hold");
 }finally{await ctx.close();}
}}finally{await browser.close();}
