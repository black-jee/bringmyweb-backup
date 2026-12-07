// First disposable customer acceptance: one unpublished draft, edit and reload.
// Never output credentials, account/project identifiers, tokens or response bodies.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const API='https://vctyqqzedytovfsayqae.supabase.co';
const KEY='sb_publishable_zpeF37y6b6McFayNlTqzrA_6c4z56Pn';
const OWNER_HASH='562dd43b20c46080e3b1c2e1662e3411e26f378ab8d1048f824e815d9d6dc9d1';
const PACKAGE='tpl_biostudio_v1';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const hash=s=>createHash('sha256').update(s).digest('hex');
const doc=JSON.parse(readFileSync(new URL('../src/site-studio/packages/bio-studio/default-data.json',import.meta.url),'utf8'));
const schema=JSON.parse(readFileSync(new URL('../src/site-studio/packages/bio-studio/schema.json',import.meta.url),'utf8'));
export async function runDraftAcceptance({email,password,request=fetch,expectedHash=OWNER_HASH,log=console.log}){
 let stage='configuration';
 const step=s=>{stage=s;log('QA stage: '+s);};
 try{
  assert.ok(typeof email==='string'&&email.length>0&&typeof password==='string'&&password.length>0);
  assert.equal(schema.packageId,PACKAGE);
  assert.equal(schema.packageVersion,'1.0.0');
  assert.equal(schema.documentSchemaVersion,1);
  let token;
  const send=async(path,body)=>{
   const response=await request(API+path,{method:body===undefined?'GET':'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200);
   return response.json();
  };
  step('testing001_password_login');
  const session=await send('/auth/v1/token?grant_type=password',{email,password});
  assert.ok(typeof session.access_token==='string'&&/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(session.access_token)&&session.access_token.length<=8192);
  token=session.access_token;
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
  assert.ok(UUID.test(claims.sub)&&UUID.test(claims.session_id)&&claims.role==='authenticated'&&claims.iss===API+'/auth/v1'&&claims.is_anonymous!==true&&hash(claims.sub)===expectedHash);
  step('verify_exact_disposable_identity');
  const user=await send('/auth/v1/user');
  assert.ok(user.id===claims.sub&&user.email_confirmed_at&&user.is_anonymous!==true);
  const profiles=await send('/rest/v1/profiles?select=platform_role&id=eq.'+claims.sub);
  // Testing001 has legacy organizer/owner profiles and no signup trigger.
  // This exact new customer has NO profile. Never provision elevated access.
  assert.deepEqual(profiles,[]);
  const inventory=()=>send('/rest/v1/site_projects?select=id&owner_user_id=eq.'+claims.sub+'&limit=2');
  assert.deepEqual(await inventory(),[]);
  step('create_single_unpublished_biostudio_draft');
  const original=structuredClone(doc);
  original.metadata={...original.metadata,templatePackageId:PACKAGE,templatePackageVersion:'1.0.0'};
  const created=await send('/rest/v1/rpc/create_site_draft',{p_name:'BMW disposable customer QA',p_package_id:PACKAGE,p_package_version:'1.0.0',p_schema_version:1,p_document:original});
  assert.ok(Array.isArray(created)&&created.length===1);
  const c=created[0];
  assert.ok(UUID.test(c.project_id)&&UUID.test(c.site_draft_id)&&Number.isSafeInteger(c.revision));
  assert.deepEqual(await inventory(),[{id:c.project_id}]);
  const load=async()=>{const r=await send('/rest/v1/rpc/load_site_draft',{p_site_draft_id:c.site_draft_id});assert.ok(Array.isArray(r)&&r.length===1);const d=r[0];assert.equal(d.site_draft_id,c.site_draft_id);assert.equal(d.package_id,PACKAGE);assert.equal(d.package_version,'1.0.0');assert.equal(d.schema_version,1);return d;};
  step('load_new_draft');
  const first=await load();
  assert.equal(first.revision,c.revision);
  assert.equal(first.document.site.title,original.site.title);
  step('edit_and_save_single_draft');
  const edited=structuredClone(first.document);
  edited.site.title='BMW disposable QA edited';
  const saved=await send('/rest/v1/rpc/save_site_draft',{p_site_draft_id:c.site_draft_id,p_expected_revision:first.revision,p_package_id:PACKAGE,p_package_version:'1.0.0',p_schema_version:1,p_document:edited});
  assert.ok(Number.isSafeInteger(saved)&&saved===first.revision+1);
  step('reload_and_verify_saved_revision');
  const after=await load();
  assert.equal(after.revision,saved);
  assert.equal(after.document.site.title,edited.site.title);
  assert.deepEqual(await inventory(),[{id:c.project_id}]);
  log('PASS: real Testing001 login, exact disposable identity, one BioStudio draft, save and reload');
  return true;
 }catch{log('STOP: customer QA incomplete at '+stage+'; no automatic retry or cleanup');return false;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF_NAME!=='preview/ui-reconstruction-20261206')throw Error('approved CI branch only');
 if(!await runDraftAcceptance({email:process.env.BMW_QA_EMAIL,password:process.env.BMW_QA_PASSWORD}))process.exitCode=1;
}
