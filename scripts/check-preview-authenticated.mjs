// Dedicated QA login only. Never print credentials, tokens, user data or traces.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {validateRequest} from './validate-preview-qa-request.mjs';
import {PREVIEW,API,TEMPLATE_IDS,permitRequest} from './preview-authenticated-policy.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
let stage='configuration';
const step=name=>{stage=name;console.log('QA stage:',name);};
async function main(){
 assert.equal(process.env.GITHUB_ACTIONS,'true');
 assert.equal(process.env.GITHUB_REF_NAME,'preview/ui-reconstruction-20261206');
 const email=process.env.BMW_QA_EMAIL,password=process.env.BMW_QA_PASSWORD;
 if(!email||!password)throw Error('QA credentials not configured');
 step('browser_launch');
 const request=JSON.parse(readFileSync(new URL('../.github/qa/preview-authenticated-request.json',import.meta.url),'utf8'));
 validateRequest(request);
 const fullPreviews=request.scope==='read_only_four_template_previews';
 const browser=await chromium.launch({headless:true});
 let passed=0;
 try{
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   step(viewport.width===390?'mobile_context':'desktop_context');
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
    page.on('pageerror',error=>{
     // Only fixed error categories and validated static bundle coordinates.
     // Never emit arbitrary messages, URLs, stack traces, DOM or customer data.
     const types=['TypeError','ReferenceError','RangeError','SyntaxError','AbortError','SecurityError','NotAllowedError','Error'];
     const type=types.includes(error.name)?error.name:'other';
     const patterns=[['sandbox_storage',/sandboxed.*allow-same-origin|Access is denied for this document|Storage is disabled inside/],['cross_origin_frame',/Blocked a frame|cross-origin frame|cross-origin object|Permission denied to access property/],['storage_access',/localStorage|sessionStorage|StorageAccess/],['sandbox_navigation',/navigate.*sandbox|Unsafe attempt to initiate navigation/],['insecure_context',/insecure context|secure context/],['restricted_operation',/The operation is insecure|not allowed by the user agent|not allowed in this context/],['react_minified',/Minified React error #\d+/],['undefined_property',/Cannot read properties of (undefined|null)/],['not_a_function',/is not a function/],['undefined_variable',/is not defined/],['resize_observer',/ResizeObserver loop/],['chunk_load',/Failed to fetch dynamically imported module|Loading chunk/],['network_fetch',/Failed to fetch|NetworkError/],['aborted',/AbortError|aborted/],['playback',/play\(\) request|autoplay/],['dom_removal',/removeChild|insertBefore/],['promise_rejection',/Unhandled promise rejection/]];
     const category=patterns.find(([,pattern])=>pattern.test(String(error.message)))?.[0]??'other';
     const frames=[...String(error.stack??'').matchAll(/https:\/\/bringmyweb-backup-9y1q42ulr-black-jee\.vercel\.app\/assets\/([A-Za-z0-9_-]{1,100}\.js):(\d{1,8}):(\d{1,8})/g)].slice(0,5).map(m=>m[1]+':'+m[2]+':'+m[3]);
     errors.push('pageerror');
     console.log('QA page error diagnostic:',JSON.stringify({stage,type,category,frames}));
    });
    step('login_navigation');
    const galleryPath='/studio?page=templates';
    const response=await page.goto(PREVIEW+'/login?next='+encodeURIComponent(galleryPath),{waitUntil:'domcontentloaded',timeout:45000});
    assert.equal(response?.status(),200);
    assert.equal(new URL(page.url()).origin,PREVIEW);
    step('login_form');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    const auth=page.waitForResponse(r=>r.url().startsWith(API+'/auth/v1/token?')&&r.request().method()==='POST',{timeout:30000});
    step('submit_login');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    step('auth_response');
    const status=(await auth).status();
    console.log('QA auth HTTP status:',status);
    assert.equal(status,200,'QA login did not succeed');
    step('post_login');
    // Wait for the real application's authorized return-to redirect; do not race
    // its session/profile verification by forcing a second page navigation.
    await page.waitForURL(url=>url.origin===PREVIEW&&url.pathname==='/studio'&&url.searchParams.get('page')==='templates',{timeout:45000,waitUntil:'domcontentloaded'});
    step('gallery_navigation');
    await page.locator('.studio-template-gallery-dashboard').waitFor({state:'visible',timeout:45000});
    const cards=page.locator('.bmw-template-card[data-template-id]');
    step('gallery_visible');
    await cards.first().waitFor({state:'visible',timeout:30000});
    step('template_inventory');
    const ids=await cards.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-template-id')).sort());
    assert.deepEqual(ids,[...TEMPLATE_IDS].sort());
    step('template_controls');
    for(const id of TEMPLATE_IDS){
     const card=page.locator('.bmw-template-card[data-template-id="'+id+'"]');
     assert.equal(await card.count(),1);
     assert.equal(await card.locator('.bmw-template-use').count(),1);
     assert.equal(await card.locator('.bmw-template-preview').count(),1);
    }
    step('layout');
    const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
    assert.ok(size.scroll<=size.viewport+2,'horizontal overflow');
    if(fullPreviews){
     for(const id of TEMPLATE_IDS){
      step('open_template_preview');
      const card=page.locator('.bmw-template-card[data-template-id="'+id+'"]');
      await card.locator('.bmw-template-preview').click();
      await page.waitForURL(url=>url.origin===PREVIEW&&url.pathname==='/studio'&&url.searchParams.get('page')==='template-preview'&&url.searchParams.get('template')===id,{timeout:30000});
      const preview=page.locator('main.studio-template-preview');
      const frame=preview.locator('.studio-template-preview-frame');
      await frame.locator('section').first().waitFor({state:'visible',timeout:30000});
      assert.equal(await preview.getByRole('button',{name:'Use this template',exact:true}).count(),1);
      step('preview_device_sizes');
      for(const mode of ['Desktop','Tablet','Mobile']){
       const button=preview.getByRole('button',{name:mode,exact:true});
       await button.click();
       assert.equal(await button.getAttribute('aria-pressed'),'true');
       assert.ok(await frame.evaluate((el,m)=>el.classList.contains('is-'+m),mode.toLowerCase()));
      }
      await preview.getByRole('button',{name:'Desktop',exact:true}).click();
      step('return_to_gallery');
      await preview.locator('button.studio-back').click();
      await card.waitFor({state:'visible',timeout:30000});
      console.log('PASS read-only full template preview',id,viewport.width);
     }
    }
    step('network_policy');
    console.log('QA blocked request count:',blocked.length);
    assert.deepEqual(blocked,[]);
    step('page_errors');
    console.log('QA page error count:',errors.length);
    assert.deepEqual(errors,[]);
    passed++;console.log('PASS authenticated four-template gallery',viewport.width);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
 console.log('Authenticated read-only checks:',passed,'/2');
}
main().catch(()=>{console.error('Authenticated QA failed at stage:',stage);process.exitCode=1;});
