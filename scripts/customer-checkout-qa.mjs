// One Test Mode order for exact disposable active trial, no payment capture.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const API='https://vctyqqzedytovfsayqae.supabase.co';
const KEY='sb_publishable_zpeF37y6b6McFayNlTqzrA_6c4z56Pn';
const EXPECTED={owner:'562dd43b20c46080e3b1c2e1662e3411e26f378ab8d1048f824e815d9d6dc9d1',project:'7af404958c76d7d6a75dc8fbca586ea957f6b5ee4c8dae8baed8aa224881d38f',draft:'5a1a97ed9965f7de3b55bf05c12033bc1c01b3d5c604fb3c360d12e2b7820509'};
const hash=x=>createHash('sha256').update(x).digest('hex');
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const one=rows=>{assert.ok(Array.isArray(rows)&&rows.length===1);return rows[0];};
export async function runCheckout({email,password,request=fetch,expected=EXPECTED,log=console.log}){
 let stage='configuration',token;
 const step=s=>{stage=s;log('QA stage: '+s);};
 try{
  assert.ok(email&&password);
  const send=async(path,body,anonymous=false)=>{
   const response=await request(API+path,{method:body===undefined?'GET':'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(!anonymous&&token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200);return response.json();
  };
  const rpc=(name,args,anonymous=false)=>send('/rest/v1/rpc/'+name,args,anonymous);
  step('verify_exact_fixture');
  const session=await send('/auth/v1/token?grant_type=password',{email,password});token=session.access_token;
  assert.ok(typeof token==='string'&&token.length<=8192&&/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(token));
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
  assert.ok(UUID.test(claims.sub)&&UUID.test(claims.session_id)&&claims.iss===API+'/auth/v1'&&claims.role==='authenticated'&&claims.is_anonymous!==true&&hash(claims.sub)===expected.owner);
  const user=await send('/auth/v1/user');assert.ok(user.id===claims.sub&&user.email_confirmed_at&&user.is_anonymous!==true);
  assert.deepEqual(await send('/rest/v1/profiles?select=platform_role&id=eq.'+claims.sub),[]);
  const p=one(await send('/rest/v1/site_projects?select=id,name,slug,status&owner_user_id=eq.'+claims.sub+'&limit=2'));
  assert.ok(UUID.test(p.id)&&hash(p.id)===expected.project&&p.name==='BMW disposable customer QA'&&p.status==='published'&&/^[a-z0-9-]{1,120}$/.test(p.slug));
  const d=one(await send('/rest/v1/site_drafts?select=id,revision,package_id,package_version,schema_version&project_id=eq.'+p.id+'&limit=2'));
  assert.ok(UUID.test(d.id)&&hash(d.id)===expected.draft&&d.revision===2&&d.package_id==='tpl_biostudio_v1'&&d.package_version==='1.0.0'&&d.schema_version===1);
  const loaded=one(await rpc('load_site_draft',{p_site_draft_id:d.id}));
  assert.equal(loaded.document.site.title,'BMW disposable QA edited');
  const entitlement=async()=>one(await rpc('get_my_site_publishing_entitlement',{p_project_id:p.id}));
  step('verify_active_trial_without_payment_history');
  const before=await entitlement();assert.equal(before.entitlement_status,'active');assert.equal(before.entitlement_type,'trial');assert.equal(Date.parse(before.expires_at)-Date.parse(before.starts_at),86400000);
  const history=()=>rpc('get_my_site_publishing_payment_history',{p_project_id:p.id,p_limit:10});
  assert.deepEqual(await history(),[]);
  const intent='8f992bd2-d52b-428a-91e7-2ab6d7af1101';
  const create=async()=>{const r=await request(API+'/functions/v1/create-site-test-payment-order',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token,'Content-Type':'application/json',Origin:'https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app'},body:JSON.stringify({projectId:p.id,planId:'publish_1_month',clientRequestId:intent}),redirect:'error',signal:AbortSignal.timeout(25000)});assert.equal(r.status,200);const o=await r.json();assert.ok(o.mode==='test'&&/^rzp_test_[A-Za-z0-9]+$/.test(o.keyId)&&/^order_[A-Za-z0-9_-]{1,120}$/.test(o.orderId)&&UUID.test(o.orderRecordId));assert.equal(o.amount,30000);assert.equal(o.currency,'INR');assert.equal(o.planId,'publish_1_month');return o;};
  step('create_exact_test_mode_order');
  const first=await create();
  step('replay_same_checkout_intent');
  const second=await create();assert.equal(second.orderId,first.orderId);assert.equal(second.orderRecordId,first.orderRecordId);
  step('verify_unpaid_order_and_unchanged_trial');
  const ledger=one(await history());assert.equal(ledger.order_id,first.orderRecordId);assert.equal(ledger.project_id,p.id);assert.equal(ledger.plan_id,'publish_1_month');assert.equal(ledger.amount_minor,30000);assert.equal(ledger.duration_days,30);assert.equal(ledger.currency,'INR');assert.equal(ledger.order_status,'created');assert.equal(ledger.paid_at,null);
  const after=await entitlement();assert.equal(after.entitlement_status,'active');assert.equal(after.entitlement_type,'trial');assert.equal(after.expires_at,before.expires_at);
  log('PASS: one verified Razorpay Test Mode order, same-intent replay, exact pricing, no payment or entitlement extension');
  return true;
 }catch{log('STOP: checkout QA incomplete at '+stage+'; no automatic retry');return false;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF_NAME!=='preview/ui-reconstruction-20261206')throw Error('approved CI branch only');
 if(!await runCheckout({email:process.env.BMW_QA_EMAIL,password:process.env.BMW_QA_PASSWORD}))process.exitCode=1;
}
