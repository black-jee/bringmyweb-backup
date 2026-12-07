// Anonymous, non-mutating smoke of the closed Production deployment.
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const BASE = "https://bringmyweb-backup.onrender.com";
const API = "https://gttcbcmwibafbvkebhhh.supabase.co";
const routes = ["/","/login","/studio/templates","/bhavishya","/site/__bmw_release_boundary_nonexistent_20261207__"];
async function main() {
  assert.equal(process.env.GITHUB_ACTIONS,"true");
  assert.equal(process.env.GITHUB_REF_NAME,"preview/ui-reconstruction-20261206");
  const browser=await chromium.launch({headless:true});
  let passed=0,failed=0;
  try {
    for(const width of [390,1440]) for(const path of routes) {
      const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,serviceWorkers:"block"});
      const page=await context.newPage();
      let errors=0,blocked=0,api=0;
      page.on("pageerror",()=>errors++);
      await context.route("**/*",async route=>{
        const q=route.request(),u=new URL(q.url()),m=q.method();
        if(u.origin===BASE&&["GET","HEAD","OPTIONS"].includes(m)) return route.continue();
        if(u.origin===API){
          api++;
          if(path.startsWith("/site/")&&(m==="OPTIONS"||m==="POST"&&u.pathname==="/rest/v1/rpc/get_published_site"))return route.continue();
          blocked++;
        }else if(!["GET","HEAD"].includes(m)||u.hostname.endsWith(".supabase.co"))blocked++;
        return route.abort();
      });
      try{
        const response=await page.goto(BASE+path,{waitUntil:"domcontentloaded",timeout:35000});
        assert.equal(new URL(page.url()).origin,BASE);
        const status=response?.status();
        assert.equal(status,200,"route must return HTTP 200");
        const owner=path==="/bhavishya";
        if(owner){
          await page.getByRole("heading",{name:"This workspace is unavailable",exact:true}).waitFor({state:"visible",timeout:18000});
          assert.equal(await page.getByRole("link",{name:"Open Site Studio",exact:true}).getAttribute("href"),"/studio");
        }else if(path.startsWith("/site/")){
          await page.getByRole("heading",{name:"Website unavailable",exact:true}).waitFor({state:"visible",timeout:18000});
        }else{
          await page.locator(".studio-auth-panel").waitFor({state:"visible",timeout:18000});
          await page.locator("#email").waitFor({state:"visible",timeout:18000});
        }
        await page.waitForTimeout(500);
        assert.equal(await page.locator(".studio-template-gallery-dashboard,.bmw-template-card[data-template-id]").count(),0);
        if(owner)assert.equal(api,0);
        assert.equal(blocked,0,"unexpected API or write request");
        assert.equal(errors,0,"JavaScript errors");
        const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:window.innerWidth}));
        assert.ok(dimensions.scroll<=dimensions.width+2,"horizontal overflow");
        console.log("PASS",width,path,"HTTP",status);passed++;
      }catch(err){console.log("FAIL",width,path,String(err.message).slice(0,180));failed++;}
      finally{await context.close();}
    }
  }finally{await browser.close();}
  console.log("Production smoke:",passed,"passed,",failed,"failed");
  if(failed||passed!==routes.length*2)process.exitCode=1;
}
main().catch(()=>{console.error("Production smoke runner failed");process.exitCode=1;});
