// No network, account credentials, or application state in this browser regression.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  const errors=[],unexpected=[],workers=[];
  context.on('serviceworker',()=>workers.push('worker'));
  await context.route('**/*',async route=>{
   if(route.request().url()!=='https://qa-isolation.invalid/'){unexpected.push('request');return route.abort();}
   const html='<!doctype html><script>window.addEventListener("message",e=>{if(e.origin==="null"&&e.data==="sandbox-ready")document.body.dataset.ready="yes"})</script><body><iframe sandbox="allow-scripts" srcdoc="&lt;script&gt;parent.postMessage(\'sandbox-ready\',\'*\')&lt;/script&gt;"></iframe></body>';
   return route.fulfill({contentType:'text/html',body:html});
  });
  const page=await context.newPage();
  page.on('pageerror',()=>errors.push('error'));
  await page.goto('https://qa-isolation.invalid/');
  await page.waitForFunction(()=>document.body.dataset.ready==='yes');
  assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');
  assert.equal(await page.evaluate(async()=>{const result=await navigator.serviceWorker.register('/sw.js');return result===undefined;}),true);
  assert.deepEqual(context.serviceWorkers(),[]);
  assert.deepEqual(workers,[]);
  assert.deepEqual(unexpected,[]);
  assert.deepEqual(errors,[],'Opaque iframe must not cause test-instrumentation errors');
  const observed=page.waitForEvent('pageerror',{timeout:5000});
  await page.evaluate(()=>{setTimeout(()=>{throw new Error('synthetic QA negative control');},0);});
  assert.equal((await observed).message,'synthetic QA negative control');
  assert.equal(errors.length,1);
  console.log('PASS: opaque iframe stays isolated; service workers blocked; real page errors still detected');
 }finally{await context.close();}
}finally{await browser.close();}
