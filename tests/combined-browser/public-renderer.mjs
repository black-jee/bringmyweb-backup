// Actual published-site app and renderers, with intercepted synthetic PostgREST.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
import {BIO_PALETTES,BIO_STYLES,BIO_HEADERS,BIO_PRODUCTS,BIO_FONTS,BIO_BUTTONS,BIO_CONTACTS,BIO_FOOTERS,BIO_SECTION_LAYOUTS,applyBioDesign,applyBioStyle,applyBioSectionLayout,resolveBioDesign,bioThemeVariables} from "../../src/site-studio/packages/bio-studio/design-presets.js";
import {SKILL_PALETTES,SKILL_STYLES,applySkillPalette,applySkillStyle,skillThemeVariables} from "../../src/site-studio/packages/skillbridge-education/design-presets.js";
const origin="http://127.0.0.1:4178",host="vctyqqzedytovfsayqae.supabase.co";
const bioId="tpl_biostudio_v1",skillId="tpl_skillbridge_education_v1",project="10000000-0000-4000-8000-000000000010",slug="fixture-learning";
const load=async name=>JSON.parse(await readFile("src/site-studio/packages/"+name+"/default-data.json","utf8"));
const bio=await load("bio-studio"),skill=await load("skillbridge-education");
bio.metadata.templatePackageId=bioId;skill.metadata.templatePackageId=skillId;
bio.sections.find(s=>s.type==="contact_info").props.whatsapp="+12025550123";
const variants=[];
const add=(kind,name,doc)=>variants.push({kind,name,doc});
add("bio","default",bio);add("skill","default",skill);
for(const id of Object.keys(BIO_STYLES))add("bio","style-"+id,applyBioStyle(bio,id));
for(const id of Object.keys(BIO_PALETTES))add("bio","palette-"+id,applyBioDesign(bio,{palette:id}));
for(const [key,values] of Object.entries({header:BIO_HEADERS,products:BIO_PRODUCTS,font:BIO_FONTS,button:BIO_BUTTONS,contact:BIO_CONTACTS,footer:BIO_FOOTERS}))for(const id of values)add("bio",key+"-"+id,applyBioDesign(bio,{[key]:id}));
for(const [type,layouts] of Object.entries(BIO_SECTION_LAYOUTS))for(const id of layouts){
 const d=applyBioSectionLayout(bio,type,id);
 d.sections=d.sections.map(s=>s.type===type?{...s,enabled:true}:s);
 add("bio",type+"-layout-"+id,d);
}
for(const id of Object.keys(SKILL_STYLES))add("skill","style-"+id,applySkillStyle(skill,id));
for(const id of Object.keys(SKILL_PALETTES))add("skill","palette-"+id,applySkillPalette(skill,id));
// Cross-product covers the 96 supported style/palette combinations; skip
// duplicate serialized documents already exercised by the one-factor cases.
let combinations=0;
function addPair(kind,name,doc){combinations++;if(!variants.some(v=>v.kind===kind&&JSON.stringify(v.doc)===JSON.stringify(doc)))add(kind,name,doc);}
for(const style of Object.keys(BIO_STYLES))for(const palette of Object.keys(BIO_PALETTES))addPair("bio","pair-"+style+"-"+palette,applyBioDesign(applyBioStyle(bio,style),{palette}));
for(const style of Object.keys(SKILL_STYLES))for(const palette of Object.keys(SKILL_PALETTES))addPair("skill","pair-"+style+"-"+palette,applySkillPalette(applySkillStyle(skill,style),palette));
assert.equal(combinations,96);
const schema=JSON.parse(await readFile("src/site-studio/packages/skillbridge-education/schema.json","utf8"));
for(const sec of schema.sections||[]){
 const layouts=sec.propsSchema?.properties?.layoutVariant?.enum||[];
 if(!skill.sections.some(s=>s.type===sec.type))continue;
 for(const id of layouts){const d=structuredClone(skill);const section=d.sections.find(s=>s.type===sec.type);section.enabled=true;section.props.layoutVariant=id;add("skill",sec.type+"-layout-"+id,d);}
}
const formStyles=schema.sections.find(s=>s.type==="enquiry_form").propsSchema.properties.formStyle.enum;
for(const style of formStyles){
 const d=structuredClone(skill);d.sections.find(s=>s.type==="enquiry_form").props.formStyle=style;add("skill","form-style-"+style,d);
}
for(const sec of schema.sections.filter(s=>!s.required&&s.type!=="universal_form")){
 const d=structuredClone(skill);const existing=d.sections.find(s=>s.type===sec.type);
 if(existing)existing.enabled=true;
 else d.sections.splice(d.sections.length-1,0,{id:"sec_fixture_"+sec.type,type:sec.type,enabled:true,props:structuredClone(sec.defaultProps)});
 add("skill","optional-"+sec.type,d);
}
const browser=await chromium.launch({headless:true});await mkdir("artifacts/combined-public",{recursive:true});
let count=0;
try{
 for(const [width,height] of [[390,844],[1440,900],[320,700],[360,800],[412,915],[768,1024],[1024,600],[1280,800],[1920,1080],[844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",reducedMotion:"reduce"});let current,deny=false,availability="available",rejectSubmission=false;const requests=[],unexpected=[],errors=[];
  try{
   await ctx.route("**/*",async route=>{
    const q=route.request(),u=new URL(q.url()),method=q.method();
    if(u.origin===origin&&["GET","HEAD"].includes(method))return route.continue();
    if(u.hostname!==host){if(["image","font","stylesheet"].includes(q.resourceType()))return route.abort();unexpected.push(method+" "+u.origin+u.pathname);return route.abort();}
    const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":q.headers()["access-control-request-headers"]||"authorization,apikey,x-client-info,content-type","content-type":"application/json"};
    if(method==="OPTIONS")return route.fulfill({status:204,headers});
    const payload=q.postDataJSON();requests.push({path:u.pathname,method,payload});
    const reply=(status,data)=>route.fulfill({status,headers,body:JSON.stringify(data)});
    if(method==="POST"&&u.pathname==="/rest/v1/rpc/get_public_site_availability"){assert.deepEqual(payload,{p_slug:slug});return reply(200,availability);}
    if(method==="POST"&&u.pathname==="/rest/v1/rpc/get_published_site"){assert.deepEqual(payload,{p_slug:slug});return reply(200,deny?[]:[{project_id:project,document:current,privacy_configs:{}}]);}
    if(method==="POST"&&u.pathname==="/rest/v1/rpc/submit_site_enquiry")return rejectSubmission?reply(403,{code:"42501",message:"Synthetic denied"}):reply(200,null);
    unexpected.push(method+" "+u.pathname);return route.abort();
   });
   const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
   const open=async(doc,name)=>{current=doc;await page.goto(origin+"/site/"+slug+"?case="+encodeURIComponent(name));};
   const fit=async name=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"public horizontal overflow "+name+" "+width);};
   const submitted=()=>requests.filter(x=>x.path.endsWith("/submit_site_enquiry"));
   // All individual layouts, palettes, form styles and optional sections at all ten widths.
   // Keep every existing deduplicated style/palette combination at both primary widths.
   for(const v of (width===390||width===1440?variants:variants.filter(x=>!x.name.startsWith("pair-")))){
    const prior=submitted().length;
    await open(v.doc,v.kind+"-"+v.name);
    const root=page.locator(v.kind==="bio"?".bio-studio":".skillbridge-template");
    await root.waitFor();await fit(v.name);
    // Assert the actual rendered section identity/layout, not just the document
    // fed into the renderer. Hidden sections must remain absent.
    for(const section of v.doc.sections){
     const rendered=root.locator('[data-section-id="'+section.id+'"]');
     if(section.enabled===false){assert.equal(await rendered.count(),0,"hidden section rendered: "+section.type);continue;}
     assert.equal(await rendered.count(),1,"missing/duplicate section: "+section.type);
     if(section.props?.layoutVariant)assert.equal(await rendered.getAttribute("data-layout-variant"),section.props.layoutVariant,"layout binding: "+v.name+" "+section.type);
    }
    const theme=v.kind==="bio"?bioThemeVariables(resolveBioDesign(v.doc).palette):skillThemeVariables(v.doc);
    const vars=await root.evaluate((el,keys)=>Object.fromEntries(keys.map(key=>[key,el.style.getPropertyValue(key).trim()])),Object.keys(theme));
    assert.deepEqual(vars,theme,"rendered palette tokens: "+v.name);
    if(v.kind==="bio"){
     assert.equal(await root.locator("form").count(),0);
     assert.ok(await root.locator('a[href^="https://wa.me/"]').count()>0,"BioStudio WhatsApp missing");
     const design=resolveBioDesign(v.doc);
     for(const key of ["header","products","font","button","contact","footer"])assert.equal(await root.getAttribute("data-bio-"+key),design[key]);
    }else{
     assert.equal(await root.getAttribute("data-skill-palette"),v.doc.metadata?.theme?.preset||"academy");
     assert.equal(await root.locator('form input[name="name"]').count(),1);
     if(v.name.startsWith("form-style-"))assert.equal(await root.locator("[data-section-type=enquiry_form]").getAttribute("data-form-style"),v.name.slice("form-style-".length));
     if(v.name.startsWith("optional-"))assert.ok(await root.locator('[data-section-type="'+v.name.slice("optional-".length)+'"]').count()>0);
    }
    assert.equal(submitted().length,prior);
    if(v.name==="default")await page.screenshot({path:"artifacts/combined-public/"+v.kind+"-"+width+"x"+height+".png",fullPage:true,animations:"disabled"});
    count++;
   }
   // Full positive, invalid, hidden/optional and denial/retry form cases at every viewport.
   {
    for(const [mode,email,phone] of [["email",true,false],["phone",false,true],["both",true,true],["legacy-hidden",false,false]]){
     const d=structuredClone(skill);const s=d.sections.find(x=>x.type==="enquiry_form");Object.assign(s.props,{showEmail:email,showPhone:phone});
     await open(d,mode);const form=page.locator('[data-section-type="enquiry_form"] form');await form.waitFor();
     const e=form.locator('input[name="email"]'),p=form.locator('input[name="phone"]');
     assert.equal(await e.count(),Number(email||!phone));assert.equal(await p.count(),Number(phone));
     const before=submitted().length;
     await form.locator('input[name="name"]').fill("Synthetic learner");await form.locator('textarea[name="message"]').fill("Synthetic question");
     if(await e.count()){
      if(phone)await p.fill("+12025550123");
      await e.fill("invalid@");await form.locator('button[type="submit"]').click();assert.equal(submitted().length,before);
      // A non-dotted domain is accepted by the HTML email field, but must
      // be rejected by SkillBridge's application validation.
      await e.fill("learner@example");
      assert.equal(await e.evaluate(el=>el.validity.valid),true);
      await form.locator('button[type="submit"]').click();
      await form.getByRole("alert").filter({hasText:"Please enter a valid email address"}).waitFor();
      assert.equal(submitted().length,before);await e.fill("learner+fixture@example.test");
     }
     if(phone)await p.fill("+12025550123");
     await form.locator('button[type="submit"]').click();
     await form.getByRole("status").filter({hasText:s.props.successMessage}).waitFor();
     assert.equal(submitted().length,before+1);
     assert.deepEqual(submitted().at(-1).payload,{p_slug:slug,p_sender_name:"Synthetic learner",p_sender_email:email||!phone?"learner+fixture@example.test":null,p_sender_phone:phone?"+12025550123":null,p_message:"Synthetic question"});
    }
    rejectSubmission=true;const deniedBefore=submitted().length;
    await open(skill,"denied-submit");const form=page.locator('[data-section-type="enquiry_form"] form');await form.waitFor();
    await form.locator('input[name="name"]').fill("Synthetic learner");await form.locator('input[name="email"]').fill("learner@example.test");await form.locator('textarea[name="message"]').fill("Synthetic denied message");
    await form.locator('button[type="submit"]').click();await form.getByRole("alert").filter({hasText:"We couldn't send your enquiry"}).waitFor();
    assert.equal(await form.getByRole("status").count(),0);assert.equal(submitted().length,deniedBefore+1);rejectSubmission=false;
    await form.locator('button[type="submit"]').click();await form.getByRole("status").filter({hasText:skill.sections.find(s=>s.type==="enquiry_form").props.successMessage}).waitFor();assert.equal(submitted().length,deniedBefore+2);
   }
   for(const state of ["expired","held","unpublished"]){
    deny=true;availability=state==="expired"?"expired":"unavailable";
    const prior=submitted().length,offset=requests.length;
    await open(skill,state);
    await page.getByRole("heading",{name:state==="expired"?"Publishing period ended":"Website unavailable",exact:true}).waitFor();
    assert.equal(await page.locator("form,.bio-studio,.skillbridge-template").count(),0);assert.equal(submitted().length,prior);
    const publicReads=requests.slice(offset).filter(x=>/\/(get_public_site_availability|get_published_site)$/.test(x.path)).map(x=>x.path.split("/").at(-1));
    assert.deepEqual(publicReads,state==="expired"?["get_public_site_availability"]:["get_public_site_availability","get_published_site"]);
    await fit(state);deny=false;availability="available";
   }
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
   console.log("PASS public fixture viewport",width,height);
  }finally{await ctx.close();}
 }
 console.log("PUBLIC renderer cases",count,"one-factor variants",variants.length);
}finally{await browser.close();}
