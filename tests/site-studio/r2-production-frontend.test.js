import test from 'node:test';
import assert from 'node:assert/strict';
import {releasedR2Endpoint,previewR2Endpoint,resolveMixedAssets} from '../../src/site-studio/r2-mixed-assets.mjs';
import {R2_TARGETS,fetchOwnerR2Image,publicR2AssetUrl} from '../../src/site-studio/r2-read-client.js';
import {uploadR2SiteImage} from '../../src/site-studio/r2-upload-client.js';
import {assertR2BuildConfig} from '../../src/site-studio/r2-thumbnail.mjs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const p=R2_TARGETS.production,t=R2_TARGETS.preview,projectId='11111111-1111-4111-8111-111111111111',assetId='ast_r2_fixture123';
const config={enabled:true,environment:'production',supabaseUrl:p.supabaseUrl,endpoint:p.endpoint,privateDelivery:true,productionReady:true,productionSchemaReady:true,publicEnforcement:true};
const token=(target,extra={})=>'aaa.'+Buffer.from(JSON.stringify({iss:target.supabaseUrl+'/auth/v1',role:'authenticated',...extra})).toString('base64url')+'.ccc';
test('Production endpoint is exact and requires all explicit release gates',()=>{
 assert.equal(releasedR2Endpoint(config),p.endpoint);
 for(const patch of [{enabled:false},{productionReady:false},{productionReady:undefined},{privateDelivery:false},{productionSchemaReady:false},{publicEnforcement:false},{supabaseUrl:t.supabaseUrl},{supabaseUrl:'https://other.supabase.co'},{endpoint:t.endpoint},{endpoint:p.endpoint.replace('blackjee-learn','other-account')},{endpoint:p.endpoint+'/path'},{endpoint:p.endpoint+'?x=1'},{environment:'development'}])assert.equal(releasedR2Endpoint({...config,...patch}),null);
 assert.equal(previewR2Endpoint(config),null);
 assert.equal(releasedR2Endpoint({...config,environment:'preview',supabaseUrl:t.supabaseUrl,endpoint:t.endpoint,productionReady:false}),t.endpoint);
});
test('build rejects Production without distinct release gates',()=>{
 const b={...config,readFlag:'true',uploadFlag:'true'};
 assert.doesNotThrow(()=>assertR2BuildConfig(b));
 for(const patch of [{productionReady:false},{productionSchemaReady:false},{publicEnforcement:false},{endpoint:t.endpoint},{readFlag:'false'}])assert.throws(()=>assertR2BuildConfig({...b,...patch}));
 assert.doesNotThrow(()=>assertR2BuildConfig({environment:'production',readFlag:'false',uploadFlag:'false'}));
});
test('both owner read and upload reject cross-project JWTs before transport',async()=>{
 for(const [target,other] of [[p,t],[t,p]])for(const accessToken of [token(other),token(target,{role:'service_role'}),token(target,{is_anonymous:true}),'aaa.bbb.ccc']){
  const args={endpoint:target.endpoint,projectId,assetId,accessToken,fetcher:()=>assert.fail('network')};
  await assert.rejects(fetchOwnerR2Image(args));await assert.rejects(uploadR2SiteImage({...args,file:new Blob(['x'],{type:'image/png'})}));
 }
});
test('Production owner read and PUT use the exact endpoint and no redirects',async()=>{
 const accessToken=token(p),calls=[];
 const args={endpoint:p.endpoint,projectId,assetId,accessToken,fetcher:async(url,init)=>{calls.push(init.method);assert.equal(url,p.endpoint+'/v1/assets/'+projectId+'/'+assetId);assert.equal(init.headers.Authorization,'Bearer '+accessToken);assert.equal(init.redirect,'error');return init.method==='GET'?new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'image/png','Content-Length':'3'}}):Response.json({code:'stored'},{status:201});}};
 const result=await fetchOwnerR2Image(args);assert.equal(result.size,3);
 assert.deepEqual(await uploadR2SiteImage({...args,file:new Blob(['x'],{type:'image/png'})}),{assetId});assert.deepEqual(calls,['GET','PUT']);
});
test('public mixed assets remain credential-free, disabled mode never falls back',async()=>{
 const args={assetIds:[assetId],projectId,resolveLegacy:()=>assert.fail('legacy')};
 assert.deepEqual(await resolveMixedAssets(args),{});
 const urls=await resolveMixedAssets({...args,endpoint:p.endpoint});
 assert.equal(urls[assetId],publicR2AssetUrl(p.endpoint,projectId,assetId));assert.equal(urls[assetId],p.endpoint+'/v1/public-assets/'+projectId+'/'+assetId);
});
test('actual Vercel prebuild guard enforces release environment',()=>{
 const env={...process.env,VERCEL:'1',VERCEL_ENV:'production',RENDER:'false',VITE_SUPABASE_URL:p.supabaseUrl,VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:p.supabaseUrl,VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY:'true',VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED:'true',VITE_SITE_TRIAL_ACTIVATION_ENABLED:'false',VITE_SITE_TEST_PAYMENT_LANE_ENABLED:'false',VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED:'false',VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY:'true',VITE_SITE_R2_PRODUCTION_READY:'true',VITE_SITE_R2_READ_ENABLED:'true',VITE_SITE_R2_UPLOAD_ENABLED:'true',VITE_SITE_R2_ENDPOINT:p.endpoint};
 for(const key of ["VITE_SITE_OWNER_PREVIEW_ENABLED","VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW","VITE_SITE_AFFILIATE_ENABLED","VITE_SITE_AFFILIATE_OPERATOR_ENABLED","VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED","VITE_SITE_AFFILIATE_DEMO_ENABLED","VITE_SITE_AFFILIATE_TEST_ENABLED"]) delete env[key];
 const script=fileURLToPath(new URL('../../scripts/check-vercel-env.mjs',import.meta.url));
 const run=patch=>spawnSync(process.execPath,[script],{env:{...env,...patch},encoding:'utf8'}).status;
 assert.equal(run({}),0);for(const patch of [{VITE_SITE_R2_PRODUCTION_READY:'false'},{VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY:'false'},{VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED:'false'},{VITE_SITE_R2_ENDPOINT:t.endpoint}])assert.equal(run(patch),1);
});
