// One-time free trial and republish acceptance for the exact disposable fixture.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const API='https://vctyqqzedytovfsayqae.supabase.co';
const KEY='sb_publishable_zpeF37y6b6McFayNlTqzrA_6c4z56Pn';
const EXPECTED={owner:'562dd43b20c46080e3b1c2e1662e3411e26f378ab8d1048f824e815d9d6dc9d1',project:'7af404958c76d7d6a75dc8fbca586ea957f6b5ee4c8dae8baed8aa224881d38f',draft:'5a1a97ed9965f7de3b55bf05c12033bc1c01b3d5c604fb3c360d12e2b7820509'};
const hash=x=>createHash('sha256').update(x).digest('hex');
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const one=rows=>{assert.ok(Array.isArray(rows)&&rows.length===1);return rows[0];};
export async function runTrial({email,password,request=fetch,expected=EXPECTED,log=console.log}){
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
  assert.ok(UUID.test(p.id)&&hash(p.id)===expected.project&&p.name==='BMW disposable customer QA'&&p.status==='draft'&&/^[a-z0-9-]{1,120}$/.test(p.slug));
  const d=one(await send('/rest/v1/site_drafts?select=id,revision,package_id,package_version,schema_version&project_id=eq.'+p.id+'&limit=2'));
  assert.ok(UUID.test(d.id)&&hash(d.id)===expected.draft&&d.revision===2&&d.package_id==='tpl_biostudio_v1'&&d.package_version==='1.0.0'&&d.schema_version===1);
  const loaded=one(await rpc('load_site_draft',{p_site_draft_id:d.id}));
  assert.equal(loaded.document.site.title,'BMW disposable QA edited');
  const entitlement=async()=>one(await rpc('get_my_site_publishing_entitlement',{p_project_id:p.id}));
  const publicRead=()=>rpc('get_published_site',{p_slug:p.slug},true);
  step('verify_unpublished_and_eligible');
  const before=await entitlement();assert.equal(before.entitlement_status,'eligible');assert.equal(before.entitlement_type,'trial');assert.deepEqual(await publicRead(),[]);
  const publish=()=>rpc('publish_site_version',{p_site_draft_id:d.id,p_expected_revision:2});
  step('activate_free_trial');
  const first=one(await publish());assert.equal(first.project_id,p.id);assert.equal(first.slug,p.slug);assert.ok(UUID.test(first.version_id));
  const active=await entitlement();assert.equal(active.entitlement_status,'active');assert.equal(active.entitlement_type,'trial');
  const start=Date.parse(active.starts_at),end=Date.parse(active.expires_at);
  assert.ok(Number.isFinite(start)&&end-start===86400000);
  step('verify_public_document');
  const published=one(await publicRead());assert.equal(published.project_id,p.id);assert.equal(published.document.site.title,'BMW disposable QA edited');
  step('republish_existing_trial');
  const second=one(await publish());assert.equal(second.project_id,p.id);assert.equal(second.slug,p.slug);assert.ok(UUID.test(second.version_id));assert.ok(second.version_number>=first.version_number);
  const after=await entitlement();assert.equal(after.entitlement_status,'active');assert.equal(after.entitlement_type,'trial');assert.equal(Date.parse(after.starts_at),start);assert.equal(Date.parse(after.expires_at),end);
  assert.equal(one(await publicRead()).project_id,p.id);
  log('PASS: exact fixture trial activated, 24 hours, public saved document, republish without expiry extension');
  return true;
 }catch{log('STOP: trial QA incomplete at '+stage+'; no automatic retry');return false;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF_NAME!=='preview/ui-reconstruction-20261206')throw Error('approved CI branch only');
 if(!await runTrial({email:process.env.BMW_QA_EMAIL,password:process.env.BMW_QA_PASSWORD}))process.exitCode=1;
}
