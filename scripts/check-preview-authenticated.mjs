// Dedicated QA login only. Never print credentials, tokens, user data or traces.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {validateRequest} from './validate-preview-qa-request.mjs';
import {checkAuthenticatedR2Boundary,R2BoundaryError} from './r2-authenticated-boundary.mjs';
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
 const fullPreviews=[ 'read_only_four_template_previews', 'read_only_integrated_release_candidate' ].includes(request.scope);
 const workspace=[ 'read_only_workspace_billing_profile', 'read_only_integrated_release_candidate' ].includes(request.scope);
 const r2Boundary=[ 'read_only_r2_authenticated_boundary', 'read_only_integrated_release_candidate' ].includes(request.scope);
 const browser=await chromium.launch({headless:true});
 let passed=0;
 try{
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   step(viewport.width===390?'mobile_context':'desktop_context');
   const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390,serviceWorkers:'block'});
   try{
    const blocked=[],errors=[];
    let qaPublicKey;
    await context.route('**/*',async route=>{
     const request=route.request();
     if(permitRequest(request.method(),request.url())){
      if(r2Boundary&&new URL(request.url()).origin===API&&new URL(request.url()).pathname==='/auth/v1/token'&&request.method()==='POST'){
       qaPublicKey=request.headers().apikey;
      }
      return route.continue();
     }
     const u=new URL(request.url());
     if(!['GET','HEAD','OPTIONS'].includes(request.method())||u.origin===API||u.origin.endsWith('.supabase.co'))blocked.push('blocked');
     return route.abort();
    });
    const page=await context.newPage();
    // Fixed categories only; never retain or report request URLs, bodies or headers.
    const network={profile:{started:0,ok:0,httpError:0,failed:0},bundle:{started:0,ok:0,httpError:0,failed:0}};
    const resourceKind=req=>{
     const u=new URL(req.url());
     if(u.origin===API&&u.pathname==='/rest/v1/profiles'&&req.method()==='GET')return 'profile';
     if(u.origin===PREVIEW&&/^\/assets\/[A-Za-z0-9_-]{1,100}\.js$/.test(u.pathname))return 'bundle';
     return null;
    };
    page.on('request',req=>{const kind=resourceKind(req);if(kind)network[kind].started++;});
    page.on('response',res=>{const kind=resourceKind(res.request());if(kind)network[kind][res.status()>=400?'httpError':'ok']++;});
    page.on('requestfailed',req=>{const kind=resourceKind(req);if(kind)network[kind].failed++;});
    const stylesheets=new Map();
    const cssName=req=>{
     const url=new URL(req.url());
     return url.origin===PREVIEW&&!url.search&&/^\/assets\/[A-Za-z0-9_-]{1,100}\.css$/.test(url.pathname)?url.pathname.split('/').at(-1):null;
    };
    page.on('request',req=>{const name=cssName(req);if(name&&stylesheets.size<64)stylesheets.set(name,{state:'requested'});});
    page.on('response',res=>{
     const name=cssName(res.request());if(!name||!stylesheets.has(name))return;
     const type=(res.headers()['content-type']??'').split(';')[0].trim().toLowerCase();
     stylesheets.set(name,{state:'response',status:res.status(),cssMime:type==='text/css'});
    });
    page.on('requestfailed',req=>{
     const name=cssName(req);if(!name||!stylesheets.has(name))return;
     const code=req.failure()?.errorText??'';
     const allowed=['net::ERR_ABORTED','net::ERR_FAILED','net::ERR_BLOCKED_BY_CLIENT','net::ERR_BLOCKED_BY_RESPONSE','net::ERR_BLOCKED_BY_ORB','net::ERR_CONNECTION_RESET','net::ERR_TIMED_OUT','net::ERR_CONTENT_LENGTH_MISMATCH','net::ERR_INSUFFICIENT_RESOURCES'];
     stylesheets.set(name,{state:'failed',code:allowed.includes(code)?code:'other'});
    });
    const reportError=(error,kind)=>{
     // Only fixed error categories and validated static bundle coordinates.
     // Never emit arbitrary messages, URLs, stack traces, DOM or customer data.
     const types=['TypeError','ReferenceError','RangeError','SyntaxError','AbortError','SecurityError','NotAllowedError','Error'];
     const type=types.includes(error.name)?error.name:'other';
     const patterns=[['sandbox_storage',/sandboxed.*allow-same-origin|Access is denied for this document|Storage is disabled inside/],['cross_origin_frame',/Blocked a frame|cross-origin frame|cross-origin object|Permission denied to access property/],['storage_access',/localStorage|sessionStorage|StorageAccess/],['sandbox_navigation',/navigate.*sandbox|Unsafe attempt to initiate navigation/],['insecure_context',/insecure context|secure context/],['restricted_operation',/The operation is insecure|not allowed by the user agent|not allowed in this context/],['react_minified',/Minified React error #\d+/],['initialization_order',/before initialization|uninitialized variable/],['missing_export',/does not provide an export|not exported/],['undefined_property',/Cannot read properties of (undefined|null)/],['not_a_function',/is not a function/],['undefined_variable',/is not defined/],['resize_observer',/ResizeObserver loop/],['stylesheet_preload',/^Unable to preload CSS for /],['chunk_load',/Failed to fetch dynamically imported module|Loading chunk/],['network_fetch',/Failed to fetch|NetworkError/],['aborted',/AbortError|aborted/],['playback',/play\(\) request|autoplay/],['dom_removal',/removeChild|insertBefore/],['promise_rejection',/Unhandled promise rejection/]];
     const category=patterns.find(([,pattern])=>pattern.test(String(error.message)))?.[0]??'other';
     const frames=String(error.stack??'').split(PREVIEW+'/assets/').slice(1).map(part=>part.match(/^([A-Za-z0-9_-]{1,100}\.js):(\d{1,8}):(\d{1,8})/)).filter(Boolean).slice(0,5).map(m=>m[1]+':'+m[2]+':'+m[3]);
     const stylesheet=String(error.message).match(/^Unable to preload CSS for (?:\/assets\/|https:\/\/bringmyweb-backup-a10nckk07-black-jee\.vercel\.app\/assets\/)([A-Za-z0-9_-]{1,100}\.css)$/)?.[1]??null;
     errors.push(kind);
     console.log('QA page error diagnostic:',JSON.stringify({stage,kind,type,category,stylesheet,reactCode: String(error.message).match(/Minified React error #(\d{1,4})\b/)?.[1]??null,frames}));
    };
    page.on('pageerror',error=>reportError(error,'pageerror'));
    // The React error boundary catches errors, so pageerror alone misses them.
    // Report fixed categories and static bundle coordinates, never console text.
    const renderDiagnostics=[];
    page.on('console',message=>{
     if(message.type()!=='error')return;
     const prefix=message.text();
     if(!prefix.startsWith('Application failed to render:')&&!prefix.startsWith('Application module failed to load:'))return;
     const handle=message.args()[1];
     if(!handle)return;
     const work=handle.evaluate(error=>({name:String(error?.name??''),message:String(error?.message??''),stack:String(error?.stack??'')}))
      .then(error=>reportError(error,'caught_render_error'))
      .catch(()=>{errors.push('caught_render_error');});
     renderDiagnostics.push(work);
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
    const authResponse=await auth;
    const status=authResponse.status();
    console.log('QA auth HTTP status:',status);
    assert.equal(status,200,'QA login did not succeed');
    step('post_login');
    // Wait for the real application's authorized return-to redirect; do not race
    // its session/profile verification by forcing a second page navigation.
    await page.waitForURL(url=>url.origin===PREVIEW&&url.pathname==='/studio'&&url.searchParams.get('page')==='templates',{timeout:45000,waitUntil:'domcontentloaded'});
    if(r2Boundary){
     step('capture_persisted_qa_session');
     // Read only the exact Testing001 session on the pinned Preview origin.
     // Do not export refresh tokens, storage snapshots, traces or other keys.
     await page.waitForFunction(()=>location.origin==='https://bringmyweb-backup-a10nckk07-black-jee.vercel.app'&&!!localStorage.getItem('sb-vctyqqzedytovfsayqae-auth-token'),{},{timeout:15000});
     const accessToken=await page.evaluate(()=>{
      if(location.origin!=='https://bringmyweb-backup-a10nckk07-black-jee.vercel.app')return null;
      try{return JSON.parse(localStorage.getItem('sb-vctyqqzedytovfsayqae-auth-token')??'null')?.access_token??null;}catch{return null;}
     });
     step('hosted_r2_authenticated_boundary');
     try{
      const result=await checkAuthenticatedR2Boundary({accessToken,publicKey:qaPublicKey});
      console.log('PASS real QA Auth and service-only R2 RPCs:',result.denied,'project inventory:',result.projectInventory);
     }catch(error){
      console.log('R2 boundary diagnostic:',error instanceof R2BoundaryError?error.code:'transport_or_parse_error');
      throw Error('R2 boundary incomplete');
     }
    }
    step('gallery_navigation');
    try{
     await page.locator('.studio-template-gallery-dashboard, .public-entry-error').first().waitFor({state:'visible',timeout:45000});
     assert.ok(await page.locator('.studio-template-gallery-dashboard').isVisible(),'gallery did not render');
    }catch(error){
     // No DOM text, raw URLs, storage contents, screenshots or traces.
     let state=null;
     try{
      state=await page.locator('html').evaluate((_,expectedOrigin)=>{
       if(location.origin!==expectedOrigin)return {expectedOrigin:false};
       const visible=selector=>{const el=document.querySelector(selector);return !!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';};
       const loading=document.querySelector('main.studio-loading-state')?.getAttribute('aria-label');
       return {
        expectedOrigin:true, galleryRoute:location.pathname==='/studio'&&new URLSearchParams(location.search).get('page')==='templates',
        authLoading:loading==='Opening your workspace', moduleLoading:loading==='Preparing your workspace',
        otherLoading:visible('main.studio-loading-state')&&!['Opening your workspace','Preparing your workspace'].includes(loading),
        authBlocked:visible('.studio-access-blocked-page'), deploymentBlocked:visible('.studio-deployment-status'),
        loginVisible:visible('#email'), renderError:visible('.public-entry-error'), dashboard:visible('.studio-my-sites-page'),
        galleryPresent:!!document.querySelector('.studio-template-gallery-dashboard'),
        galleryVisible:visible('.studio-template-gallery-dashboard')
       };
      },PREVIEW,{timeout:3000});
     }catch{/* Diagnostic unavailable; preserve the original failure. */}
     await Promise.allSettled(renderDiagnostics);
     console.log('QA gallery failure diagnostic:',JSON.stringify({state,network,stylesheets:Object.fromEntries(stylesheets),blocked:blocked.length,pageErrors:errors.length}));
     throw error;
    }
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
    if(workspace){
     const sidebar=page.locator('#bmw-workspace-navigation');
     const menu=page.getByRole('button',{name:'Open navigation',exact:true});
     async function navigate(name){
      if(viewport.width===390){
       await menu.click();
       assert.equal(await menu.getAttribute('aria-expanded'),'true');
       assert.equal(await sidebar.getAttribute('aria-modal'),'true');
      }
      await sidebar.getByRole('button',{name,exact:true}).click();
      if(viewport.width===390)assert.equal(await menu.getAttribute('aria-expanded'),'false');
     }
     step('workspace_dashboard');
     await navigate('My Sites');
     const dashboard=page.locator('.studio-my-sites-page');
     await dashboard.getByRole('heading',{name:'Your websites',exact:true}).waitFor({state:'visible',timeout:45000});
     assert.equal(await dashboard.locator('.studio-alert').count(),0);
     console.log('PASS read-only customer dashboard',viewport.width);
     step('workspace_billing');
     const billingStatus=page.waitForResponse(r=>r.url()===API+'/rest/v1/rpc/get_my_site_billing_statuses'&&r.request().method()==='POST',{timeout:45000});
     const billingDetails=page.waitForResponse(r=>new URL(r.url()).origin===API&&new URL(r.url()).pathname==='/rest/v1/site_billing_accounts'&&r.request().method()==='GET',{timeout:45000});
     const historyResponse=page.waitForResponse(r=>r.url()===API+'/rest/v1/rpc/get_my_site_publishing_payment_history'&&r.request().method()==='POST',{timeout:45000});
     await navigate('Billing');
     const billing=page.locator('.bmw-billing-layout');
     await billing.waitFor({state:'visible',timeout:30000});
     for(const response of await Promise.all([billingStatus,billingDetails,historyResponse]))assert.equal(response.status(),200);
     await billing.locator('.studio-skeleton-grid').first().waitFor({state:'detached',timeout:45000});
     assert.equal(await billing.locator('.studio-alert').count(),0);
     assert.ok(await billing.getByRole('heading',{name:'One free 24-hour trial',exact:true}).isVisible());
     const prices=await billing.locator('.bmw-billing-plans .bmw-billing-plan__price').allTextContents();
     assert.deepEqual(prices.map(p=>p.replace(/[^0-9]/g,'')),['300','700','1200']);
     const durations=await billing.locator('.bmw-billing-plans .bmw-billing-plan p').allTextContents();
     assert.deepEqual(durations.map(t=>Number(t.match(/^\d+/)?.[0])),[30,90,180]);
     assert.equal(await billing.getByRole('heading',{name:'Payment history',exact:true}).count(),1);
     assert.equal(await billing.getByRole('button',{name:'Request refund review',exact:true}).count(),0);
     console.log('PASS read-only billing status, prices, duration, payment history',viewport.width);
     step('workspace_profile');
     await navigate('Profile and security');
     const profile=page.locator('.bmw-account-layout');
     await profile.waitFor({state:'visible',timeout:30000});
     assert.equal(await profile.locator('#studio-profile-new-password').getAttribute('type'),'password');
     assert.equal(await profile.locator('#studio-profile-confirm-password').getAttribute('type'),'password');
     const deletion=profile.getByRole('button',{name:'Permanently delete account',exact:true});
     if(await deletion.count())assert.equal(await deletion.isDisabled(),true);
     console.log('PASS read-only profile and security controls',viewport.width);
     step('workspace_support');
     const supportButton=sidebar.getByRole('button',{name:'Help & Feedback',exact:true});
     if(await supportButton.count()){
      const history=page.waitForResponse(r=>r.url()===API+'/rest/v1/rpc/list_my_support_tickets'&&r.request().method()==='POST',{timeout:45000});
      await navigate('Help & Feedback');
      const support=page.locator('.bmw-support-layout');
      await support.waitFor({state:'visible',timeout:30000});
      assert.equal((await history).status(),200);
      await support.getByText('Loading your messages…',{exact:true}).waitFor({state:'detached',timeout:45000});
      assert.equal(await support.locator('.studio-alert').count(),0);
      assert.equal(await support.getByRole('heading',{name:'Your support history',exact:true}).count(),1);
      assert.equal(await support.locator('#studio-support-message').count(),1);
      console.log('PASS read-only support history',viewport.width);
     }else{
      await page.goto(PREVIEW+'/studio?page=help',{waitUntil:'domcontentloaded',timeout:45000});
      await page.locator('.studio-help-disabled').waitFor({state:'visible',timeout:30000});
      console.log('PASS support release gate closed',viewport.width);
     }
     step('workspace_layout');
     const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
     assert.ok(dimensions.scroll<=dimensions.viewport+2);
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
