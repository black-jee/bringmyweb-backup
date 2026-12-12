import assert from "node:assert/strict";import {chromium} from "playwright";
const base="http://127.0.0.1:4178",browser=await chromium.launch({headless:true});
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"}),external=[];
 await context.route("**/*",r=>{const q=r.request();if(new URL(q.url()).origin!==base||!["GET","HEAD","OPTIONS"].includes(q.method())){external.push("blocked");return r.abort();}return r.continue();});
 try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 const go=view=>page.goto(base+"/tests/finance-v2-browser/visibility.html?view="+view);
 await go("owner");await page.getByRole("heading",{name:"Refund requests",exact:true}).waitFor();
 await page.getByText("Synthetic refund request",{exact:true}).waitFor();
 const summary=page.locator(".bhavishya-refund-summary .bmw-release-metric").first();
 await summary.getByText("1",{exact:true}).waitFor();
 assert.equal(await page.getByRole("button",{name:/^Approve refund$|^Approve exception$/}).count(),0);
 await page.getByRole("button",{name:"Simulate new request count"}).click();
 await summary.getByText("2",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.visibilityFixture.unexpected),0);
 await go("customer");await page.locator(".studio-reference-notification-dot").waitFor();
 await page.getByRole("button",{name:"Workspace updates",exact:true}).click();
 await page.getByText("Refund request received",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Open billing & refund status"}).click();
 await page.getByText("Billing opened",{exact:true}).waitFor();
 assert.equal(await page.locator(".studio-reference-notification-dot").count(),0);
 assert.equal(await page.evaluate(()=>window.visibilityFixture.unexpected),0);
 await go("reports");await page.getByRole("button",{name:/Form or enquiry issue/}).click();
 await page.getByText("Synthetic form report",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Start or reopen review",exact:true}).click();
 await page.getByText("Report status confirmed: Reviewing.",{exact:true}).waitFor();
 await page.getByRole("button",{name:/Form or enquiry issue/}).click();
 await page.getByRole("button",{name:"Mark resolved",exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.visibilityFixture.calls.filter(x=>x==="update_platform_problem_report_status").length),1);
 assert.equal(await page.evaluate(()=>window.visibilityFixture.unexpected),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log("PASS",width,"refund priority counts, customer notification acknowledgement and private problem report visibility");
 }finally{await context.close();}
}}finally{await browser.close();}
