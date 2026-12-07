// Read-only first-launch routing checks. No account, payment or provider mutations.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const BASE = "https://bringmyweb-backup-dm3yode62-black-jee.vercel.app";
const API = "https://vctyqqzedytovfsayqae.supabase.co";
const routes = ["/", "/signup", "/login", "/forgot-password", "/studio/templates", "/bhavishya", "/bhavishya/", "/site/bmw-qa-unknown-1100682"];
async function visible(locator) { await locator.waitFor({ state: "visible", timeout: 20000 }); }
async function main() {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.GITHUB_REF_NAME, "preview/ui-reconstruction-20261206");
  const browser = await chromium.launch({ headless: true });
  let passed = 0, failed = 0;
  try {
    for (const viewport of [{width:390,height:844},{width:1440,height:900}]) {
      for (const path of routes) {
        const context = await browser.newContext({ viewport, isMobile: viewport.width === 390, hasTouch: viewport.width === 390, serviceWorkers: "block" });
        const page = await context.newPage();
        let errors = 0, blocked = 0, apiRequests = 0, captchaRequests = 0;
        const bundles = [];
        const ownerRoute = /^\/bhavishya\/?$/.test(path);
        page.on("pageerror", () => errors++);
        await context.route("**/*", async route => {
          const req = route.request(), u = new URL(req.url()), method = req.method();
          if (u.hostname === "challenges.cloudflare.com") captchaRequests++;
          if (u.origin === BASE && req.resourceType() === "script") bundles.push(u.pathname);
          if (u.origin === BASE && ["GET","HEAD","OPTIONS"].includes(method)) return route.continue();
          if (u.origin === API) {
            apiRequests++;
            if (!ownerRoute && method === "OPTIONS") return route.continue();
            if (!ownerRoute && path.startsWith("/site/") && method === "POST" && u.pathname === "/rest/v1/rpc/get_published_site") return route.continue();
            blocked++;
            return route.abort();
          }
          if (!["GET","HEAD"].includes(method) || u.hostname.endsWith(".supabase.co")) blocked++;
          return route.abort();
        });
        try {
          const response = await page.goto(BASE + path, { waitUntil:"domcontentloaded", timeout:45000 });
          assert.equal(response?.status(), 200);
          assert.equal(new URL(page.url()).origin, BASE);
          if (ownerRoute) {
            await visible(page.getByRole("heading",{name:"This workspace is unavailable",exact:true}));
            const link = page.getByRole("link",{name:"Open Site Studio",exact:true});
            await visible(link);
            assert.equal(await link.getAttribute("href"),"/studio");
            assert.equal(await page.locator("form,input[type=password]").count(),0);
          } else if (path.startsWith("/site/")) {
            await visible(page.getByRole("heading",{name:"Website unavailable",exact:true}));
            await visible(page.getByRole("button",{name:"Try again",exact:true}));
          } else {
            const signup = path === "/" || path === "/signup";
            const forgot = path === "/forgot-password";
            const heading = signup ? "Create your workspace." : forgot ? "Let's get you back in." : "Welcome back.";
            await visible(page.locator(".studio-auth-panel"));
            await visible(page.getByRole("heading",{name:heading,exact:true}));
            await visible(page.locator("#email"));
            if (signup) {
              await visible(page.locator("#display-name"));
              await visible(page.locator("#confirm-password"));
              await visible(page.getByRole("button",{name:"Create account",exact:true}));
              await visible(page.getByRole("button",{name:"Continue with Google"}));
            } else if (forgot) {
              await visible(page.getByRole("button",{name:"Send reset link",exact:true}));
              assert.equal(await page.locator("#password").count(),0);
            } else {
              await visible(page.getByRole("button",{name:"Sign in",exact:true}));
            }
            if (!forgot) {
              const pw = page.locator("#password");
              assert.equal(await pw.getAttribute("type"),"password");
              await page.getByRole("button",{name:"Show password",exact:true}).click();
              assert.equal(await pw.getAttribute("type"),"text");
              await page.getByRole("button",{name:"Hide password",exact:true}).click();
              assert.equal(await pw.getAttribute("type"),"password");
            }
          }
          await page.waitForTimeout(1000);
          assert.equal(await page.locator(".studio-reference-template-gallery,.studio-template-gallery-dashboard,.bmw-template-card[data-template-id]").count(),0);
          assert.ok(!bundles.some(p=>/\/(SiteStudioWorkspace|BhavishyaDashboardApp|AdvancedVisualEditor|ProfessionalEditorWorkspace)-/.test(p)));
          assert.equal(captchaRequests,0,"unconfigured CAPTCHA made an external request");
          if (ownerRoute) assert.equal(apiRequests,0,"closed owner entry contacted Supabase");
          const dimensions = await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
          assert.ok(dimensions.scroll<=dimensions.viewport+2,"horizontal overflow");
          assert.equal(errors,0,"page error");
          assert.equal(blocked,0,"unexpected sensitive request");
          console.log("PASS",viewport.width,path);
          passed++;
        } catch (err) {
          console.error("FAIL",viewport.width,path,String(err.message).slice(0,250));
          failed++;
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
  console.log("First-launch browser checks:",passed,"passed,",failed,"failed");
  if (failed || passed !== routes.length*2) process.exitCode=1;
}
main().catch(()=>{console.error("First-launch browser runner failed");process.exitCode=1;});
