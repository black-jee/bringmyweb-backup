// Read-only acceptance for the existing disposable paid customer. No order or payment creation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const API='https://vctyqqzedytovfsayqae.supabase.co';
const KEY='sb_publishable_zpeF37y6b6McFayNlTqzrA_6c4z56Pn';
const EXPECTED={owner:'562dd43b20c46080e3b1c2e1662e3411e26f378ab8d1048f824e815d9d6dc9d1',project:'7af404958c76d7d6a75dc8fbca586ea957f6b5ee4c8dae8baed8aa224881d38f'};
export const START='2026-12-08T15:25:14.707146Z';
export const END='2027-01-07T15:25:14.707146Z';
const TARGETS=[['publish_3_months',70000,90],['publish_6_months',120000,180]];
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const hash=x=>createHash('sha256').update(x).digest('hex');
const one=rows=>{assert.ok(Array.isArray(rows)&&rows.length===1);return rows[0];};
export function micros(value){
 assert.equal(typeof value,'string');
 const m=value.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/);
 assert.ok(m);
 const seconds=Date.parse(m[1]+m[3]);assert.ok(Number.isSafeInteger(seconds));
 return BigInt(seconds)*1000n+BigInt((m[2]??'').padEnd(6,'0'));
}
export function validateQuote(q,target){
 const [id,amount,days]=target;
 assert.equal(q.source_plan_id,'publish_1_month');assert.equal(q.source_amount_minor,30000);
 assert.equal(micros(q.source_period_start),micros(START));assert.equal(micros(q.source_period_end),micros(END));
 assert.equal(q.target_plan_id,id);assert.equal(q.target_amount_minor,amount);assert.equal(q.target_duration_days,days);
 const now=micros(q.quote_as_of);assert.ok(now>=micros(START)&&now<micros(END));
 const remaining=(micros(END)-now)/1000000n;
 const credit=Number(30000n*remaining/(30n*86400n));
 assert.equal(q.unused_credit_minor,credit);assert.equal(q.amount_due_minor,amount-credit);
 assert.equal(q.package_id,'tpl_biostudio_v1');assert.equal(q.package_version,'1.0.0');assert.equal(q.schema_version,1);
 assert.ok(UUID.test(q.published_version_id));
 return q.published_version_id;
}
export async function runUpgradeQuotes({email,password,request=fetch,now=Date.now,log=console.log}){
 let stage='paid_period',token;
 const step=s=>{stage=s;log('QA stage: '+s);};
 try{
  // No authentication or network traffic before the paid period.
  const t=BigInt(now())*1000n;
  if(t<micros(START)||t>=micros(END)){log('STOP: exact paid period not eligible; no requests');return false;}
  assert.ok(email&&password);
  const send=async(path,body)=>{
   const response=await request(API+path,{method:body===undefined?'GET':'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200);return response.json();
  };
  const rpc=(name,args)=>send('/rest/v1/rpc/'+name,args);
  step('verify_exact_paid_fixture');
  const session=await send('/auth/v1/token?grant_type=password',{email,password});token=session.access_token;
  assert.ok(typeof token==='string'&&token.length<=8192&&/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(token));
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
  assert.ok(UUID.test(claims.sub)&&UUID.test(claims.session_id)&&claims.iss===API+'/auth/v1'&&claims.role==='authenticated'&&claims.is_anonymous!==true&&hash(claims.sub)===EXPECTED.owner);
  const user=await send('/auth/v1/user');assert.ok(user.id===claims.sub&&user.email_confirmed_at&&user.is_anonymous!==true);
  assert.deepEqual(await send('/rest/v1/profiles?select=platform_role&id=eq.'+claims.sub),[]);
  const p=one(await send('/rest/v1/site_projects?select=id,status&owner_user_id=eq.'+claims.sub+'&limit=2'));
  assert.ok(UUID.test(p.id)&&hash(p.id)===EXPECTED.project&&p.status==='published');
  const entitlement=()=>rpc('get_my_site_publishing_entitlement',{p_project_id:p.id});
  const history=()=>rpc('get_my_site_publishing_payment_history',{p_project_id:p.id,p_limit:10});
  const before=await entitlement(),ent=one(before);
  assert.equal(ent.entitlement_status,'active');assert.equal(ent.entitlement_type,'paid');
  assert.equal(micros(ent.starts_at),micros(START));assert.equal(micros(ent.expires_at),micros(END));
  const ledgerBefore=await history(),paid=one(ledgerBefore);
  assert.equal(paid.project_id,p.id);assert.equal(paid.plan_id,'publish_1_month');assert.equal(paid.amount_minor,30000);assert.equal(paid.currency,'INR');assert.equal(paid.duration_days,30);assert.equal(paid.order_status,'paid');
  assert.ok(paid.paid_at&&paid.provider_order_reference_masked&&paid.provider_payment_reference_masked);
  let published;
  for(const target of TARGETS){
   step('quote_'+target[0]);
   const quote=one(await rpc('get_site_test_payment_upgrade_quote',{p_project_id:p.id,p_target_plan_id:target[0]}));
   const version=validateQuote(quote,target);
   if(published)assert.equal(version,published);
   published=version;
   log('PASS '+target[0]+': exact server quote, remaining-value credit and template identity');
  }
  step('verify_no_mutation');
  assert.deepEqual(await entitlement(),before);assert.deepEqual(await history(),ledgerBefore);
  log('PASS: both upgrade quotes; unchanged payment history and entitlement; no new order or charge');
  return true;
 }catch{log('STOP: upgrade quote QA incomplete at '+stage+'; no automatic retry');return false;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF_NAME!=='preview/ui-reconstruction-20261206')throw Error('approved CI branch only');
 if(!await runUpgradeQuotes({email:process.env.BMW_QA_EMAIL,password:process.env.BMW_QA_PASSWORD}))process.exitCode=1;
}
