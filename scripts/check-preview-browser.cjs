// Read-only anonymous browser acceptance of the exact verified Preview.
// Never create a user, start OAuth, submit forms, or perform a payment.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const BASE = "https://bringmyweb-backup-msk1t3kkv-black-jee.vercel.app";
const API = "https://vctyqqzedytovfsayqae.supabase.co";
async function visible(locator) { await locator.waitFor({state:"visible",timeout:25000}); }
async function layout(page) {
  assert.equal(await page.locator(".studio-reference-template-gallery,.studio-template-gallery-dashboard,.bmw-template-card[data-template-id]").count(),0,"anonymous template gallery");
  const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
  assert.ok(sizes.scroll<=sizes.viewport+2,"horizontal overflow");
}
async function run() {
  assert.equal(process.env.GITHUB_ACTIONS,"true","CI only");
  const browser=await chromium.launch({headless:true});
  let failures=0,passed=0;
  try {
    for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
      for(const route of ["/","/login","/forgot-password","/studio/templates","/site/bmw-qa-unknown-1100682","/site/bmw-disposable-customer-qa-64280f76"]){
        const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390,serviceWorkers:'block'});
        const errors=[];
        const loadedScripts=new Set();
        const page=await context.newPage();
        page.on("pageerror",()=>errors.push("pageerror"));
        let blockedWrites=0;
        await context.route("**/*",async r=>{
          const q=r.request(), url=new URL(q.url());
          if(url.origin===BASE&&q.resourceType()==="script") loadedScripts.add(url.pathname);
          if(url.origin===BASE&&["GET","HEAD","OPTIONS"].includes(q.method())) return r.continue();
          if(url.origin===API&&q.method()==="OPTIONS") return r.continue();
          if(["GET","HEAD"].includes(q.method())&&url.origin!==API){return r.abort();}
          if(q.method()==="POST"&&url.origin===API&&url.pathname==="/rest/v1/rpc/get_published_site") return r.continue();
          blockedWrites++;
          return r.abort();
        });
        try {
          const response=await page.goto(BASE+route,{waitUntil:"domcontentloaded",timeout:45000});
          assert.equal(response?.status(),200);
          assert.equal(new URL(page.url()).origin,BASE);
          if(route==="/site/bmw-disposable-customer-qa-64280f76"){
            await visible(page.locator(".bio-studio"));
            await visible(page.getByRole("heading",{name:"Your Little Shop",exact:true}));
            await visible(page.getByRole("heading",{name:"Shop the collection",exact:true}));
            assert.equal(await page.locator(".bio-card").count(),2);
            await visible(page.getByText("₹299",{exact:true}));
            await visible(page.getByText("₹499",{exact:true}));
            const cta=page.getByRole("link",{name:"Browse products",exact:true});
            assert.equal(await cta.getAttribute("href"),"#sec_products");
            await cta.click();
            assert.equal(new URL(page.url()).hash,"#sec_products");
            await layout(page);
          } else if(route.startsWith("/site/")){
            await visible(page.getByRole("heading",{name:"Website unavailable",exact:true}));
            await visible(page.getByRole("button",{name:"Try again",exact:true}));
          } else {
            await visible(page.locator(".studio-auth-panel"));
            const expected=route==="/"?"Create your workspace.":route==="/forgot-password"?"Let's get you back in.":"Welcome back.";
            await visible(page.getByRole("heading",{name:expected,exact:true}));
            await visible(page.locator("#email"));
            if(route==="/"){
              await visible(page.locator("#display-name"));
              await visible(page.locator("#confirm-password"));
              await visible(page.getByRole("button",{name:"Continue with Google"}));
              await visible(page.getByRole("button",{name:"Create account",exact:true}));
            } else if(route==="/forgot-password"){
              await visible(page.getByRole("button",{name:"Send reset link",exact:true}));
              assert.equal(await page.locator("#password").count(),0);
            } else {
              await visible(page.getByRole("button",{name:"Sign in",exact:true}));
            }
            if(route==="/"||route==="/login"){
              const password=page.locator("#password");
              assert.equal(await password.getAttribute("type"),"password");
              await page.getByRole("button",{name:"Show password",exact:true}).click();
              assert.equal(await password.getAttribute("type"),"text");
              await page.getByRole("button",{name:"Hide password",exact:true}).click();
              assert.equal(await password.getAttribute("type"),"password");
            }
            await layout(page);
          }
          // Capture the initial route's actual same-origin resources. A fresh
          // context and route interception disable caching; do not expose URLs.
          // Observe late imports as well as the first ready render.
          await page.waitForTimeout(1200);
          assert.ok(![...loadedScripts].some(p=>/\/(SiteStudioWorkspace|BhavishyaDashboardApp|AdvancedVisualEditor|ProfessionalEditorWorkspace)-/.test(p)),"anonymous route attempted private bundle request");
          const perf=await page.evaluate(()=>{
            const resources=performance.getEntriesByType('resource').filter(r=>new URL(r.name).origin===location.origin);
            const scripts=resources.filter(r=>/\.js$/.test(new URL(r.name).pathname));
            const styles=resources.filter(r=>/\.css$/.test(new URL(r.name).pathname));
            const sum=(entries,key)=>entries.reduce((n,e)=>n+e[key],0);
            const nav=performance.getEntriesByType('navigation')[0];
            return {readyMs:Math.round(performance.now()),ttfbMs:Math.round(nav.responseStart),scripts:scripts.length,scriptEncodedBytes:sum(scripts,'encodedBodySize'),scriptDecodedBytes:sum(scripts,'decodedBodySize'),cssEncodedBytes:sum(styles,'encodedBodySize'),workspaceLoaded:scripts.some(r=>/\/SiteStudioWorkspace-/.test(new URL(r.name).pathname)),ownerDashboardLoaded:scripts.some(r=>/\/BhavishyaDashboardApp-/.test(new URL(r.name).pathname)),editorLoaded:scripts.some(r=>/\/(AdvancedVisualEditor|ProfessionalEditorWorkspace)-/.test(new URL(r.name).pathname))};
          });
          assert.ok(perf.scripts>0&&perf.scriptDecodedBytes>0,'missing resource timing evidence');
          assert.equal(perf.workspaceLoaded,false,'anonymous route downloaded private workspace');
          assert.equal(perf.ownerDashboardLoaded,false,'anonymous route downloaded owner dashboard');
          assert.equal(perf.editorLoaded,false,'anonymous route downloaded editor');
          console.log('PERF',viewport.width,route,JSON.stringify(perf));
          assert.deepEqual(errors,[]);
          assert.equal(blockedWrites,0,"unexpected write request");
          passed++; console.log("PASS",viewport.width,route);
        }catch(error){
          failures++;console.error("FAIL",viewport.width,route,error instanceof Error?error.message.slice(0,350):"unknown");
        }finally{await context.close();}
      }
    }
  }finally{await browser.close();}
  console.log("Browser checks:",passed,"passed,",failures,"failed");
  if(failures)process.exitCode=1;
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
