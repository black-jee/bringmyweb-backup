// Real application and locked SDK; in-memory synthetic HTTP transport.
// Not a test of hosted credentials or database RLS.
import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import {chromium} from "playwright";
import {getUniversalFormLibraryDefinition} from "../../src/site-studio/forms/universal-form-library.js";
import {validateSitePrivacyConfig} from "../../src/site-studio/forms/privacy-contract.js";
const origin="http://127.0.0.1:4178",host="vctyqqzedytovfsayqae.supabase.co",pkg="tpl_skillbridge_education_v1";
const a="10000000-0000-4000-8000-000000000001",b="10000000-0000-4000-8000-000000000002",p="20000000-0000-4000-8000-000000000001",d="30000000-0000-4000-8000-000000000001",slug="combined-learning",stamp="2026-12-12T12:00:00Z";
const exp=Math.floor(Date.now()/1000)+3600,enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
function session(id,email,name){return {access_token:[enc({alg:"HS256",typ:"JWT"}),enc({sub:id,aud:"authenticated",role:"authenticated",aal:"aal1",exp}),"synthetic-not-signed"].join("."),refresh_token:"fixture-"+id,expires_at:exp,expires_in:3600,token_type:"bearer",user:{id,email,aud:"authenticated",role:"authenticated",created_at:stamp,email_confirmed_at:stamp,app_metadata:{provider:"email",providers:["email"]},user_metadata:{display_name:name},identities:[]}};}
const A=session(a,"owner-a@example.test","Owner A"),B=session(b,"owner-b@example.test","Owner B");
const starter=JSON.parse(await readFile("src/site-studio/packages/skillbridge-education/default-data.json","utf8")),manifest=JSON.parse(await readFile("src/site-studio/packages/skillbridge-education/schema.json","utf8"));
const doc=structuredClone(starter);doc.metadata.templatePackageId=pkg;
const form=getUniversalFormLibraryDefinition("contact-form");
const privacy={contract:"dimw.site-privacy",contractVersion:"1.0.0",noticeVersion:"1.0.0",dataFiduciary:{name:"Synthetic Learning",contactEmail:"privacy@example.test",grievanceEmail:"grievance@example.test"},privacyPolicyUrl:"https://example.test/privacy",rightsInstructions:"Email the privacy contact to request access, correction or erasure.",recipientCategories:["The website owner and authorised staff"],purposes:[{purposeId:"respond_to_enquiry",title:"Respond to your enquiry",description:"Use your contact details and message to respond to the request you sent.",kind:"service",processingGround:"consent",retention:{anchor:"closed_at",days:120}}],fieldPurposeMap:Object.fromEntries(form.fields.map(f=>[f.fieldId,"respond_to_enquiry"])),intendedAudience:"adults",highRiskProcessing:false,ownerReviewedProcessingGrounds:true,ownerApprovedAt:stamp};
assert.deepEqual(validateSitePrivacyConfig(privacy,form),[]);
const structured=structuredClone(doc);structured.sections.push({id:"sec_combined_form",type:"universal_form",enabled:true,props:{formConfig:form}});
const project={id:p,name:"Combined Learning",slug,status:"published",updated_at:stamp,owner_user_id:a},draft={id:d,project_id:p,owner_user_id:a,updated_at:stamp,package_id:pkg,document:starter};
const browser=await chromium.launch({headless:true});await mkdir("artifacts/combined-journey",{recursive:true});
try{
for(const [width,height] of [[320,700],[360,800],[390,844],[412,915],[768,1024],[1024,600],[1280,800],[1440,900],[1920,1080],[844,390]]){
 const primary=width===390||width===1440,ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",reducedMotion:"reduce"});
 const legacy=[],responses=[],requests=[],unexpected=[],errors=[],names={[a]:"Owner A",[b]:"Owner B"};let published=doc;
 try{
 await ctx.route("**/*",async route=>{
  const q=route.request(),u=new URL(q.url()),method=q.method(),path=u.pathname;
  if(u.origin===origin&&["GET","HEAD"].includes(method))return route.continue();
  if(u.hostname!==host){if(["image","font","stylesheet"].includes(q.resourceType()))return route.abort();unexpected.push(method+" "+u.origin+path);return route.abort();}
  const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS","access-control-allow-headers":q.headers()["access-control-request-headers"]||"authorization,apikey,x-client-info,content-type","access-control-expose-headers":"content-range","content-type":"application/json"};
  if(method==="OPTIONS")return route.fulfill({status:204,headers});
  const actor=q.headers().authorization==="Bearer "+A.access_token?a:q.headers().authorization==="Bearer "+B.access_token?b:null,body=q.postDataJSON(),query=u.searchParams;
  requests.push({method,path,actor,query:u.search});
  const reply=(status,data,extra={})=>route.fulfill({status,headers:{...headers,...extra},body:method==="HEAD"||status===204?"":JSON.stringify(data)});
  const rows=rs=>reply(200,q.headers().accept?.includes("vnd.pgrst.object+json")?(rs[0]??null):rs,{"content-range":rs.length?"0-"+(rs.length-1)+"/"+rs.length:"*/0"});
  const deny=()=>reply(403,{code:"42501",message:"Synthetic access denied"});
  if(path==="/auth/v1/token"&&method==="POST"&&query.get("grant_type")==="password")return body.email===A.user.email?reply(200,A):body.email===B.user.email?reply(200,B):deny();
  if(path==="/auth/v1/user"&&actor&&["GET","PUT"].includes(method)){if(method==="PUT"){assert.equal(actor,a);assert.deepEqual(body,{password:"FixtureNewPassword123!"});}return reply(200,actor===a?A.user:B.user);}
  if(path==="/auth/v1/logout"&&actor&&method==="POST")return reply(204,null);
  if(path==="/rest/v1/rpc/get_published_site"&&method==="POST")return reply(200,body.p_slug===slug?[{project_id:p,document:published,privacy_configs:published===structured?privacy:{}}]:[]);
  if(path==="/rest/v1/rpc/submit_site_enquiry"&&method==="POST"){
   if(body.p_slug!==slug||published!==doc)return deny();
   legacy.push({id:"40000000-0000-4000-8000-000000000001",project_id:p,owner_user_id:a,sender_name:body.p_sender_name,sender_email:body.p_sender_email,sender_phone:body.p_sender_phone,message:body.p_message,created_at:stamp});return reply(200,legacy.at(-1).id);
  }
  if(path==="/rest/v1/rpc/submit_site_form"&&method==="POST"){
   const s=body.p_submission;if(body.p_slug!==slug||published!==structured||s?.privacyChoices?.respond_to_enquiry!==true)return deny();
   responses.push({id:"50000000-0000-4000-8000-000000000001",project_id:p,owner_user_id:a,form_id:s.formId,form_version:s.formVersion,form_title_snapshot:s.formTitleSnapshot,answers_snapshot:s.answers,summary_snapshot:s.summary,status:"unread",submitted_at:stamp,expires_at:null,retention_anchor_pending:true});return reply(200,responses.at(-1).id);
  }
  if(!actor){unexpected.push(method+" unauthenticated "+path);return deny();}
  const filter=(xs,key)=>{const v=query.get(key);if(!v)return xs;if(v.startsWith("eq."))return xs.filter(x=>String(x[key])===v.slice(3));if(v.startsWith("in.("))return xs.filter(x=>v.slice(4,-1).split(",").includes(String(x[key])));throw Error("Unexpected filter "+key);};
  if(method==="GET"&&path==="/rest/v1/profiles"){assert.equal(query.get("id"),"eq."+actor);return rows([{platform_role:"member"}]);}
  if(method==="GET"&&path==="/rest/v1/site_projects"){assert.equal(query.get("owner_user_id"),"eq."+actor);return rows(filter(actor===a?[project]:[],"id"));}
  if(method==="GET"&&path==="/rest/v1/site_drafts"){assert.equal(query.get("owner_user_id"),"eq."+actor);return rows(filter(actor===a?[draft]:[],"project_id"));}
  if(["GET","HEAD"].includes(method)&&path==="/rest/v1/site_enquiries"){assert.equal(query.get("owner_user_id"),"eq."+actor);assert.ok(query.has("project_id"));return rows(filter(legacy.filter(x=>x.owner_user_id===actor),"project_id"));}
  if(["GET","HEAD"].includes(method)&&path==="/rest/v1/site_form_submissions"){assert.ok(query.has("project_id"));return rows(filter(responses.filter(x=>x.owner_user_id===actor),"project_id"));}
  if(method==="PATCH"&&path==="/rest/v1/site_form_submissions"){assert.deepEqual(Object.keys(body),["status"]);const match=filter(filter(responses.filter(x=>x.owner_user_id===actor),"project_id"),"id");if(match.length!==1)return deny();match[0].status=body.status;return rows(match);}
  if(path.startsWith("/rest/v1/rpc/")&&method==="POST"){
   const name=path.split("/").at(-1);
   if(name==="load_site_draft")return reply(200,actor===a&&body.p_site_draft_id===d?[{site_draft_id:d,revision:1,package_id:pkg,package_version:manifest.packageVersion,schema_version:manifest.documentSchemaVersion,document:starter}]:[]);
   if(name==="get_my_site_legal_publication_status")return actor===a&&body.p_project_id===p?reply(200,{policy_review_required:false}):deny();
   if(name==="site_project_has_public_entitlement")return reply(200,actor===a&&body.p_project_id===p);
   if(name==="get_my_site_publishing_entitlement")return actor===a&&body.p_project_id===p?reply(200,{entitlement_status:"active",entitlement_type:"paid",expires_at:"2099-01-01T00:00:00Z"}):deny();
   if(name==="finance_v2_my_history")return deny();
   if(name==="finance_v2_catalogue"){assert.equal(actor,b);assert.ok(["tpl_biostudio_v1",pkg].includes(body.p_package));return reply(200,{package_id:body.p_package,currency:"INR",plans:[{id:"fixture-plan",label:"Synthetic plan",days:30,amount_minor:50000}]});}
   if(name==="get_my_customer_identity")return reply(200,{display_name:names[actor],verified_email:actor===a?A.user.email:B.user.email,billing:null});
   if(name==="update_my_customer_display_name"){names[actor]=body.p_name;return reply(200,{display_name:names[actor]});}
   if(name==="bmw_affiliate_attribute"){assert.equal(body.p_code,"COMBINEDTEST01");return reply(200,true);}
  }
  unexpected.push(method+" "+path);return route.abort();
 });
 const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
 const fit=async label=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"overflow "+label+" "+width);assert.equal(await page.locator(".public-entry-error").count(),0);await page.screenshot({path:"artifacts/combined-journey/"+label+"-"+width+"x"+height+".png",fullPage:true,animations:"disabled"});};
 const login=async(session,target,ref=false)=>{
  await page.goto(origin+"/login?next="+encodeURIComponent(target)+(ref?"&ref=COMBINEDTEST01":""));
  await page.getByRole("heading",{name:"Welcome back."}).waitFor();
  if(ref)await page.waitForFunction(()=>JSON.parse(localStorage.getItem("bmw:affiliate-referral:v1")||"null")?.code==="COMBINEDTEST01");
  await page.locator("#email").fill(session.user.email);await page.locator("#password").fill("FixturePassword123!");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();await page.waitForURL(u=>u.pathname==="/studio");
 };
 const logout=async()=>{
  await page.getByRole("button",{name:"Account profile",exact:true}).click();
  await page.getByRole("region",{name:"Account menu"}).getByRole("button",{name:"Sign out",exact:true}).click();
  await page.waitForURL(u=>u.pathname==="/login");await page.getByRole("heading",{name:"Welcome back."}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem("sb-vctyqqzedytovfsayqae-auth-token")),null);
 };
 if(primary){
  await page.goto(origin+"/site/"+slug);const f=page.locator('[data-section-type="enquiry_form"] form');
  await f.locator('input[name="name"]').fill("Synthetic legacy visitor");await f.locator('input[name="email"]').fill("legacy@example.test");await f.locator('textarea[name="message"]').fill("Legacy message to exact owner");
  await f.locator('button[type="submit"]').click();await f.getByRole("status").filter({hasText:"Thank you"}).waitFor();
  assert.equal(legacy.length,1);
  published=structured;await page.reload();const uf=page.locator('[data-form-id="'+form.formId+'"] form');await uf.waitFor();
  const values={full_name:"Synthetic structured visitor",email:"structured@example.test",phone:"",subject:"Structured subject",message:"Structured answer to exact owner"};
  for(const field of form.fields){assert.ok(Object.hasOwn(values,field.fieldId));if(values[field.fieldId])await uf.locator('[name="'+field.fieldId+'"]').fill(values[field.fieldId]);}
  await uf.locator('button[type="submit"]').click();assert.equal(responses.length,0);
  await uf.locator('[name="privacy_consent_respond_to_enquiry"]').check();await uf.locator('button[type="submit"]').click();
  await uf.getByRole("status").filter({hasText:form.successMessage?.headline||"Your response has been received."}).waitFor();assert.equal(responses.length,1);
  await login(A,"/studio?page=inbox&project="+p,true);
  const card=page.locator(".dimw-unified-response-card").filter({hasText:"Synthetic structured visitor"});await card.waitFor();
  assert.match(await card.innerText(),/Structured answer to exact owner/);
  assert.match(await page.locator(".studio-enquiry-card").filter({hasText:"Synthetic legacy visitor"}).innerText(),/Legacy message to exact owner/);
  await card.getByRole("button",{name:"Mark read"}).click();await card.locator(".dimw-response-status.is-read").waitFor();assert.equal(responses[0].status,"read");
  assert.ok(requests.some(r=>r.actor===a&&r.path.endsWith("/site_enquiries")&&new URLSearchParams(r.query).get("project_id")==="eq."+p));await fit("owner-inbox");
  await logout();await login(B,"/studio?page=inbox&project="+p);
  await page.getByText("This website is unavailable in your workspace.",{exact:false}).first().waitFor();
  assert.equal(await page.locator(".studio-enquiry-card,.dimw-unified-response-card").count(),0);assert.ok(!(await page.locator("body").innerText()).includes("Structured answer to exact owner"));await fit("wrong-owner");await logout();
 }
 await login(A,"/studio?page=profile",!primary);await page.getByRole("heading",{name:"Profile & security",exact:true}).waitFor();
 const details=page.getByRole("region",{name:"Account details"});await details.getByLabel("Full name").fill("Owner A revised");await details.getByRole("button",{name:/save/i}).click();await details.getByRole("status").filter({hasText:"Account name saved."}).waitFor();assert.equal(names[a],"Owner A revised");assert.equal(names[b],"Owner B");
 await page.locator("#studio-profile-new-password").fill("FixtureNewPassword123!");await page.locator("#studio-profile-confirm-password").fill("DifferentPassword123!");await page.getByRole("button",{name:"Update password",exact:true}).click();await page.getByRole("alert").filter({hasText:"The passwords do not match."}).waitFor();assert.equal(requests.filter(r=>r.method==="PUT"&&r.path==="/auth/v1/user").length,0);
 await page.locator("#studio-profile-confirm-password").fill("FixtureNewPassword123!");await page.getByRole("button",{name:"Update password",exact:true}).click();await page.getByText("Your password has been updated.",{exact:true}).waitFor();assert.equal(requests.filter(r=>r.method==="PUT"&&r.path==="/auth/v1/user"&&r.actor===a).length,1);await fit("profile");
 await page.waitForFunction(()=>localStorage.getItem("bmw:affiliate-referral:v1")===null);
 const before=legacy.length+responses.length,offset=requests.length;
 await page.goto(origin+"/studio?page=template-preview&template="+pkg);
 const preview=page.locator(".studio-template-preview-frame");await preview.waitFor();
 const previewForm=preview.locator('[data-section-type="enquiry_form"] form');await previewForm.waitFor();
 for(const size of ["Desktop","Tablet","Mobile"]){
  await page.getByRole("group",{name:"Preview device size"}).getByRole("button",{name:size,exact:true}).click();
  assert.equal(await previewForm.locator('button[type="submit"]').isDisabled(),true);
  assert.equal(await previewForm.locator('input[name="name"]').isDisabled(),true);
  assert.equal(legacy.length+responses.length,before);
 }
 const sample=page.getByRole("group",{name:"Sample content"});
 if(await sample.count()){
  await sample.getByRole("button",{name:"Without samples"}).click();
  assert.equal(await previewForm.locator('button[type="submit"]').isDisabled(),true);
  await sample.getByRole("button",{name:"With samples"}).click();
 }
 assert.equal(requests.slice(offset).filter(r=>/\/(submit_site_enquiry|submit_site_form|create_site_draft|save_site_draft|publish_site_version)$/.test(r.path)).length,0);
 assert.equal(legacy.length+responses.length,before);
 await fit("template-preview");
 await page.getByRole("button",{name:"Templates",exact:true}).click();
 await page.locator(".studio-reference-shell").waitFor();
 await page.goto(origin+"/studio?page=profile");
 await page.getByRole("heading",{name:"Profile & security",exact:true}).waitFor();
 await logout();await login(B,"/studio?page=profile");await page.getByRole("heading",{name:"Profile & security",exact:true}).waitFor();const bname=page.getByRole("region",{name:"Account details"}).getByLabel("Full name");await bname.waitFor();assert.equal(await bname.inputValue(),"Owner B");assert.ok(!(await page.locator("body").innerText()).includes(A.user.email));await fit("account-switch");
 await page.goto(origin+"/studio");await page.getByRole("heading",{name:"Create your first website",exact:true}).waitFor();assert.equal(await page.getByText("Combined Learning",{exact:true}).count(),0);await fit("new-account-empty");
 // Actual first-time account navigation; opening a design does not create or publish.
 const onboardingOffset=requests.length;
 await page.getByRole("button",{name:"Create website",exact:true}).click();
 await page.getByRole("heading",{name:"Templates",exact:true}).waitFor();
 const cards=page.locator(".bmw-template-card");
 await cards.first().waitFor();
 assert.deepEqual((await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.templateId))).sort(),["tpl_biostudio_v1",pkg].sort());
 for(const packageId of ["tpl_biostudio_v1",pkg]){
  const card=page.locator('.bmw-template-card[data-template-id="'+packageId+'"]');
  const name=await card.getByRole("heading",{level:3}).innerText();
  await card.getByRole("button",{name:"Open full preview of "+name,exact:true}).click();
  await page.waitForURL(u=>u.searchParams.get("page")==="template-preview"&&u.searchParams.get("template")===packageId);
  await page.locator(".studio-template-preview-frame").waitFor();
  await page.getByRole("button",{name:"Use this template",exact:true}).click();
  await page.waitForURL(u=>u.searchParams.get("page")==="template-start"&&u.searchParams.get("template")===packageId);
  const start=page.getByRole("region",{name:"Start your website"});
  await start.getByRole("heading",{name:"Create your website",exact:true}).waitFor();
  assert.equal(await start.locator(".fv2-site-name").innerText(),name);
  await start.getByText("Synthetic plan",{exact:false}).waitFor();
  assert.equal(await start.getByRole("button",{name:"Start editing for free",exact:true}).isEnabled(),true);
  assert.equal(await start.getByText("No payment or plan commitment required.",{exact:true}).count(),1);
  await fit("first-time-template-start-"+packageId);
  await start.getByRole("button",{name:/Back to designs/}).click();
  await page.waitForURL(u=>u.searchParams.get("page")==="template-preview"&&u.searchParams.get("template")===packageId);
  await page.getByRole("button",{name:"Templates",exact:true}).click();
  await cards.first().waitFor();
 }
 assert.equal(requests.slice(onboardingOffset).filter(r=>r.method==="PATCH"||r.method==="PUT"||r.method==="DELETE"||/\/(create_site_draft|save_site_draft|publish_site_version|submit_site_enquiry|submit_site_form)$/.test(r.path)).length,0);
 assert.deepEqual(requests.slice(onboardingOffset).filter(r=>r.path.endsWith("/finance_v2_catalogue")).map(r=>r.actor),[b,b]);
 await page.getByRole("button",{name:"Back to My Sites",exact:true}).click();
 await page.getByRole("heading",{name:"Create your first website",exact:true}).waitFor();
 await logout();
 assert.ok(requests.some(r=>r.actor===a&&r.path.endsWith("/bmw_affiliate_attribute")));assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);console.log("PASS signed-in and synthetic inbox",width,height,primary);
 }finally{await ctx.close();}
}
}finally{await browser.close();}
