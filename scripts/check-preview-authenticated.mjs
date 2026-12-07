// Dedicated QA login only. Never print credentials, tokens, user data or traces.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {PREVIEW,API,TEMPLATE_IDS,permitRequest} from './preview-authenticated-policy.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
async function main(){
 assert.equal(process.env.GITHUB_ACTIONS,'true');
 assert.equal(process.env.GITHUB_REF_NAME,'preview/ui-reconstruction-20261206');
 const email=process.env.BMW_QA_EMAIL,password=process.env.BMW_QA_PASSWORD;
 if(!email||!password)throw Error('QA credentials not configured');
 const browser=await chromium.launch({headless:true});
 let passed=0;
 try{
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390,serviceWorkers:'block'});
   try{
    const blocked=[],errors=[];
    await context.route('**/*',async route=>{
     const request=route.request();
     if(permitRequest(request.method(),request.url()))return route.continue();
     const u=new URL(request.url());
     if(!['GET','HEAD','OPTIONS'].includes(request.method())||u.origin===API||u.origin.endsWith('.supabase.co'))blocked.push('blocked');
     return route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',()=>errors.push('pageerror'));
    const response=await page.goto(PREVIEW+'/login',{waitUntil:'domcontentloaded',timeout:45000});
    assert.equal(response?.status(),200);
    assert.equal(new URL(page.url()).origin,PREVIEW);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    const auth=page.waitForResponse(r=>r.url().startsWith(API+'/auth/v1/token?')&&r.request().method()==='POST',{timeout:30000});
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    assert.equal((await auth).status(),200,'QA login did not succeed');
    await page.locator('.studio-auth-panel').waitFor({state:'hidden',timeout:30000});
    await page.goto(PREVIEW+'/studio/templates',{waitUntil:'domcontentloaded',timeout:45000});
    const cards=page.locator('.bmw-template-card[data-template-id]');
    await cards.first().waitFor({state:'visible',timeout:30000});
    const ids=await cards.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-template-id')).sort());
    assert.deepEqual(ids,[...TEMPLATE_IDS].sort());
    for(const id of TEMPLATE_IDS){
     const card=page.locator('.bmw-template-card[data-template-id="'+id+'"]');
     assert.equal(await card.count(),1);
     assert.equal(await card.locator('.bmw-template-use').count(),1);
     assert.equal(await card.locator('.bmw-template-preview').count(),1);
    }
    const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
    assert.ok(size.scroll<=size.viewport+2,'horizontal overflow');
    assert.deepEqual(blocked,[]);
    assert.deepEqual(errors,[]);
    passed++;console.log('PASS authenticated four-template gallery',viewport.width);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
 console.log('Authenticated read-only checks:',passed,'/2');
}
main().catch(()=>{console.error('Authenticated QA failed; inspect configuration and approved restricted logs. No sensitive data emitted.');process.exitCode=1;});
